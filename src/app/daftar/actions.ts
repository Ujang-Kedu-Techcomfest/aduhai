"use server";

import { redirect } from "next/navigation";

import type { InputDataWarga } from "@/domain/data-warga";
import { punyaIdentitasGoogle } from "@/domain/oauth";
import { createClient } from "@/lib/supabase/server";
import { lengkapiProfilGoogle } from "@/server/daftar-google";
import { kirimUlangOtpDaftar, mulaiDaftarWarga, selesaikanDaftarWarga } from "@/server/daftar-warga";
import type { HasilDaftar } from "@/server/lapor/daftar";

/** Daftar mandiri langkah 1: data + kata sandi, kirim kode OTP ke email. */
export async function kirimOtpDaftarAksi(input: InputDataWarga, sandi: string, ulangSandi: string): Promise<HasilDaftar> {
  return mulaiDaftarWarga(await createClient(), input, sandi, ulangSandi);
}

/** Kirim ulang kode OTP pendaftaran. */
export async function kirimUlangOtpDaftarAksi(email: string): Promise<HasilDaftar> {
  return kirimUlangOtpDaftar(await createClient(), email);
}

/** Daftar mandiri langkah 2: verifikasi kode; berhasil = warga langsung masuk (sesi cookie). */
export async function verifikasiDaftarAksi(input: InputDataWarga, kode: string): Promise<HasilDaftar> {
  return selesaikanDaftarWarga(await createClient(), input, kode);
}

/** Daftar via Google: lengkapi data warga untuk user yang sudah masuk dengan Google. */
export async function lengkapiGoogleAksi(input: InputDataWarga): Promise<HasilDaftar> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Hanya sesi Google: akun email + sandi melengkapi profil lewat OTP email, bukan jalur ini.
  if (!user?.email || !punyaIdentitasGoogle(user)) return { ok: false, pesan: "Sesi Google berakhir. Masuk dengan Google lagi." };
  return lengkapiProfilGoogle({ id: user.id, email: user.email }, input);
}

/** Keluar dari akun Google yang sedang dipakai lalu kembali ke halaman daftar. */
export async function gantiAkunGoogleAksi(): Promise<never> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/daftar");
}
