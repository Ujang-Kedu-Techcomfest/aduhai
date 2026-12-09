import "server-only";
import { validasiDataWarga, type FieldDataWarga, type InputDataWarga } from "@/domain/data-warga";

export type HasilDaftar = { ok: true } | { ok: false; pesan: string; field?: FieldDataWarga };

type FieldUnik = "nik" | "noHp" | "email";

/** Dependensi pendaftaran, disuntikkan agar logika bisa diuji tanpa database/Supabase. */
export type DepsDaftar = {
  /** Field pertama yang sudah dipakai akun lain, atau `null`. */
  cekTerpakai: (v: { nik: string; noHp: string; email: string }) => Promise<FieldUnik | null>;
  /** Id kecamatan bernama `kecamatan` di dalam `kota`, atau `null`. */
  cariKecamatanId: (kota: string, kecamatan: string) => Promise<string | null>;
  /** Buat user Supabase Auth (email + nomor HP, tanpa kata sandi: masuk lewat OTP HP). */
  buatUser: (v: { email: string; noHp: string; nama: string }) => Promise<{ userId: string } | { sudahAda: true }>;
  buatProfil: (
    id: string,
    nama: string,
    data: { nik: string; noHp: string; kecamatanId: string; kelurahan: string },
  ) => Promise<void>;
  /** Dipanggil bila profil gagal dibuat, supaya tidak ada user auth yatim. */
  hapusUser: (userId: string) => Promise<void>;
};

export const PESAN_TERPAKAI: Record<FieldUnik, string> = {
  nik: "NIK sudah terdaftar. Silakan masuk dengan nomor HP Anda.",
  noHp: "Nomor HP sudah dipakai akun lain.",
  email: "Email sudah dipakai akun lain.",
};

export const PESAN_EMAIL_GOOGLE = "Email ini sudah terhubung dengan Google. Lanjutkan dengan tombol Google.";

/**
 * Hasil untuk email yang sudah dipakai: akun yang hanya punya identitas Google diarahkan ke tombol Google,
 * selain itu "Email sudah dipakai akun lain.". `providerAkun` = provider identitas akun pemilik email.
 */
export async function hasilEmailTerpakai(
  email: string,
  providerAkun: (email: string) => Promise<string[]>,
): Promise<HasilDaftar> {
  const provider = await providerAkun(email);
  const hanyaGoogle = provider.includes("google") && !provider.includes("email");
  return { ok: false, field: "email", pesan: hanyaGoogle ? PESAN_EMAIL_GOOGLE : PESAN_TERPAKAI.email };
}

/**
 * Langkah 1 pendaftaran ("Daftar & kirim kode OTP"): validasi format dan keunikan NIK/HP/email.
 * Tidak membuat apa pun. Pengiriman OTP ke HP dikerjakan terpisah (TODO(hamim)).
 */
export async function periksaDataWarga(
  input: InputDataWarga,
  deps: Pick<DepsDaftar, "cekTerpakai">,
): Promise<HasilDaftar> {
  const cek = validasiDataWarga(input);
  if (!cek.ok) return cek;
  const { nik, noHp, email } = cek.data;
  const terpakai = await deps.cekTerpakai({ nik, noHp, email });
  if (terpakai) return { ok: false, field: terpakai, pesan: PESAN_TERPAKAI[terpakai] };
  return { ok: true };
}

/**
 * Langkah 2 pendaftaran ("Selesaikan pendaftaran"): buat user auth + profil warga lengkap.
 * TODO(hamim): panggil hanya setelah kode OTP nomor HP terverifikasi.
 */
export async function daftarWarga(input: InputDataWarga, deps: DepsDaftar): Promise<HasilDaftar> {
  const cek = validasiDataWarga(input);
  if (!cek.ok) return cek;
  const d = cek.data;

  const terpakai = await deps.cekTerpakai({ nik: d.nik, noHp: d.noHp, email: d.email });
  if (terpakai) return { ok: false, field: terpakai, pesan: PESAN_TERPAKAI[terpakai] };

  const kecamatanId = await deps.cariKecamatanId(d.kota, d.kecamatan);
  if (!kecamatanId) return { ok: false, field: "kecamatan", pesan: "Pilih kecamatan." };

  const user = await deps.buatUser({ email: d.email, noHp: d.noHp, nama: d.nama });
  if ("sudahAda" in user) {
    return { ok: false, field: "email", pesan: "Email atau nomor HP sudah dipakai akun lain." };
  }

  try {
    await deps.buatProfil(user.userId, d.nama, {
      nik: d.nik,
      noHp: d.noHp,
      kecamatanId,
      kelurahan: d.kelurahan,
    });
  } catch (e) {
    console.error("daftarWarga: gagal membuat profil", e);
    try {
      await deps.hapusUser(user.userId);
    } catch (e2) {
      console.error("daftarWarga: gagal menghapus user yatim", user.userId, e2);
    }
    return { ok: false, pesan: "Pendaftaran gagal. Coba lagi." };
  }
  return { ok: true };
}
