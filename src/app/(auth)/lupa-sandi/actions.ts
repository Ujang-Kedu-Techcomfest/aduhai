"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { validasiKataSandi } from "@/domain/kata-sandi";
import { BERANDA_ROLE } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { getSesiDariUserId } from "@/server/auth";
import { bersihkanCatatanMasuk, catatMasukGagal, pesanKunciKode, sisaKunciMasuk } from "@/server/batas-masuk";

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

/** Cookie penanda kode sudah diverifikasi (isi = id pengguna); syarat langkah 3. */
const COOKIE_PULIH = "aduhai_pulih_sandi";

/** Langkah 2: cocokkan kode dari email. Benar = sesi pemulihan dibuat dan langkah kata sandi baru dibuka. */
export async function verifikasiKodeAturUlangAksi(email: string, kode: string): Promise<HasilLupa> {
  const e = EMAIL.safeParse(email);
  if (!e.success) return { ok: false, pesan: "Format email tidak valid." };
  const token = kode.replace(/\D/g, "");
  if (token.length !== 6) return { ok: false, pesan: "Masukkan 6 digit kode dari email." };

  const menitKunci = await sisaKunciMasuk(e.data, undefined, "pulih");
  if (menitKunci !== null) return { ok: false, pesan: pesanKunciKode(menitKunci) };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ email: e.data, token, type: "recovery" });
  if (error || !data.user) {
    await catatMasukGagal(e.data, undefined, "pulih");
    return { ok: false, pesan: "Kode salah atau sudah kedaluwarsa. Minta kode baru." };
  }
  await bersihkanCatatanMasuk(e.data, "pulih");
  (await cookies()).set(COOKIE_PULIH, data.user.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/lupa-sandi",
    maxAge: 15 * 60,
  });
  return { ok: true };
}

/** Langkah 3: simpan kata sandi baru (hanya setelah kode terverifikasi), lalu masuk ke beranda sesuai peran. */
export async function simpanSandiBaruAksi(sandi: string, ulangSandi: string): Promise<HasilLupa> {
  const vs = validasiKataSandi(sandi, ulangSandi);
  if (!vs.ok) return { ok: false, pesan: vs.pesan };

  const toko = await cookies();
  const idPulih = toko.get(COOKIE_PULIH)?.value;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!idPulih || !user || user.id !== idPulih) {
    return { ok: false, pesan: "Sesi pemulihan berakhir. Minta kode baru lalu ulangi." };
  }
  const { error: galatUbah } = await supabase.auth.updateUser({ password: sandi });
  if (galatUbah) {
    console.error("[lupa-sandi] ubah sandi gagal", galatUbah.code);
    return { ok: false, pesan: galatUbah.code === "same_password" ? "Gunakan kata sandi yang berbeda dari sebelumnya." : "Kata sandi belum bisa disimpan. Coba lagi." };
  }
  toko.delete({ name: COOKIE_PULIH, path: "/lupa-sandi" });
  const sesi = await getSesiDariUserId(user.id);
  if (!sesi) {
    await supabase.auth.signOut();
    return { ok: false, pesan: "Kata sandi tersimpan, tetapi akun belum aktif. Hubungi admin." };
  }
  redirect(BERANDA_ROLE[sesi.role]);
}

/** Batal di tengah pemulihan (ganti email): akhiri sesi pemulihan agar tidak tertinggal dalam keadaan masuk. */
export async function batalPemulihanAksi(): Promise<void> {
  const toko = await cookies();
  if (!toko.get(COOKIE_PULIH)) return;
  toko.delete({ name: COOKIE_PULIH, path: "/lupa-sandi" });
  const supabase = await createClient();
  await supabase.auth.signOut();
}
