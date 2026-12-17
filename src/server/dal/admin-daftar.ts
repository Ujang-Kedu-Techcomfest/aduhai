import "server-only";
import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";
import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, kecamatan, laporan } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { urlFotoLaporan } from "@/server/foto";
import { AksesDitolakError, type AduanRingkas } from "./aduan";
import type { StatusLaporan } from "./laporan";

const LIMIT_BAWAAN = 1000;

export type AduanAdmin = AduanRingkas & {
  selesaiPada?: string | Date | null;
  titik: { lat: number; lng: number };
  kecamatanNama: string | null;
  /** Jumlah laporan warga di aduan ini (utama + pendukung). */
  jumlahLaporan: number;
  /** Jenis kerusakan hasil AI (laporan utama), mis. "Jalan berlubang"; null bila belum ada. */
  jenisKerusakan?: string | null;
  /** Foto laporan utama (signed URL 600 detik) atau null. */
  fotoUrl: string | null;
  /** Aduan hasil laporan ulang (aduan_asal_id terisi). */
  laporanUlang?: boolean;
};

export type LaporanAdmin = {
  id: string;
  kode: string;
  kategoriNama: string | null;
  alamat: string | null;
  /** Penanda pelapor tersamar: 4 karakter terakhir id pelapor (bukan data pribadi). */
  pelaporSamaran: string;
  dibuatPada: Date;
  statusLaporan: StatusLaporan;
  alasanTolak: string | null;
  peran: "utama" | "pendukung";
  aduan: { id: string; kode: string; status: StatusAduan } | null;
  fotoUrl: string | null;
};

type DepsFoto = { urlFoto?: typeof urlFotoLaporan };

/** Signed URL untuk banyak path sekaligus; gagal membuat URL = semua null (halaman tetap tampil). */
async function petaFoto(paths: (string | null)[], deps: DepsFoto): Promise<Record<string, string>> {
  const unik = [...new Set(paths.filter((p): p is string => !!p))];
  try {
    return await (deps.urlFoto ?? urlFotoLaporan)(unik);
  } catch (e) {
    console.error("[admin-daftar] signed URL foto gagal", e);
    return {};
  }
}

function hanyaAdmin(sesi: SesiPengguna) {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin.");
}

/** Signed URL foto laporan utama satu aduan (popup peta dashboard memuat foto saat dibuka). Hanya admin. */
export async function fotoAduanAdmin(sesi: SesiPengguna, aduanId: string, deps: DepsFoto = {}): Promise<string | null> {
  hanyaAdmin(sesi);
  const [b] = await db
    .select({ fotoPath: laporan.fotoPath })
    .from(laporan)
    .where(and(eq(laporan.aduanId, aduanId), isNotNull(laporan.fotoPath)))
    .orderBy(sql`(${laporan.peran} = 'utama') desc`, asc(laporan.dibuatPada))
    .limit(1);
  if (!b?.fotoPath) return null;
  return (await petaFoto([b.fotoPath], deps))[b.fotoPath] ?? null;
}

