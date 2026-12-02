import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { kategori, kecamatan, lokasiPenting, notifikasi, opd, pengaturan, profil } from "@/db/schema";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError, STATUS_NONAKTIF } from "./aduan";
import { aturAktifPetugas } from "./akun-dinas";
import { samarkanEmail, samarkanHp, samarkanNik } from "@/domain/samaran";

export type Hasil = { ok: true } | { ok: false; pesan: string };

function hanyaAdmin(sesi: SesiPengguna) {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin.");
}

const daftarNonaktif = sql.join(STATUS_NONAKTIF.map((s) => sql`${s}`), sql`, `);
const STATUS_TUGAS = ["dikerjakan", "foto_ulang", "dibuka_kembali", "menunggu_cek_bukti", "perlu_tinjau_bukti"];
const daftarTugas = sql.join(STATUS_TUGAS.map((s) => sql`${s}`), sql`, `);

// ── OPD ────────────────────────────────────────────────────────────────

export type AkunDinas = {
  id: string;
  nama: string;
  email: string | null;
  aktif: boolean;
  kecamatanNama: string | null;
  tugasAktif: number;
  terakhirMasuk: string | null;
};

export type DetailOpd = {
  id: string;
  nama: string;
  singkatan: string;
  aktif: boolean;
  aduanAktif: number;
  aduanSelesai: number;
  kategori: { kode: string; nama: string }[];
  operator: AkunDinas[];
  petugas: AkunDinas[];
};

export async function getDetailOpd(sesi: SesiPengguna, opdId: string): Promise<DetailOpd | null> {
  hanyaAdmin(sesi);
  const [o] = await db
    .select({
      id: opd.id,
      nama: opd.nama,
      singkatan: opd.singkatan,
      aktif: opd.aktif,
      aduanAktif: sql<number>`(select count(*)::int from aduan a where a.opd_id = "opd"."id" and a.status::text not in (${daftarNonaktif}))`,
      aduanSelesai: sql<number>`(select count(*)::int from aduan a where a.opd_id = "opd"."id" and a.status in ('selesai', 'selesai_terverifikasi'))`,
    })
    .from(opd)
    .where(eq(opd.id, opdId))
    .limit(1);
  if (!o) return null;

  const [kats, akun] = await Promise.all([
    db.execute<{ kode: string; nama: string }>(sql`
      select k.kode, k.nama from opd_kategori ok join kategori k on k.id = ok.kategori_id
      where ok.opd_id = ${opdId} order by k.nama`),
    db
      .select({
        id: profil.id,
        nama: profil.nama,
        role: profil.role,
        aktif: profil.aktif,
        kecamatanNama: kecamatan.nama,
        email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
        terakhirMasuk: sql<string | null>`(select u.last_sign_in_at::text from auth.users u where u.id = "profil"."id")`,
        tugasAktif: sql<number>`(select count(*)::int from aduan t where t.petugas_id = "profil"."id" and t.status::text in (${daftarTugas}))`,
      })
      .from(profil)
      .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
      .where(and(eq(profil.opdId, opdId), sql`${profil.role} in ('operator', 'petugas')`))
      .orderBy(asc(profil.nama)),
  ]);

  const peta = (r: (typeof akun)[number]): AkunDinas => ({
    id: r.id,
    nama: r.nama,
    email: r.email,
    aktif: r.aktif,
    kecamatanNama: r.kecamatanNama,
    tugasAktif: Number(r.tugasAktif),
    terakhirMasuk: r.terakhirMasuk ? new Date(r.terakhirMasuk).toISOString() : null,
  });
  return {
    ...o,
    aduanAktif: Number(o.aduanAktif),
    aduanSelesai: Number(o.aduanSelesai),
    kategori: kats.map((k) => ({ kode: k.kode, nama: k.nama })),
    operator: akun.filter((a) => a.role === "operator").map(peta),
    petugas: akun.filter((a) => a.role === "petugas").map(peta),
  };
}

/** Aktifkan/nonaktifkan akun operator atau petugas. Riwayat tetap tersimpan (tidak dihapus). */
export async function aturAktifAkunDinas(sesi: SesiPengguna, akunId: string, aktif: boolean): Promise<Hasil> {
  hanyaAdmin(sesi);
  const [p] = await db.select({ role: profil.role }).from(profil).where(eq(profil.id, akunId)).limit(1);
  if (!p || (p.role !== "operator" && p.role !== "petugas")) return { ok: false, pesan: "Akun tidak ditemukan." };
  if (p.role === "petugas") return aturAktifPetugas(sesi, akunId, aktif);
  await db.update(profil).set({ aktif }).where(eq(profil.id, akunId));
  return { ok: true };
}

