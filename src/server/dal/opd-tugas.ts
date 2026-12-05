import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, kecamatan, opd, profil } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { PESAN_OPD_NONAKTIF, opdAktif } from "@/server/dal/akun-dinas";
import { hitungSisaHari } from "@/server/dal/petugas";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { type AduanRingkas, AksesDitolakError, cakupan, type Transaksi, ubahStatusAduan } from "@/server/dal/aduan";
import { notifikasiTugasPetugas } from "@/server/dal/notifikasi";
import { catatAktivitas } from "@/server/dal/log-aktivitas";

export type HasilTugas = { ok: true } | { ok: false; pesan: string };

const PESAN_PETUGAS = "Petugas tidak valid untuk OPD ini.";
const PESAN_GANTI = "Petugas hanya dapat diganti saat aduan sedang dikerjakan.";

export type KelompokTugasAktif = "dikerjakan" | "menunggu_cek" | "selesai";

const KELOMPOK: Record<KelompokTugasAktif, StatusAduan[]> = {
  dikerjakan: ["dikerjakan", "foto_ulang", "dibuka_kembali"],
  menunggu_cek: ["menunggu_cek_bukti", "perlu_tinjau_bukti"],
  selesai: ["selesai", "selesai_terverifikasi"],
};
const STATUS_AKTIF_PETUGAS: StatusAduan[] = [...KELOMPOK.dikerjakan, ...KELOMPOK.menunggu_cek];
const STATUS_GANTI: StatusAduan[] = KELOMPOK.dikerjakan;
const LIMIT = 200;

export type TugasMasuk = AduanRingkas & { targetSelesai: string | null; catatanDisposisi: string | null };
export type TugasAktif = AduanRingkas & {
  petugasNama: string | null;
  targetSelesai: string | null;
  /** Hari sampai target (Asia/Jakarta); negatif = sudah lewat; `null` tanpa target. */
  sisaHari: number | null;
  /** Koordinat titik aduan (`lat` = y, `lng` = x), untuk peta tugas. */
  titik: { lat: number; lng: number };
};

/** Daftar tugas hanya untuk admin (semua OPD) dan operator (OPD sesi, fail-closed). */
function bolehBaca(sesi: SesiPengguna): boolean {
  return sesi.role === "admin" || sesi.role === "operator";
}

/** Penugasan hanya operator dengan OPD; selain itu `AksesDitolakError`. */
function pastikanOperator(sesi: SesiPengguna): string {
  if (sesi.role !== "operator" || !sesi.opdId) throw new AksesDitolakError();
  return sesi.opdId;
}

const kolom = {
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
};

/** Aduan `didisposisikan` milik OPD sesi (admin: semua), skor tertinggi dulu. */
export async function listTugasMasuk(sesi: SesiPengguna): Promise<TugasMasuk[]> {
  if (!bolehBaca(sesi)) return [];
  const baris = await db
    .select({
      ...kolom,
      catatanDisposisi: sql<string | null>`(
        select r.catatan from riwayat_status r
        where r.aduan_id = "aduan"."id" and r.ke = 'didisposisikan'
        order by r.dibuat_pada desc, r.id desc limit 1)`,
    })
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .where(and(eq(aduan.status, "didisposisikan"), cakupan(sesi)))
    .orderBy(desc(aduan.skorPrioritas), asc(aduan.dibuatPada))
    .limit(LIMIT);
  return baris;
}

/** Aduan OPD sesi yang sudah diterima (dikerjakan sampai selesai), dengan `sisaHari`. */
export async function listTugasAktif(
  sesi: SesiPengguna,
  filter: { status?: KelompokTugasAktif; urut?: "target" | "prioritas"; limit?: number; hariIni?: string } = {},
): Promise<TugasAktif[]> {
  if (!bolehBaca(sesi)) return [];
  const status = filter.status
    ? KELOMPOK[filter.status]
    : [...KELOMPOK.dikerjakan, ...KELOMPOK.menunggu_cek, ...KELOMPOK.selesai];
  const [{ jamBerhentiSaatCek }, baris] = await Promise.all([
    bacaPengaturan(),
    db
      .select({ ...kolom, petugasNama: profil.nama, lokasi: aduan.lokasi })
      .from(aduan)
      .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
      .leftJoin(profil, eq(profil.id, aduan.petugasId))
      .where(and(inArray(aduan.status, status), cakupan(sesi)))
      .orderBy(
        ...(filter.urut === "prioritas"
          ? [desc(aduan.skorPrioritas), sql`${aduan.targetSelesai} asc nulls last`, asc(aduan.dibuatPada), asc(aduan.id)]
          : [asc(aduan.targetSelesai), desc(aduan.skorPrioritas)]),
      )
      .limit(Math.min(LIMIT, filter.limit ?? LIMIT)),
  ]);
  // Aturan sama dengan petugas dan semua penghitung lewat batas: `statusTanpaSisa(jamBerhentiSaatCek)`.
  return baris.map(({ lokasi, ...b }) => ({
    ...b,
    sisaHari: hitungSisaHari(b.status, b.targetSelesai, jamBerhentiSaatCek, filter.hariIni),
    titik: { lat: lokasi.y, lng: lokasi.x },
  }));
}

