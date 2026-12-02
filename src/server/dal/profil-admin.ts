import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { SesiPengguna } from "@/server/auth";

/** "6281222901184" -> "0812-2290-1184". */
function tampilHp(hp: string): string {
  const lokal = hp.startsWith("62") ? `0${hp.slice(2)}` : hp;
  return lokal.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}

export type ProfilAdmin = {
  nama: string;
  peran: string;
  instansi: string | null;
  email: string | null;
  hp: string | null;
  aktif: boolean;
  terakhirMasuk: string | null;
};

/** Data akun milik pengguna yang sedang masuk (Figma 14 Profil). Data sendiri, jadi tidak disamarkan. */
export async function getProfilSendiri(sesi: SesiPengguna): Promise<ProfilAdmin | null> {
  const [r] = await db.execute<{
    nama: string;
    role: string;
    aktif: boolean;
    no_hp: string | null;
    opd: string | null;
    email: string | null;
    terakhir: string | null;
  }>(sql`
    select p.nama, p.role::text as role, p.aktif, p.no_hp, o.nama as opd,
           u.email, u.last_sign_in_at::text as terakhir
    from profil p
    left join opd o on o.id = p.opd_id
    left join auth.users u on u.id = p.id
    where p.id = ${sesi.id}`);
  if (!r) return null;
  const PERAN: Record<string, string> = { admin: "Admin Kota", operator: "Operator OPD", petugas: "Petugas Lapangan", warga: "Warga" };
  return {
    nama: r.nama,
    peran: PERAN[r.role] ?? r.role,
    instansi: r.opd ?? (r.role === "admin" ? "Pemerintah Kota Semarang" : null),
    email: r.email,
    hp: r.no_hp ? tampilHp(r.no_hp) : null,
    aktif: r.aktif,
    terakhirMasuk: r.terakhir ? new Date(r.terakhir).toISOString() : null,
  };
}
