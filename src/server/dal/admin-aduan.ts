import "server-only";
import { and, asc, count, desc, eq, gte, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, kecamatan, laporan, opd, opdKategori, profil } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { type AduanRingkas, STATUS_NONAKTIF, cakupan } from "@/server/dal/aduan";
import { type LangkahTimeline, getTimelineAduan } from "@/server/dal/laporan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { urlFotoLaporan } from "@/server/foto";

export type AduanMasuk = AduanRingkas & {
  keparahan: number;
  jumlahPelapor: number;
  kecamatanNama: string | null;
  kemungkinanDuplikat: boolean;
};

export type TabLaporanMasuk = "semua" | "prioritas_tinggi" | "kemungkinan_duplikat";

const LIMIT_BAWAAN = 50;
const AMBANG_PRIORITAS_TINGGI = 60;

/**
 * Cabang "ada aduan aktif lain sekategori dalam radius". Nama tabel luar ditulis manual
 * ("aduan"."lokasi"): pada select satu tabel Drizzle membuang nama tabel dari kolom, sehingga
 * `${aduan.lokasi}` di subquery akan terikat ke tabel dalam (selalu true).
 */
function adaTetanggaSekategori(radiusM: number): SQL<boolean> {
  const nonaktif = sql.join(
    STATUS_NONAKTIF.map((s) => sql`${s}`),
    sql`, `,
  );
  return sql<boolean>`exists (
    select 1 from aduan d
    where d.id <> "aduan"."id"
      and d.kategori_id = "aduan"."kategori_id"
      and d.status::text not in (${nonaktif})
      and ST_DWithin(d.lokasi::geography, "aduan"."lokasi"::geography, ${radiusM}))`;
}

/** Kondisi `kemungkinanDuplikat`. Task 4 menambahkan cabang `kandidat_duplikat` dengan `or`. */
function kondisiDuplikat(radiusM: number): SQL<boolean> {
  return adaTetanggaSekategori(radiusM);
}

/** Antrean verifikasi admin: aduan `menunggu_verifikasi`, skor tertinggi dulu. Selain admin: `[]`. */
export async function listLaporanMasuk(
  sesi: SesiPengguna,
  filter: { tab?: TabLaporanMasuk; limit?: number } = {},
): Promise<AduanMasuk[]> {
  if (sesi.role !== "admin") return [];
  const { radiusDuplikatM } = await bacaPengaturan();
  const duplikat = kondisiDuplikat(radiusDuplikatM);
  const tab = filter.tab ?? "semua";
  const where = and(
    eq(aduan.status, "menunggu_verifikasi"),
    tab === "prioritas_tinggi" ? gte(aduan.skorPrioritas, AMBANG_PRIORITAS_TINGGI) : undefined,
    tab === "kemungkinan_duplikat" ? duplikat : undefined,
  );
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
      keparahan: aduan.keparahan,
      kecamatanNama: kecamatan.nama,
      kemungkinanDuplikat: duplikat,
    })
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .leftJoin(kecamatan, eq(kecamatan.id, aduan.kecamatanId))
    .where(where)
    .orderBy(desc(aduan.skorPrioritas), asc(aduan.dibuatPada))
    .limit(filter.limit ?? LIMIT_BAWAAN);
  if (baris.length === 0) return [];
  const jumlah = await db
    .select({ aduanId: laporan.aduanId, n: count() })
    .from(laporan)
    .where(
      inArray(
        laporan.aduanId,
        baris.map((b) => b.id),
      ),
    )
    .groupBy(laporan.aduanId);
  const n = new Map(jumlah.map((j) => [j.aduanId, Number(j.n)]));
  return baris.map((b) => ({ ...b, jumlahPelapor: n.get(b.id) ?? 0 }));
}