export type PetugasUntukPenugasan = {
  id: string;
  nama: string;
  kecamatanNama: string | null;
  /** Jumlah aduan yang sedang ditangani (dikerjakan, foto ulang, dibuka kembali, menunggu cek bukti). */
  tugasAktif: number;
  /** Kecamatan petugas sama dengan kecamatan aduan. */
  disarankan: boolean;
};

/** Petugas aktif OPD aduan (dalam cakupan sesi): disarankan dulu, lalu tugas paling sedikit. */
export async function listPetugasUntukPenugasan(
  sesi: SesiPengguna,
  aduanId: string,
): Promise<PetugasUntukPenugasan[]> {
  if (!bolehBaca(sesi)) return [];
  const [a] = await db
    .select({ opdId: aduan.opdId, kecamatanId: aduan.kecamatanId })
    .from(aduan)
    .where(and(eq(aduan.id, aduanId), cakupan(sesi)));
  if (!a?.opdId) return [];
  const baris = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      kecamatanId: profil.kecamatanId,
      kecamatanNama: kecamatan.nama,
      tugasAktif: sql<number>`(
        select count(*)::int from aduan t
        where t.petugas_id = "profil"."id"
          and t.status::text in (${sql.join(STATUS_AKTIF_PETUGAS.map((s) => sql`${s}`), sql`, `)}))`,
    })
    .from(profil)
    .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
    .where(and(eq(profil.role, "petugas"), eq(profil.aktif, true), eq(profil.opdId, a.opdId)));
  return baris
    .map((b) => ({
      id: b.id,
      nama: b.nama,
      kecamatanNama: b.kecamatanNama,
      tugasAktif: Number(b.tugasAktif),
      disarankan: !!a.kecamatanId && b.kecamatanId === a.kecamatanId,
    }))
    .sort((x, y) => Number(y.disarankan) - Number(x.disarankan) || x.tugasAktif - y.tugasAktif || x.nama.localeCompare(y.nama));
}

class PetugasTidakValidError extends Error {}
class OpdNonaktifError extends Error {}

/** Petugas harus ada, role petugas, aktif, dan di OPD yang sama. Baris dikunci (`for share`) hingga transaksi selesai. */
async function pastikanPetugasValid(tx: Transaksi, petugasId: string, opdId: string) {
  const [p] = await tx
    .select({ id: profil.id })
    .from(profil)
    .where(and(eq(profil.id, petugasId), eq(profil.role, "petugas"), eq(profil.aktif, true), eq(profil.opdId, opdId)))
    .for("share");
  if (!p) throw new PetugasTidakValidError();
}

/**
 * Terima tugas dan tetapkan petugas: `didisposisikan` menjadi `dikerjakan`.
 * Cakupan operator ditegakkan `ubahStatusAduan` (`AksesDitolakError`); validasi petugas berjalan
 * di transaksi yang sama (`efek`), jadi petugas yang nonaktif/di OPD lain membatalkan seluruh perubahan.
 */
export async function terimaDanTugaskan(sesi: SesiPengguna, aduanId: string, petugasId: string): Promise<HasilTugas> {
  const opdId = pastikanOperator(sesi);
  try {
    await ubahStatusAduan({ sesi }, aduanId, "dikerjakan", undefined, { petugasId }, async (tx) => {
      if (!(await opdAktif(tx, opdId))) throw new OpdNonaktifError();
      await pastikanPetugasValid(tx, petugasId, opdId);
    });
  } catch (e) {
    if (e instanceof OpdNonaktifError) return { ok: false, pesan: PESAN_OPD_NONAKTIF };
    if (e instanceof PetugasTidakValidError) return { ok: false, pesan: PESAN_PETUGAS };
    throw e;
  }
  return { ok: true };
}

/**
 * Kembalikan disposisi ke admin: `didisposisikan` menjadi `menunggu_verifikasi`, `opd_id` dan
 * `target_selesai` dikosongkan. Catatan riwayat = alasan (+ ` Saran OPD: {nama}`).
 */