export async function listKategoriAdmin(sesi: SesiPengguna) {
  hanyaAdmin(sesi);
  const baris = await db
    .select({
      id: kategori.id,
      kode: kategori.kode,
      nama: kategori.nama,
      batasWaktuHari: kategori.batasWaktuHari,
      aktif: kategori.aktif,
      jumlahAduan: sql<number>`(select count(*)::int from aduan a where a.kategori_id = "kategori"."id")`,
      opd: sql<string | null>`(
        select string_agg(o.singkatan, ', ' order by o.singkatan) from opd_kategori ok
        join opd o on o.id = ok.opd_id where ok.kategori_id = "kategori"."id")`,
    })
    .from(kategori)
    .orderBy(asc(kategori.nama));
  return baris.map((b) => ({ ...b, jumlahAduan: Number(b.jumlahAduan) }));
}
export type KategoriAdmin = Awaited<ReturnType<typeof listKategoriAdmin>>[number];

// ── Warga ──────────────────────────────────────────────────────────────

export type WargaAdmin = {
  id: string;
  nama: string;
  email: string | null;
  hp: string | null;
  nik: string | null;
  kelurahan: string | null;
  kecamatanNama: string | null;
  aktif: boolean;
  laporan: number;
  ditolak: number;
  bergabung: string;
};

/** Semua warga dengan data pribadi disamarkan (DESIGN.md §4.6). */
export async function listWargaAdmin(sesi: SesiPengguna): Promise<WargaAdmin[]> {
  hanyaAdmin(sesi);
  const baris = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      nik: profil.nik,
      noHp: profil.noHp,
      kelurahan: profil.kelurahan,
      aktif: profil.aktif,
      kecamatanNama: kecamatan.nama,
      email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
      bergabung: sql<string>`(select u.created_at::text from auth.users u where u.id = "profil"."id")`,
      laporan: sql<number>`(select count(*)::int from laporan l where l.pelapor_id = "profil"."id")`,
      ditolak: sql<number>`(select count(*)::int from laporan l where l.pelapor_id = "profil"."id" and l.status_laporan = 'ditolak')`,
    })
    .from(profil)
    .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
    .where(eq(profil.role, "warga"))
    .orderBy(asc(profil.nama))
    .limit(5000);
  return baris.map((b) => ({
    id: b.id,
    nama: b.nama,
    email: samarkanEmail(b.email),
    hp: samarkanHp(b.noHp),
    nik: samarkanNik(b.nik),
    kelurahan: b.kelurahan,
    kecamatanNama: b.kecamatanNama,
    aktif: b.aktif,
    laporan: Number(b.laporan),
    ditolak: Number(b.ditolak),
    bergabung: new Date(b.bergabung ?? Date.now()).toISOString(),
  }));
}

/**
 * Tangguhkan/pulihkan akun warga. Alasan wajib dan dikirim ke warga sebagai notifikasi
 * (jejak tertulis). Akun tertangguh tidak bisa masuk (`getSesi` menolak profil nonaktif).
 */
export async function aturTangguhWarga(sesi: SesiPengguna, wargaId: string, aktif: boolean, alasan: string): Promise<Hasil> {
  hanyaAdmin(sesi);
  return db.transaction(async (tx): Promise<Hasil> => {
    const [p] = await tx
      .select({ role: profil.role })
      .from(profil)
      .where(eq(profil.id, wargaId))
      .for("update");
    if (!p || p.role !== "warga") return { ok: false, pesan: "Warga tidak ditemukan." };
    await tx.update(profil).set({ aktif }).where(eq(profil.id, wargaId));
    await tx.insert(notifikasi).values({
      penerimaId: wargaId,
      jenis: aktif ? "akun_dipulihkan" : "akun_ditangguhkan",
      judul: aktif ? "Akun Anda dipulihkan" : "Akun Anda ditangguhkan",
      isi: `Alasan dari admin: ${alasan}`,
    });
    return { ok: true };
  });
}

// ── Pengaturan ─────────────────────────────────────────────────────────

export type PengaturanLengkap = {
  bobotKeparahan: number;
  bobotLokasiPenting: number;
  bobotPelapor: number;
  bobotUmur: number;
  ambangKeyakinanAi: number;
  radiusDuplikatM: number;
  radiusBuktiM: number;
  radiusVerifikasiWargaM: number;
  masaTanggapanHari: number;
  ambangBelumBeres: number;
  akurasiGpsMaksM: number;
  batasFotoUlangHari: number;
};

const BAWAAN: PengaturanLengkap = {
  bobotKeparahan: 40,
  bobotLokasiPenting: 20,
  bobotPelapor: 20,
  bobotUmur: 20,
  ambangKeyakinanAi: 0.75,
  radiusDuplikatM: 20,
  radiusBuktiM: 30,
  radiusVerifikasiWargaM: 500,
  masaTanggapanHari: 14,
  ambangBelumBeres: 2,
  akurasiGpsMaksM: 50,
  batasFotoUlangHari: 3,
};

