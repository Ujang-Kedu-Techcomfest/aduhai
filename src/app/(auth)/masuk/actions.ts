"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_SESI_SINGKAT } from "@/lib/supabase/ingat-saya";
import { createClient } from "@/lib/supabase/server";
import { bangunRedirectGoogle, hostIzinDariEnv } from "@/domain/oauth";
import { BERANDA_ROLE, getSesiDariUserId } from "@/server/auth";
import { bersihkanCatatanMasuk, catatMasukGagal, pesanKunciMasuk, sisaKunciMasuk } from "@/server/batas-masuk";

export type HasilMasuk = { ok: false; pesan: string } | null;

const GAGAL = { ok: false, pesan: "Email atau password salah." } as const;

async function masukDenganPassword(email: string, password: string, ingat = true): Promise<HasilMasuk> {
  // Tandai dulu sebelum sign-in agar cookie sesi Supabase langsung ditulis sesuai pilihan.
  const toko = await cookies();
  if (ingat) toko.delete(COOKIE_SESI_SINGKAT);
  else toko.set(COOKIE_SESI_SINGKAT, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  const menitKunci = await sisaKunciMasuk(email);
  if (menitKunci !== null) return { ok: false, pesan: pesanKunciMasuk(menitKunci) };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    await catatMasukGagal(email);
    return GAGAL;
  }
  await bersihkanCatatanMasuk(email);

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
      hostIzin: hostIzinDariEnv(),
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
