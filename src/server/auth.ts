import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BERANDA_ROLE, type Role } from "@/lib/role";
import { bacaProfil } from "@/server/dal/profil";

export { BERANDA_ROLE };
export type { Role };

export type SesiPengguna = { id: string; role: Role; opdId: string | null; nama: string };

/** Sesi dari id user. `null` jika profil tidak ada atau `aktif=false`. */
export async function getSesiDariUserId(userId: string): Promise<SesiPengguna | null> {
  const p = await bacaProfil(userId);
  if (!p || !p.aktif) return null;
  return { id: p.id, role: p.role, opdId: p.opdId, nama: p.nama };
}

export type StatusAkun = "tamu" | "tanpa-profil" | "nonaktif" | SesiPengguna;

/** Status akun saat ini: belum login, login tanpa profil (OAuth belum dilengkapi), nonaktif, atau sesi. Di-cache per request. */
export const statusAkun = cache(async (): Promise<StatusAkun> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (!sub) return "tamu";
  const p = await bacaProfil(sub);
  if (!p) return "tanpa-profil";
  if (!p.aktif) return "nonaktif";
  return { id: p.id, role: p.role, opdId: p.opdId, nama: p.nama };
});

/** Sesi pengguna saat ini, `null` jika belum login, tanpa profil, atau nonaktif. Di-cache per request. */
export const getSesi = cache(async (): Promise<SesiPengguna | null> => {
  const status = await statusAkun();
  return typeof status === "string" ? null : status;
});

/**
 * Guard role, dipanggil di page dan server action (layout bukan batas akses).
 * Tamu/nonaktif → /masuk, login Google tanpa profil → /daftar?mode=google, role salah → beranda role-nya.
 */
export async function requireRole(...roles: Role[]): Promise<SesiPengguna> {
  const status = await statusAkun();
  if (status === "tamu" || status === "nonaktif") redirect("/masuk");
  if (status === "tanpa-profil") redirect("/daftar?mode=google");
  if (!roles.includes(status.role)) redirect(BERANDA_ROLE[status.role]);
  return status;
}