export async function bacaPengaturanLengkap(sesi: SesiPengguna): Promise<PengaturanLengkap> {
  hanyaAdmin(sesi);
  const [p] = await db.select().from(pengaturan).limit(1);
  if (!p) return { ...BAWAAN };
  return {
    bobotKeparahan: p.bobotKeparahan,
    bobotLokasiPenting: p.bobotLokasiPenting,
    bobotPelapor: p.bobotPelapor,
    bobotUmur: p.bobotUmur,
    ambangKeyakinanAi: p.ambangKeyakinanAi,
    radiusDuplikatM: p.radiusDuplikatM,
    radiusBuktiM: p.radiusBuktiM,
    radiusVerifikasiWargaM: p.radiusVerifikasiWargaM,
    masaTanggapanHari: p.masaTanggapanHari,
    ambangBelumBeres: p.ambangBelumBeres,
    akurasiGpsMaksM: p.akurasiGpsMaksM,
    batasFotoUlangHari: p.batasFotoUlangHari,
  };
}

export async function simpanPengaturan(sesi: SesiPengguna, ubah: Partial<PengaturanLengkap>): Promise<Hasil> {
  hanyaAdmin(sesi);
  const kini = await bacaPengaturanLengkap(sesi);
  const baru = { ...kini, ...ubah };
  if (baru.bobotKeparahan + baru.bobotLokasiPenting + baru.bobotPelapor + baru.bobotUmur !== 100) {
    return { ok: false, pesan: "Jumlah bobot prioritas harus 100%." };
  }
  await db
    .insert(pengaturan)
    .values({ id: true, ...baru })
    .onConflictDoUpdate({ target: pengaturan.id, set: baru });
  return { ok: true };
}

export async function ubahKategoriAdmin(
  sesi: SesiPengguna,
  id: string,
  ubah: { batasWaktuHari?: number; aktif?: boolean },
): Promise<Hasil> {
  hanyaAdmin(sesi);
  const hasil = await db.update(kategori).set(ubah).where(eq(kategori.id, id)).returning({ id: kategori.id });
  return hasil.length ? { ok: true } : { ok: false, pesan: "Kategori tidak ditemukan." };
}

export async function listKecamatanAdmin(sesi: SesiPengguna) {
  hanyaAdmin(sesi);
  const baris = await db
    .select({
      id: kecamatan.id,
      nama: kecamatan.nama,
      adaBatas: sql<boolean>`${kecamatan.batas} is not null`,
      aduanAktif: sql<number>`(select count(*)::int from aduan a where a.kecamatan_id = "kecamatan"."id" and a.status::text not in (${daftarNonaktif}))`,
      warga: sql<number>`(select count(*)::int from profil p where p.kecamatan_id = "kecamatan"."id" and p.role = 'warga')`,
      petugas: sql<number>`(select count(*)::int from profil p where p.kecamatan_id = "kecamatan"."id" and p.role = 'petugas')`,
    })
    .from(kecamatan)
    .orderBy(asc(kecamatan.nama));
  return baris.map((b) => ({ ...b, aduanAktif: Number(b.aduanAktif), warga: Number(b.warga), petugas: Number(b.petugas) }));
}
export type KecamatanAdmin = Awaited<ReturnType<typeof listKecamatanAdmin>>[number];

export type JenisLokasi = "sekolah" | "rumah_sakit" | "jalan_utama" | "lainnya";

export async function listLokasiPenting(sesi: SesiPengguna) {
  hanyaAdmin(sesi);
  const baris = await db
    .select({
      id: lokasiPenting.id,
      nama: lokasiPenting.nama,
      jenis: lokasiPenting.jenis,
      radiusM: lokasiPenting.radiusM,
      lat: sql<number>`ST_Y(${lokasiPenting.lokasi})`,
      lng: sql<number>`ST_X(${lokasiPenting.lokasi})`,
    })
    .from(lokasiPenting)
    .orderBy(asc(lokasiPenting.nama));
  return baris.map((b) => ({ ...b, lat: Number(b.lat), lng: Number(b.lng) }));
}
export type LokasiPentingAdmin = Awaited<ReturnType<typeof listLokasiPenting>>[number];

export async function tambahLokasiPenting(
  sesi: SesiPengguna,
  v: { nama: string; jenis: JenisLokasi; lat: number; lng: number; radiusM: number },
): Promise<Hasil> {
  hanyaAdmin(sesi);
  await db.insert(lokasiPenting).values({
    nama: v.nama,
    jenis: v.jenis,
    radiusM: v.radiusM,
    lokasi: { x: v.lng, y: v.lat },
  });
  return { ok: true };
}

export async function hapusLokasiPenting(sesi: SesiPengguna, id: string): Promise<Hasil> {
  hanyaAdmin(sesi);
  const r = await db.delete(lokasiPenting).where(eq(lokasiPenting.id, id)).returning({ id: lokasiPenting.id });
  return r.length ? { ok: true } : { ok: false, pesan: "Lokasi tidak ditemukan." };
}
