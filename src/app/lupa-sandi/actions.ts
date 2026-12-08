"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { validasiKataSandi } from "@/domain/kata-sandi";
import { BERANDA_ROLE } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { getSesiDariUserId } from "@/server/auth";

export type HasilLupa = { ok: true } | { ok: false; pesan: string };

const EMAIL = z.string().trim().toLowerCase().email();

/** Langkah 1: kirim kode atur ulang ke email. Selalu "berhasil" agar tidak membocorkan email mana yang terdaftar. */
export async function kirimKodeAturUlangAksi(email: string): Promise<HasilLupa> {
  const e = EMAIL.safeParse(email);
  if (!e.success) return { ok: false, pesan: "Format email tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(e.data);
  if (error && (error.status === 429 || error.code === "over_email_send_rate_limit")) {
    return { ok: false, pesan: "Terlalu sering meminta kode. Tunggu sebentar lalu coba lagi." };
  }
  if (error) console.error("[lupa-sandi] kirim kode gagal", error.code, error.message);
  return { ok: true };
}

/** Langkah 2: cocokkan kode, simpan kata sandi baru, lalu masuk ke beranda sesuai peran. */
export async function aturUlangSandiAksi(email: string, kode: string, sandi: string, ulangSandi: string): Promise<HasilLupa> {
  const e = EMAIL.safeParse(email);
  if (!e.success) return { ok: false, pesan: "Format email tidak valid." };
  const token = kode.replace(/\D/g, "");
  if (token.length !== 6) return { ok: false, pesan: "Masukkan 6 digit kode dari email." };
  const vs = validasiKataSandi(sandi, ulangSandi);
  if (!vs.ok) return { ok: false, pesan: vs.pesan };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: e.data, token, type: "recovery" });
  if (error || !data.user) return { ok: false, pesan: "Kode salah atau sudah kedaluwarsa. Minta kode baru." };
  const { error: galatUbah } = await supabase.auth.updateUser({ password: sandi });
  if (galatUbah) {
    console.error("[lupa-sandi] ubah sandi gagal", galatUbah.code);
    return { ok: false, pesan: galatUbah.code === "same_password" ? "Gunakan kata sandi yang berbeda dari sebelumnya." : "Kata sandi belum bisa disimpan. Coba lagi." };
  }
  const sesi = await getSesiDariUserId(data.user.id);
  if (!sesi) {
    await supabase.auth.signOut();
    return { ok: false, pesan: "Kata sandi tersimpan, tetapi akun belum aktif. Hubungi admin." };
  }
  redirect(BERANDA_ROLE[sesi.role]);
}