/** Semua aduan untuk Daftar Aduan admin (mode tabel & peta). Hanya admin. Urut skor menurun lalu tertua. */
export async function listAduanAdmin(
  sesi: SesiPengguna,
  opsi: { limit?: number } = {},
  deps: DepsFoto = {},
): Promise<AduanAdmin[]> {
  hanyaAdmin(sesi);
  const baris = await db
    .select({
      id: aduan.id,
      kode: aduan.kode,
      status: aduan.status,
      kategoriNama: kategori.nama,
      alamat: aduan.alamat,
      skorPrioritas: aduan.skorPrioritas,
      opdId: aduan.opdId,
      petugasId: aduan.petugasId,
      dibuatPada: aduan.dibuatPada,
      targetSelesai: aduan.targetSelesai,
      // Pertama kali disahkan selesai (riwayat append-only); null bila belum pernah selesai.
      selesaiPada: sql<string | null>`(select min(r.dibuat_pada) from riwayat_status r where r.aduan_id = "aduan"."id" and r.ke = 'selesai')`,
      lokasi: aduan.lokasi,
      kecamatanNama: kecamatan.nama,
      jumlahLaporan: sql<number>`(select count(*)::int from laporan l where l.aduan_id = "aduan"."id")`,
      laporanUlang: sql<boolean>`${aduan.aduanAsalId} is not null`,
      // Laporan ulang tanpa jenis/foto sendiri memakai milik aduan asalnya (satu tingkat).
      jenisKerusakan: sql<string | null>`coalesce((
        select l.hasil_ai ->> 'jenisKerusakan' from laporan l
        where l.aduan_id = "aduan"."id" and l.hasil_ai ? 'jenisKerusakan'
        order by (l.peran = 'utama') desc, l.dibuat_pada asc limit 1
      ), (
        select l.hasil_ai ->> 'jenisKerusakan' from laporan l
        where l.aduan_id = "aduan"."aduan_asal_id" and l.hasil_ai ? 'jenisKerusakan'
        order by (l.peran = 'utama') desc, l.dibuat_pada asc limit 1
      ))`,
      fotoPath: sql<string | null>`coalesce((
        select l.foto_path from laporan l
        where l.aduan_id = "aduan"."id" and l.foto_path is not null
        order by (l.peran = 'utama') desc, l.dibuat_pada asc limit 1
      ), (
        select l.foto_path from laporan l
        where l.aduan_id = "aduan"."aduan_asal_id" and l.foto_path is not null
        order by (l.peran = 'utama') desc, l.dibuat_pada asc limit 1
      ))`,
    })
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .leftJoin(kecamatan, eq(kecamatan.id, aduan.kecamatanId))
    .orderBy(desc(aduan.skorPrioritas), asc(aduan.dibuatPada))
    .limit(opsi.limit ?? LIMIT_BAWAAN);

  const foto = await petaFoto(baris.map((b) => b.fotoPath), deps);
  return baris.map(({ lokasi, fotoPath, ...b }) => ({
    ...b,
    jenisKerusakan: rapikanJenisPetugas(b.jenisKerusakan),
    titik: { lat: lokasi.y, lng: lokasi.x },
    fotoUrl: fotoPath ? (foto[fotoPath] ?? null) : null,
  }));
}

/** Setiap laporan warga (termasuk yang digabung/ditolak) untuk mode "Per laporan". Hanya admin. Terbaru dulu. */
export async function listLaporanAdmin(
  sesi: SesiPengguna,
  opsi: { limit?: number } = {},
  deps: DepsFoto = {},
): Promise<LaporanAdmin[]> {
  hanyaAdmin(sesi);
  const baris = await db
    .select({
      id: laporan.id,
      kode: laporan.kode,
      kategoriNama: kategori.nama,
      // Laporan lama/pendukung bisa tanpa alamat sendiri: pakai alamat aduannya.
      alamat: sql<string | null>`coalesce(${laporan.alamat}, ${aduan.alamat})`,
      pelaporId: laporan.pelaporId,
      dibuatPada: laporan.dibuatPada,
      statusLaporan: laporan.statusLaporan,
      alasanTolak: laporan.alasanTolak,
      peran: laporan.peran,
      fotoPath: laporan.fotoPath,
      aduanId: aduan.id,
      aduanKode: aduan.kode,
      aduanStatus: aduan.status,
    })
    .from(laporan)
    .leftJoin(aduan, eq(aduan.id, laporan.aduanId))
    // Kategori laporan, atau kategori aduannya bila laporan belum dikategorikan.
    .leftJoin(kategori, eq(kategori.id, sql`coalesce(${laporan.kategoriId}, ${aduan.kategoriId})`))
    .orderBy(desc(laporan.dibuatPada))
    .limit(opsi.limit ?? LIMIT_BAWAAN);

  const foto = await petaFoto(baris.map((b) => b.fotoPath), deps);
  return baris.map((b) => ({
    id: b.id,
    kode: b.kode,
    kategoriNama: b.kategoriNama,
    alamat: b.alamat,
    pelaporSamaran: b.pelaporId.replace(/-/g, "").slice(-4).toUpperCase(),
    dibuatPada: b.dibuatPada,
    statusLaporan: b.statusLaporan,
    alasanTolak: b.alasanTolak,
    peran: b.peran,
    aduan: b.aduanId && b.aduanKode && b.aduanStatus ? { id: b.aduanId, kode: b.aduanKode, status: b.aduanStatus } : null,
    fotoUrl: b.fotoPath ? (foto[b.fotoPath] ?? null) : null,
  }));
}
