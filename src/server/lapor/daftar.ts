import "server-only";
import { z } from "zod";
import { buatProfilWarga } from "@/server/dal/profil";

export type HasilSignUp = {
  userId: string | null;
  sudahAda: boolean;
  perluKonfirmasi: boolean;
  error: string | null;
};

export type HasilDaftar = { ok: true; perluKonfirmasi: boolean } | { ok: false; pesan: string };

const skema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80, "Nama maksimal 80 karakter."),
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(8, "Password minimal 8 karakter."),
});

/** Validasi lalu daftarkan warga. `signUp` diinjeksi agar bisa diuji. */
export async function daftarWarga(
  input: { nama: string; email: string; password: string },
  deps: { signUp: (email: string, password: string) => Promise<HasilSignUp> },
): Promise<HasilDaftar> {
  const cek = skema.safeParse(input);
  if (!cek.success) return { ok: false, pesan: cek.error.issues[0].message };
  const { nama, email, password } = cek.data;

  const r = await deps.signUp(email, password);
  if (r.sudahAda) return { ok: false, pesan: "Email sudah terdaftar. Silakan masuk." };
  if (r.error || !r.userId) return { ok: false, pesan: "Pendaftaran gagal. Coba lagi." };

  await buatProfilWarga(r.userId, nama);
  return { ok: true, perluKonfirmasi: r.perluKonfirmasi };
}
