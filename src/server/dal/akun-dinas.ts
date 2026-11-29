import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { kecamatan, opd, profil } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import { hariIniJakarta } from "@/lib/tanggal";
import type { SesiPengguna } from "@/server/auth";

export type HasilAkun = { ok: true } | { ok: false; pesan: string };

const PESAN_TIDAK_ADA = "Petugas tidak ditemukan atau bukan wewenang Anda.";
const STATUS_AKTIF: StatusAduan[] = [
  "dikerjakan",
  "foto_ulang",
  "dibuka_kembali",
  "menunggu_cek_bukti",
  "perlu_tinjau_bukti",
];
const daftarStatus = sql.join(STATUS_AKTIF.map((s) => sql`${s}`), sql`, `);

export type PetugasOpd = {
  id: string;
  nama: string;
  email: string | null;
  kecamatanNama: string | null;
  aktif: boolean;
  /** Aduan berstatus dikerjakan/foto ulang/dibuka kembali/menunggu cek bukti/perlu tinjau bukti. */
  tugasAktif: number;
  /** Dari `tugasAktif`, yang `target_selesai` sudah lewat (Asia/Jakarta). */
  lewatBatas: number;
  /** Singkatan OPD petugas. */
  opdSingkatan: string | null;
};

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Kondisi cakupan atas baris profil petugas; `undefined` = admin (semua), `null` = tanpa akses. */
function cakupanPetugas(sesi: SesiPengguna) {
  if (sesi.role === "admin") return undefined;
  if (sesi.role === "operator" && sesi.opdId) return eq(profil.opdId, sesi.opdId);
  return null;
}

/** Petugas OPD sesi (admin: semua OPD), nama ascending, dengan beban kerja. Role lain / operator tanpa OPD: `[]`. */
export async function listPetugasOpd(sesi: SesiPengguna): Promise<PetugasOpd[]> {
  const batas = cakupanPetugas(sesi);
  if (batas === null) return [];
  const hari = hariIniJakarta();
  const baris = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
      kecamatanNama: kecamatan.nama,
      aktif: profil.aktif,
      opdSingkatan: opd.singkatan,
      tugasAktif: sql<number>`(
        select count(*)::int from aduan t
        where t.petugas_id = "profil"."id" and t.status::text in (${daftarStatus}))`,
      lewatBatas: sql<number>`(
        select count(*)::int from aduan t
        where t.petugas_id = "profil"."id" and t.status::text in (${daftarStatus})
          and t.target_selesai < ${hari}::date)`,
    })
    .from(profil)
    .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
    .leftJoin(opd, eq(opd.id, profil.opdId))
    .where(and(eq(profil.role, "petugas"), batas))
    .orderBy(asc(profil.nama), asc(profil.id));
  return baris.map((b) => ({ ...b, tugasAktif: Number(b.tugasAktif), lewatBatas: Number(b.lewatBatas) }));
}

/** Kunci baris petugas dalam cakupan sesi (`for update`); `undefined` bila tidak ada / di luar cakupan. */
async function kunciPetugas(tx: Tx, sesi: SesiPengguna, petugasId: string) {
  const batas = cakupanPetugas(sesi);
  if (batas === null) return undefined;
  const [p] = await tx
    .select({ id: profil.id })
    .from(profil)
    .where(and(eq(profil.id, petugasId), eq(profil.role, "petugas"), batas))
    .for("update");
  return p;
}

/** Ubah nama dan/atau kecamatan petugas. Operator hanya petugas OPD-nya; admin semua. */
export async function ubahPetugas(
  sesi: SesiPengguna,
  petugasId: string,
  input: { nama?: string; kecamatanId?: string | null },
): Promise<HasilAkun> {
  return db.transaction(async (tx): Promise<HasilAkun> => {
    if (!(await kunciPetugas(tx, sesi, petugasId))) return { ok: false, pesan: PESAN_TIDAK_ADA };
    const set: { nama?: string; kecamatanId?: string | null } = {};
    if (input.nama !== undefined) set.nama = input.nama.trim();
    if (input.kecamatanId !== undefined) {
      if (input.kecamatanId !== null) {
        const [k] = await tx.select({ id: kecamatan.id }).from(kecamatan).where(eq(kecamatan.id, input.kecamatanId));
        if (!k) return { ok: false, pesan: "Kecamatan tidak ditemukan." };
      }
      set.kecamatanId = input.kecamatanId;
    }
    if (Object.keys(set).length > 0) await tx.update(profil).set(set).where(eq(profil.id, petugasId));
    return { ok: true };
  });
}

/**
 * Aktifkan/nonaktifkan petugas. Menonaktifkan ditolak bila masih ada tugas aktif. Hitung + update
 * dalam satu transaksi dengan baris profil dikunci `for update`, sehingga serial dengan
 * `terimaDanTugaskan`/`gantiPetugas` yang mengunci baris yang sama `for share`.
 */
export async function aturAktifPetugas(sesi: SesiPengguna, petugasId: string, aktif: boolean): Promise<HasilAkun> {
  return db.transaction(async (tx): Promise<HasilAkun> => {
    if (!(await kunciPetugas(tx, sesi, petugasId))) return { ok: false, pesan: PESAN_TIDAK_ADA };
    if (!aktif) {
      const r = await tx.execute(
        sql`select count(*)::int as n from aduan where petugas_id = ${petugasId} and status::text in (${daftarStatus})`,
      );
      const n = Number((r as unknown as { n: number }[])[0]?.n ?? 0);
      if (n > 0) return { ok: false, pesan: `Petugas masih memiliki ${n} tugas aktif. Alihkan dulu ke petugas lain.` };
    }
    await tx.update(profil).set({ aktif }).where(eq(profil.id, petugasId));
    return { ok: true };
  });
}
