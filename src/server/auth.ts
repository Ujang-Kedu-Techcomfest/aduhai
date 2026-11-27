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

/** Sesi pengguna saat ini, `null` jika belum login. Di-cache per request. */
export const getSesi = cache(async (): Promise<SesiPengguna | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (!sub) return null;
  return getSesiDariUserId(sub);
});

/** Guard role, dipanggil di page dan server action (layout bukan batas akses). Tanpa sesi → /masuk, role salah → beranda role-nya. */
export async function requireRole(...roles: Role[]): Promise<SesiPengguna> {
  const sesi = await getSesi();
  if (!sesi) redirect("/masuk");
  if (!roles.includes(sesi.role)) redirect(BERANDA_ROLE[sesi.role]);
  return sesi;
}
