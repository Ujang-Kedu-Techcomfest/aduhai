"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESI_SINGKAT } from "@/lib/supabase/ingat-saya";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AKUN_DEMO } from "@/lib/akun-demo";
import { serverEnv } from "@/lib/env";
import { bangunRedirectGoogle } from "@/domain/oauth";
import { BERANDA_ROLE, getSesiDariUserId, type Role } from "@/server/auth";

export type HasilMasuk = { ok: false; pesan: string } | null;

const ROLE_SCHEMA = z.enum(["warga", "admin", "operator", "petugas"]);

const GAGAL = { ok: false, pesan: "Email atau password salah." } as const;

async function masukDenganPassword(email: string, password: string, ingat = true): Promise<HasilMasuk> {
  // Tandai dulu sebelum sign-in agar cookie sesi Supabase langsung ditulis sesuai pilihan.
  const toko = await cookies();
  if (ingat) toko.delete(COOKIE_SESI_SINGKAT);
  else toko.set(COOKIE_SESI_SINGKAT, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return GAGAL;

  const sesi = await getSesiDariUserId(data.user.id);
  if (!sesi) {
    await supabase.auth.signOut();
    return { ok: false, pesan: "Akun tidak aktif atau belum memiliki profil." };
  }
  redirect(BERANDA_ROLE[sesi.role]);
}

/** Login email+password. Dipakai dengan useActionState: (state, formData). */
export async function masuk(_state: HasilMasuk, formData: FormData): Promise<HasilMasuk> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { ok: false, pesan: "Email dan password wajib diisi." };
  const ingat = formData.get("ingat") === "on";
  return masukDenganPassword(email, password, ingat);
}

/** Login cepat akun demo. Melempar error jika DEMO_LOGIN_ENABLED bukan true. */
export async function masukCepat(role: Role): Promise<HasilMasuk> {
  if (!serverEnv.DEMO_LOGIN_ENABLED) throw new Error("Login cepat tidak aktif.");
  const cek = ROLE_SCHEMA.safeParse(role);
  if (!cek.success) return { ok: false, pesan: "Role tidak dikenal." };
  const akun = AKUN_DEMO[cek.data];
  return masukDenganPassword(akun.email, akun.password);
}

/** Mulai OAuth Google (PKCE): verifier ditulis ke cookie lewat client server, lalu arahkan ke Google. */
export async function mulaiGoogleAksi(): Promise<never> {
  let url: string | null = null;
  try {
    // Sesi Google selalu "ingat saya": buang pilihan "tidak ingat" dari login sandi sebelumnya.
    (await cookies()).delete(COOKIE_SESI_SINGKAT);
    const h = await headers();
    const redirectTo = bangunRedirectGoogle({
      host: h.get("host"),
      forwardedHost: h.get("x-forwarded-host"),
      forwardedProto: h.get("x-forwarded-proto"),
      siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    });
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, queryParams: { prompt: "select_account" } },
    });
    if (!error && data.url) url = data.url;
  } catch {
    url = null;
  }
  redirect(url ?? "/masuk?galat=google");
}

export async function keluar(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // Tanpa redirect server: klien memuat ulang penuh agar cache rute & state UI (mis. popup) sesi lama ikut hilang.
}
