import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { punyaIdentitasGoogle } from "@/domain/oauth";
import { createClient } from "@/lib/supabase/server";
import { BERANDA_ROLE } from "@/lib/role";
import { bacaProfil } from "@/server/dal/profil";

export type AkunGoogleTertunda = { email: string; nama: string };

function teks(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/**
 * Akun Google yang sudah masuk tapi belum punya profil (layar "Lengkapi data").
 * Tanpa user atau user tanpa identitas Google → null. Profil sudah ada → redirect ke beranda role
 * (nonaktif → /masuk?galat=nonaktif).
 */
export async function bacaAkunGoogleTertunda(): Promise<AkunGoogleTertunda | null> {
  // Selalu dirender per request: auth-js memakai Date.now() saat membaca sesi, yang ditolak Next
  // bila terjadi saat prerender (error "unstable value `Date.now()`" di /daftar?mode=google).
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return null;

  const p = await bacaProfil(user.id);
  if (p) redirect(p.aktif ? BERANDA_ROLE[p.role] : "/masuk?galat=nonaktif");
  if (!punyaIdentitasGoogle(user)) return null;

  const meta = user.user_metadata ?? {};
  return { email: user.email, nama: teks(meta.full_name) || teks(meta.name) };
}