export async function kembalikanDisposisi(
  sesi: SesiPengguna,
  aduanId: string,
  input: { alasan: string; saranOpdId?: string },
): Promise<HasilTugas> {
  pastikanOperator(sesi);
  let catatan = input.alasan.trim();
  if (input.saranOpdId) {
    const [o] = await db.select({ nama: opd.nama }).from(opd).where(eq(opd.id, input.saranOpdId));
    if (!o) return { ok: false, pesan: "OPD saran tidak ditemukan." };
    if (catatan) catatan = `${catatan} Saran OPD: ${o.nama}`;
  }
  await ubahStatusAduan({ sesi }, aduanId, "menunggu_verifikasi", catatan, { opdId: null, targetSelesai: null });
  return { ok: true };
}

/** Ganti petugas saat `dikerjakan|foto_ulang|dibuka_kembali` (tanpa perubahan status, tanpa riwayat). */
export async function gantiPetugas(sesi: SesiPengguna, aduanId: string, petugasIdBaru: string): Promise<HasilTugas> {
  const opdId = pastikanOperator(sesi);
  return db.transaction(async (tx): Promise<HasilTugas> => {
    const [a] = await tx
      .select({ status: aduan.status, opdId: aduan.opdId, petugasId: aduan.petugasId, kode: aduan.kode })
      .from(aduan)
      .where(eq(aduan.id, aduanId))
      .for("update");
    if (!a || a.opdId !== opdId) throw new AksesDitolakError();
    if (!STATUS_GANTI.includes(a.status)) return { ok: false, pesan: PESAN_GANTI };
    try {
      await pastikanPetugasValid(tx, petugasIdBaru, opdId);
    } catch (e) {
      if (e instanceof PetugasTidakValidError) return { ok: false, pesan: PESAN_PETUGAS };
      throw e;
    }
    // Petugas baru belum mulai mengerjakan: kosongkan penanda mulai (label "baru diterima").
    const berubah = a.petugasId !== petugasIdBaru;
    await tx
      .update(aduan)
      .set({
        petugasId: petugasIdBaru,
        ...(berubah ? { mulaiDikerjakanPada: null } : {}),
        diperbaruiPada: new Date(),
      })
      .where(eq(aduan.id, aduanId));
    if (berubah) {
      await notifikasiTugasPetugas(tx, aduanId, petugasIdBaru);
      const nama = await tx
        .select({ id: profil.id, nama: profil.nama })
        .from(profil)
        .where(inArray(profil.id, [petugasIdBaru, ...(a.petugasId ? [a.petugasId] : [])]));
      await catatAktivitas(tx, {
        pelaku: sesi,
        tindakan: "ganti_petugas",
        objek: { jenis: "aduan", id: aduanId, label: a.kode },
        rincian: {
          petugasLama: nama.find((n) => n.id === a.petugasId)?.nama,
          petugasBaru: nama.find((n) => n.id === petugasIdBaru)?.nama,
        },
      });
    }
    return { ok: true };
  });
}

export type TindakLanjutOpd = {
  aduanId: string;
  kode: string;
  kategoriNama: string;
  alamat: string | null;
  skor: number;
  petugasNama: string | null;
  /** Catatan riwayat terbaru `→ foto_ulang` (alasan admin). */
  catatanAdmin: string | null;
  targetSelesai: string | null;
  sisaHari: number | null;
};

/** Aduan `foto_ulang` milik OPD operator (hanya role operator; selain itu `AksesDitolakError`). Target terdekat dulu. */
export async function listPerluTindakLanjutOpd(sesi: SesiPengguna): Promise<TindakLanjutOpd[]> {
  const opdId = pastikanOperator(sesi);
  const baris = await db
    .select({
      aduanId: aduan.id,
      kode: aduan.kode,
      status: aduan.status,
      kategoriNama: kategori.nama,
      alamat: aduan.alamat,
      skor: aduan.skorPrioritas,
      petugasNama: profil.nama,
      catatanAdmin: sql<string | null>`(
        select r.catatan from riwayat_status r
        where r.aduan_id = "aduan"."id" and r.ke = 'foto_ulang'
        order by r.dibuat_pada desc, r.id desc limit 1)`,
      targetSelesai: aduan.targetSelesai,
    })
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .leftJoin(profil, eq(profil.id, aduan.petugasId))
    .where(and(eq(aduan.status, "foto_ulang"), eq(aduan.opdId, opdId)))
    .orderBy(sql`${aduan.targetSelesai} asc nulls last`, desc(aduan.skorPrioritas), asc(aduan.id))
    .limit(LIMIT);
  return baris.map(({ status, ...b }) => ({ ...b, sisaHari: hitungSisaHari(status, b.targetSelesai, true) })); // foto_ulang tidak pernah dibekukan: saklar tak berpengaruh
}
