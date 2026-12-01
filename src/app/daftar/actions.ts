"use server";

import type { InputDataWarga } from "@/domain/data-warga";
import { createAdminClient } from "@/lib/supabase/admin";
import { buatProfilWarga, cariKecamatanId, cekDataWargaTerpakai } from "@/server/dal/profil";
import { daftarWarga, periksaDataWarga, type DepsDaftar, type HasilDaftar } from "@/server/lapor/daftar";

const DEPS: DepsDaftar = {
  cekTerpakai: cekDataWargaTerpakai,
  cariKecamatanId,
  buatProfil: buatProfilWarga,
  buatUser: async ({ email, noHp, nama }) => {
    // Tanpa kata sandi: warga masuk dengan OTP ke nomor HP ini (TODO(hamim)).
    const { data, error } = await createAdminClient().auth.admin.createUser({
      email,
      phone: noHp,
      user_metadata: { nama },
    });
    if (error) {
      const sudahAda =
        error.code === "email_exists" ||
        error.code === "phone_exists" ||
        error.code === "user_already_exists" ||
        /already (been )?registered/i.test(error.message);
      if (sudahAda) return { sudahAda: true };
      throw error;
    }
    if (!data.user) throw new Error("createUser tidak mengembalikan user.");
    return { userId: data.user.id };
  },
  hapusUser: async (userId) => {
    const { error } = await createAdminClient().auth.admin.deleteUser(userId);
    if (error) throw error;
  },
};

/** Langkah 1 daftar: cek format dan keunikan NIK/HP/email. Input objek biasa (divalidasi zod di domain). */
export async function periksaDataWargaAksi(input: InputDataWarga): Promise<HasilDaftar> {
  try {
    return await periksaDataWarga(input, DEPS);
  } catch (e) {
    console.error("[daftar] periksa data gagal", e);
    return { ok: false, pesan: "Data belum bisa diperiksa. Coba lagi." };
  }
}

/** Langkah 2 daftar: buat akun warga lengkap. TODO(hamim): wajibkan kode OTP terverifikasi dulu. */
export async function daftar(input: InputDataWarga): Promise<HasilDaftar> {
  try {
    return await daftarWarga(input, DEPS);
  } catch (e) {
    console.error("[daftar] pendaftaran gagal", e);
    return { ok: false, pesan: "Pendaftaran gagal. Coba lagi." };
  }
}
