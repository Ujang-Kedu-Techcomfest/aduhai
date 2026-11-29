import "server-only";
import { and, asc, count, desc, eq, gte, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, kecamatan, laporan, opd, opdKategori, profil } from "@/db/schema";
import type { KodeKategori } from "@/domain/kategori";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import {
  type AduanRingkas,
  AksesDitolakError,
  STATUS_NONAKTIF,
  cakupan,
  ubahStatusAduan,
} from "@/server/dal/aduan";
import { type LangkahTimeline, getTimelineAduan, hitungUlangSkor } from "@/server/dal/laporan";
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

function pastikanAdmin(sesi: SesiPengguna): void {
  if (sesi.role !== "admin") throw new AksesDitolakError();
}

function hariIniJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

function tambahHari(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type HasilDalAdmin = { ok: true } | { ok: false; pesan: string };

/**
 * Disposisikan aduan `menunggu_verifikasi` ke OPD aktif. `targetSelesai` bawaan = hari ini
 * (Asia/Jakarta) + `kategori.batas_waktu_hari`. Admin saja, selain itu `AksesDitolakError`.
 */
export async function disposisikanAduan(
  sesi: SesiPengguna,
  aduanId: string,
  input: { opdId: string; targetSelesai?: string; catatan?: string },
): Promise<HasilDalAdmin> {
  pastikanAdmin(sesi);
  const [o] = await db
    .select({ aktif: opd.aktif })
    .from(opd)
    .where(eq(opd.id, input.opdId))
    .limit(1);
  if (!o?.aktif) return { ok: false, pesan: "OPD tidak ditemukan atau nonaktif." };

  const hariIni = hariIniJakarta();
  let target = input.targetSelesai;
  if (target === undefined) {
    const [k] = await db
      .select({ batas: kategori.batasWaktuHari })
      .from(aduan)
      .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
      .where(eq(aduan.id, aduanId))
      .limit(1);
    // Aduan tidak ada: biarkan ubahStatusAduan yang melapor.
    target = k ? tambahHari(hariIni, k.batas) : undefined;
  } else if (target < hariIni) {
    return { ok: false, pesan: "Target selesai tidak boleh di masa lalu." };
  }
  await ubahStatusAduan({ sesi }, aduanId, "didisposisikan", input.catatan, {
    opdId: input.opdId,
    targetSelesai: target,
  });
  return { ok: true };
}

/** Tolak aduan: status `ditolak` dan semua laporannya `ditolak` dalam satu transaksi. Admin saja. */
export async function tolakAduan(
  sesi: SesiPengguna,
  aduanId: string,
  alasan: string,
): Promise<HasilDalAdmin> {
  pastikanAdmin(sesi);
  await ubahStatusAduan({ sesi }, aduanId, "ditolak", alasan, undefined, async (tx) => {
    await tx
      .update(laporan)
      .set({ statusLaporan: "ditolak", alasanTolak: alasan })
      .where(eq(laporan.aduanId, aduanId));
  });
  return { ok: true };
}

/** Koreksi kategori/keparahan, hanya saat `menunggu_verifikasi`; skor dihitung ulang. Admin saja. */
export async function koreksiAduan(
  sesi: SesiPengguna,
  aduanId: string,
  input: { kategoriKode?: KodeKategori; keparahan?: 1 | 2 | 3 | 4 | 5 },
): Promise<HasilDalAdmin> {
  pastikanAdmin(sesi);
  return db.transaction(async (tx) => {
    const [a] = await tx
      .select({ status: aduan.status })
      .from(aduan)
      .where(eq(aduan.id, aduanId))
      .for("update");
    if (!a) throw new AksesDitolakError();
    if (a.status !== "menunggu_verifikasi") {
      return { ok: false as const, pesan: "Koreksi hanya untuk aduan yang menunggu verifikasi." };
    }
    const set: { kategoriId?: string; keparahan?: number; diperbaruiPada: Date } = {
      diperbaruiPada: new Date(),
    };
    if (input.kategoriKode) {
      const [k] = await tx
        .select({ id: kategori.id })
        .from(kategori)
        .where(eq(kategori.kode, input.kategoriKode))
        .limit(1);
      if (!k) return { ok: false as const, pesan: "Kategori tidak ditemukan." };
      set.kategoriId = k.id;
    }
    if (input.keparahan !== undefined) set.keparahan = input.keparahan;
    await tx.update(aduan).set(set).where(eq(aduan.id, aduanId));
    await hitungUlangSkor(tx, aduanId);
    return { ok: true as const };
  });
}
