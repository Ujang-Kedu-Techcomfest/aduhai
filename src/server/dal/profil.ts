import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { kabupatenKota, kecamatan, opd, profil } from "@/db/schema";
import type { Role } from "@/lib/role";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "./aduan";

/** Baca satu profil berdasarkan id auth.users. `undefined` jika tidak ada. */
export async function bacaProfil(id: string) {
  const [baris] = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      role: profil.role,
      opdId: profil.opdId,
      kecamatanId: profil.kecamatanId,
      aktif: profil.aktif,
    })
    .from(profil)
    .where(eq(profil.id, id))
    .limit(1);
  return baris;
}

/**
 * Buat profil warga untuk user auth baru. Internal; diabaikan jika profil sudah ada.
 * `data` (NIK, HP, wilayah) diisi saat daftar mandiri; boleh kosong untuk data uji lama.
 */
export async function buatProfilWarga(
  id: string,
  nama: string,
  data?: { nik: string; noHp: string; kecamatanId: string; kelurahan: string },
): Promise<void> {
  await db
    .insert(profil)
    .values({ id, nama, role: "warga", aktif: true, ...data })
    .onConflictDoNothing({ target: profil.id });
}

/** Id kecamatan bernama `namaKecamatan` di kabupaten/kota `namaKota`, atau `null`. */
export async function cariKecamatanId(namaKota: string, namaKecamatan: string): Promise<string | null> {
  const [b] = await db
    .select({ id: kecamatan.id })
    .from(kecamatan)
    .innerJoin(kabupatenKota, eq(kabupatenKota.id, kecamatan.kabupatenKotaId))
    .where(and(eq(kabupatenKota.nama, namaKota), eq(kecamatan.nama, namaKecamatan)))
    .limit(1);
  return b?.id ?? null;
}

/**
 * Cek NIK, nomor HP (format 62…), dan email yang sudah dipakai akun lain.
 * Mengembalikan field pertama yang terpakai (urutan nik, noHp, email) atau `null`.
 */
export async function cekDataWargaTerpakai(
  v: {
    nik: string;
    noHp: string;
    email: string;
  },
  kecualiUserId?: string,
): Promise<"nik" | "noHp" | "email" | null> {
  const filterProfil = kecualiUserId ? sql` and id <> ${kecualiUserId}` : sql.empty();
  const filterAuth = kecualiUserId ? sql` and id <> ${kecualiUserId}` : sql.empty();
  const [b] = await db.execute<{ nik: boolean; no_hp: boolean; email: boolean }>(sql`
    select
      exists(select 1 from profil where nik = ${v.nik}${filterProfil}) as nik,
      exists(select 1 from profil where no_hp = ${v.noHp}${filterProfil})
        or exists(select 1 from auth.users where phone = ${v.noHp}${filterAuth}) as no_hp,
      exists(select 1 from auth.users where lower(email) = ${v.email}${filterAuth}) as email
  `);
  if (b?.nik) return "nik";
  if (b?.no_hp) return "noHp";
  if (b?.email) return "email";
  return null;
}

/** Perbarui data identitas & domisili warga yang sedang masuk pada tabel `profil`. */
export async function perbaruiProfilWarga(
  sesi: SesiPengguna,
  data: {
    nama: string;
    nik: string;
    noHp: string;
    kecamatanId: string;
    kelurahan: string;
  },
): Promise<void> {
  if (sesi.role !== "warga") {
    throw new AksesDitolakError("Hanya warga yang dapat memperbarui profil warga.");
  }
  const diperbarui = await db
    .update(profil)
    .set({
      nama: data.nama,
      nik: data.nik,
      noHp: data.noHp,
      kecamatanId: data.kecamatanId,
      kelurahan: data.kelurahan,
    })
    .where(and(eq(profil.id, sesi.id), eq(profil.role, "warga")))
    .returning({ id: profil.id });

  if (!diperbarui.length) {
    throw new Error(`Profil warga tidak ditemukan: ${sesi.id}`);
  }
}

/** Buat profil akun dinas (operator/petugas) untuk user auth yang baru dibuat. Melempar bila gagal. */
export async function buatProfilDinas(v: {
  id: string;
  nama: string;
  role: "operator" | "petugas";
  opdId: string;
  kecamatanId?: string | null;
}): Promise<void> {
  await db.insert(profil).values({
    id: v.id,
    nama: v.nama,
    role: v.role,
    opdId: v.opdId,
    kecamatanId: v.kecamatanId ?? null,
    aktif: true,
  });
}

export type ProfilSaya = {
  id: string;
  nama: string;
  email: string | null;
  role: Role;
  opd: { id: string; nama: string; singkatan: string } | null;
  kecamatanNama: string | null;
  aktif: boolean;
};

export type ProfilWarga = {
  id: string;
  nama: string;
  email: string | null;
  nik: string | null;
  noHp: string | null;
  kota: string | null;
  kecamatan: string | null;
  kelurahan: string | null;
  aktif: boolean;
  totalLaporan: number;
};

/** Data profil lengkap warga yang sedang masuk, termasuk jumlah laporan yang pernah dibuat. */
export async function getProfilWarga(sesi: SesiPengguna): Promise<ProfilWarga | null> {
  const [b] = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      nik: profil.nik,
      noHp: profil.noHp,
      kelurahan: profil.kelurahan,
      aktif: profil.aktif,
      email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
      kota: kabupatenKota.nama,
      kecamatan: kecamatan.nama,
      totalLaporan: sql<number>`(select count(*)::int from laporan l where l.pelapor_id = "profil"."id")`,
    })
    .from(profil)
    .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
    .leftJoin(kabupatenKota, eq(kabupatenKota.id, kecamatan.kabupatenKotaId))
    .where(eq(profil.id, sesi.id))
    .limit(1);

  if (!b) return null;
  return {
    id: b.id,
    nama: b.nama,
    email: b.email,
    nik: b.nik,
    noHp: b.noHp,
    kota: b.kota,
    kecamatan: b.kecamatan,
    kelurahan: b.kelurahan,
    aktif: b.aktif,
    totalLaporan: Number(b.totalLaporan ?? 0),
  };
}

/** Profil pengguna saat ini (semua role). Hanya membaca baris `sesi.id`; email dari `auth.users`. */
export async function getProfilSaya(sesi: SesiPengguna): Promise<ProfilSaya> {
  const [b] = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      role: profil.role,
      aktif: profil.aktif,
      email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
      opdId: opd.id,
      opdNama: opd.nama,
      opdSingkatan: opd.singkatan,
      kecamatanNama: kecamatan.nama,
    })
    .from(profil)
    .leftJoin(opd, eq(opd.id, profil.opdId))
    .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
    .where(eq(profil.id, sesi.id))
    .limit(1);
  if (!b) throw new Error(`Profil tidak ditemukan: ${sesi.id}`);
  return {
    id: b.id,
    nama: b.nama,
    email: b.email,
    role: b.role,
    opd: b.opdId ? { id: b.opdId, nama: b.opdNama as string, singkatan: b.opdSingkatan as string } : null,
    kecamatanNama: b.kecamatanNama,
    aktif: b.aktif,
  };
}
