import "server-only";
import { z } from "zod";
import { buatProfilWarga as buatProfilBawaan } from "@/server/dal/profil";

export type HasilSignUp = {
  userId: string | null;
  sudahAda: boolean;
  perluKonfirmasi: boolean;
  error: string | null;
};

type DataSignUp = {
  user: { id: string; identities?: unknown[] | null } | null;
  session: unknown | null;
};
type ErrorSignUp = { code?: string; message: string } | null;

/** Petakan respons supabase.auth.signUp ke HasilSignUp. Murni, bisa diuji. */
export function petakanHasilSignUp(data: DataSignUp | null, error: ErrorSignUp): HasilSignUp {
  if (error) {
    const sudahAda = error.code === "user_already_exists" || /already registered/i.test(error.message);
    return { userId: null, sudahAda, perluKonfirmasi: false, error: error.message };
  }
  if (!data?.user) return { userId: null, sudahAda: false, perluKonfirmasi: false, error: "Tidak ada user." };
  // Konfirmasi email aktif + email sudah ada: user palsu tanpa identities.
  if (data.user.identities?.length === 0) {
    return { userId: null, sudahAda: true, perluKonfirmasi: false, error: null };
  }
  return { userId: data.user.id, sudahAda: false, perluKonfirmasi: !data.session, error: null };
}

export type HasilDaftar = { ok: true; perluKonfirmasi: boolean } | { ok: false; pesan: string };

const skema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80, "Nama maksimal 80 karakter."),
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(8, "Password minimal 8 karakter."),
});

/** Validasi lalu daftarkan warga. `signUp` diinjeksi agar bisa diuji. */
export async function daftarWarga(
  input: { nama: string; email: string; password: string },
  deps: {
    signUp: (email: string, password: string, nama: string) => Promise<HasilSignUp>;
    /** Dipanggil jika profil gagal dibuat, supaya tidak ada user auth yatim. */
    hapusUser?: (userId: string) => Promise<void>;
    buatProfil?: (id: string, nama: string) => Promise<void>;
  },
): Promise<HasilDaftar> {
  const cek = skema.safeParse(input);
  if (!cek.success) return { ok: false, pesan: cek.error.issues[0].message };
  const { nama, email, password } = cek.data;

  const r = await deps.signUp(email, password, nama);
  if (r.sudahAda) return { ok: false, pesan: "Email sudah terdaftar. Silakan masuk." };
  if (r.error || !r.userId) return { ok: false, pesan: "Pendaftaran gagal. Coba lagi." };

  try {
    await (deps.buatProfil ?? buatProfilBawaan)(r.userId, nama);
  } catch (e) {
    console.error("daftarWarga: gagal membuat profil", e);
    try {
      await deps.hapusUser?.(r.userId);
    } catch (e2) {
      console.error("daftarWarga: gagal menghapus user yatim", r.userId, e2);
    }
    return { ok: false, pesan: "Pendaftaran gagal. Coba lagi." };
  }
  return { ok: true, perluKonfirmasi: r.perluKonfirmasi };
}
