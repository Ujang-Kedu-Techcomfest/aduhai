"use server";

import type { InputDataWarga } from "@/domain/data-warga";
import { createClient } from "@/lib/supabase/server";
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