export type DetailAduan = {
  id: string;
  kode: string;
  status: StatusAduan;
  kategori: { id: string; kode: string; nama: string };
  keparahan: number;
  skorPrioritas: number;
  alamat: string | null;
  titik: { lat: number; lng: number };
  kecamatanNama: string | null;
  opd: { id: string; nama: string; singkatan: string } | null;
  petugas: { id: string; nama: string } | null;
  targetSelesai: string | null;
  dibuatPada: Date;
  laporan: Array<{
    kode: string;
    peran: "utama" | "pendukung";
    deskripsi: string | null;
    fotoUrl: string | null;
    hasilAi: unknown;
    dibuatPada: Date;
  }>;
  riwayat: LangkahTimeline[];
  saranOpd: Array<{ id: string; nama: string; singkatan: string }>;
};

/** Detail aduan untuk admin/operator/petugas (sesuai cakupan). Warga dan di luar cakupan: `null`. Tanpa data pelapor. */
export async function getDetailAduan(
  sesi: SesiPengguna,
  aduanId: string,
): Promise<DetailAduan | null> {
  if (sesi.role === "warga") return null;
  const [a] = await db
    .select({
      id: aduan.id,
      kode: aduan.kode,
      status: aduan.status,
      kategoriId: kategori.id,
      kategoriKode: kategori.kode,
      kategoriNama: kategori.nama,
      keparahan: aduan.keparahan,
      skorPrioritas: aduan.skorPrioritas,
      alamat: aduan.alamat,
      lokasi: aduan.lokasi,
      kecamatanNama: kecamatan.nama,
      opdId: opd.id,
      opdNama: opd.nama,
      opdSingkatan: opd.singkatan,
      petugasId: profil.id,
      petugasNama: profil.nama,
      targetSelesai: aduan.targetSelesai,
      dibuatPada: aduan.dibuatPada,
    })
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .leftJoin(kecamatan, eq(kecamatan.id, aduan.kecamatanId))
    .leftJoin(opd, eq(opd.id, aduan.opdId))
    .leftJoin(profil, eq(profil.id, aduan.petugasId))
    .where(and(eq(aduan.id, aduanId), cakupan(sesi)))
    .limit(1);
  if (!a) return null;

  const [lap, riwayat, saran] = await Promise.all([
    db
      .select({
        kode: laporan.kode,
        peran: laporan.peran,
        deskripsi: laporan.deskripsi,
        fotoPath: laporan.fotoPath,
        hasilAi: laporan.hasilAi,
        dibuatPada: laporan.dibuatPada,
      })
      .from(laporan)
      .where(eq(laporan.aduanId, aduanId))
      .orderBy(asc(laporan.dibuatPada), asc(laporan.kode)),
    getTimelineAduan(sesi, aduanId),
    db
      .select({ id: opd.id, nama: opd.nama, singkatan: opd.singkatan })
      .from(opdKategori)
      .innerJoin(opd, eq(opd.id, opdKategori.opdId))
      .where(and(eq(opdKategori.kategoriId, a.kategoriId), eq(opd.aktif, true)))
      .orderBy(asc(opd.nama)),
  ]);
  const urls = await urlFotoLaporan(lap.map((l) => l.fotoPath));

  return {
    id: a.id,
    kode: a.kode,
    status: a.status,
    kategori: { id: a.kategoriId, kode: a.kategoriKode, nama: a.kategoriNama },
    keparahan: a.keparahan,
    skorPrioritas: a.skorPrioritas,
    alamat: a.alamat,
    titik: { lat: a.lokasi.y, lng: a.lokasi.x },
    kecamatanNama: a.kecamatanNama,
    opd: a.opdId && a.opdNama && a.opdSingkatan
      ? { id: a.opdId, nama: a.opdNama, singkatan: a.opdSingkatan }
      : null,
    petugas: a.petugasId && a.petugasNama ? { id: a.petugasId, nama: a.petugasNama } : null,
    targetSelesai: a.targetSelesai,
    dibuatPada: a.dibuatPada,
    laporan: lap.map(({ fotoPath, ...l }) => ({ ...l, fotoUrl: urls[fotoPath] ?? null })),
    riwayat: riwayat ?? [],
    saranOpd: saran,
  };
}
