import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { kecamatan, opd, profil } from "@/db/schema";
import type { Role } from "@/lib/role";
import type { SesiPengguna } from "@/server/auth";

/** Baca satu profil berdasarkan id auth.users. `undefined` jika tidak ada. */
export async function bacaProfil(id: string) {
  const [baris] = await db.select().from(profil).where(eq(profil.id, id)).limit(1);
  return baris;
}

/** Buat profil warga untuk user auth baru. Internal; diabaikan jika profil sudah ada. */
export async function buatProfilWarga(id: string, nama: string): Promise<void> {
  await db.insert(profil).values({ id, nama, role: "warga", aktif: true }).onConflictDoNothing();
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
