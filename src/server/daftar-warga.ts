import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

import { validasiDataWarga, type InputDataWarga } from "@/domain/data-warga";
import { validasiKataSandi } from "@/domain/kata-sandi";
import { createAdminClient } from "@/lib/supabase/admin";
import { bersihkanCatatanMasuk, catatMasukGagal, pesanKunciKode, sisaKunciMasuk } from "@/server/batas-masuk";
import {
  buatProfilWarga,
  cariKecamatanId,
  cariPendaftaranTertunda,
  cekDataWargaTerpakai,
  providerAkunEmail,
} from "@/server/dal/profil";
import {
  daftarWarga,
  hasilEmailTerpakai,
  periksaDataWarga,
  type DepsDaftar,
  type HasilDaftar,
} from "@/server/lapor/daftar";

/*
 * Alur daftar warga (email + kata sandi, OTP lewat email):
 * 1. kirimOtpDaftarAksi: validasi data + sandi, lalu Supabase `signUp` → email berisi kode 6 digit (SMTP Supabase Auth).
 * 2. verifikasiDaftarAksi: `verifyOtp` (sesi warga langsung aktif), lalu profil warga dibuat.
 * Syarat di Supabase: Auth › "Confirm email" aktif dan templat "Confirm signup" memakai {{ .Token }}.
 */

const hapusUser = async (userId: string) => {
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) throw error;
};

/** Pendaftaran sebelumnya yang belum diverifikasi dihapus agar email bisa dipakai ulang. */
async function bersihkanTertunda(email: string) {
  const id = await cariPendaftaranTertunda(email);
  if (id) await hapusUser(id);
}

function pesanGalatAuth(e: { code?: string; message: string; status?: number }): string {
  if (e.code === "over_email_send_rate_limit" || e.status === 429) return "Terlalu sering meminta kode. Tunggu sebentar lalu coba lagi.";
  if (e.code === "weak_password") return "Kata sandi terlalu lemah. Gunakan kombinasi huruf dan angka.";
  return "Kode belum bisa dikirim. Coba lagi beberapa saat lagi.";
}

/** Langkah 1: periksa data, buat akun belum terverifikasi, dan kirim kode OTP ke email. */
export async function mulaiDaftarWarga(
  supabase: SupabaseClient,
  input: InputDataWarga,
  sandi: string,
  ulangSandi: string,
): Promise<HasilDaftar> {
  try {
    const cek = validasiDataWarga(input);
    if (!cek.ok) return cek;
    const vs = validasiKataSandi(sandi, ulangSandi);
    if (!vs.ok) return { ok: false, pesan: vs.pesan };

    await bersihkanTertunda(cek.data.email);
    const periksa = await periksaDataWarga(input, { cekTerpakai: cekDataWargaTerpakai });
    if (!periksa.ok) return periksa.field === "email" ? hasilEmailTerpakai(cek.data.email, providerAkunEmail) : periksa;

    const { data, error } = await supabase.auth.signUp({
      email: cek.data.email,
      password: sandi,
      options: { data: { nama: cek.data.nama } },
    });
    if (error) {
      console.error("[daftar] signUp gagal", error.code, error.message);
      return { ok: false, pesan: pesanGalatAuth(error) };
    }
    // Cadangan bila akun dibuat di sela cek di atas dan signUp: Supabase mengembalikan user tanpa identitas (anti-enumerasi).
    if (data.user && data.user.identities?.length === 0) return hasilEmailTerpakai(cek.data.email, providerAkunEmail);
    return { ok: true };
  } catch (e) {
    console.error("[daftar] kirim OTP gagal", e);
    return { ok: false, pesan: "Kode belum bisa dikirim. Coba lagi." };
  }
}

/** Kirim ulang kode OTP pendaftaran ke email. */
export async function kirimUlangOtpDaftar(supabase: SupabaseClient, email: string): Promise<HasilDaftar> {
  try {
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase() });
    if (error) return { ok: false, pesan: pesanGalatAuth(error) };
    return { ok: true };
  } catch (e) {
    console.error("[daftar] kirim ulang OTP gagal", e);
    return { ok: false, pesan: "Kode belum bisa dikirim ulang. Coba lagi." };
  }
}

/** Langkah 2: cocokkan kode OTP email, lalu buat profil warga. Berhasil = warga langsung masuk. */
export async function selesaikanDaftarWarga(supabase: SupabaseClient, input: InputDataWarga, kode: string): Promise<HasilDaftar> {
  const token = kode.replace(/\D/g, "");
  if (token.length !== 6) return { ok: false, pesan: "Masukkan 6 digit kode dari email." };
  try {
    const cek = validasiDataWarga(input);
    if (!cek.ok) return cek;
    const menitKunci = await sisaKunciMasuk(cek.data.email, undefined, "daftar");
    if (menitKunci !== null) return { ok: false, pesan: pesanKunciKode(menitKunci) };
    const { data, error } = await supabase.auth.verifyOtp({ email: cek.data.email, token, type: "email" });
    if (error || !data.user) {
      await catatMasukGagal(cek.data.email, undefined, "daftar");
      return { ok: false, pesan: "Kode salah atau sudah kedaluwarsa. Periksa email Anda atau kirim ulang kode." };
    }
    await bersihkanCatatanMasuk(cek.data.email, "daftar");
    const userId = data.user.id;

    const deps: DepsDaftar = {
      // User ini sendiri sudah memegang email tersebut; kecualikan dari cek keunikan.
      cekTerpakai: (v) => cekDataWargaTerpakai(v, userId),
      cariKecamatanId,
      buatUser: async () => ({ userId }),
      buatProfil: buatProfilWarga,
      hapusUser,
    };
    const hasil = await daftarWarga({ ...input, email: data.user.email ?? cek.data.email }, deps);
    if (!hasil.ok) await supabase.auth.signOut();
    return hasil;
  } catch (e) {
    console.error("[daftar] verifikasi gagal", e);
    return { ok: false, pesan: "Pendaftaran gagal. Coba lagi." };
  }
}
