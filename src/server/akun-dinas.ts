import "server-only";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SesiPengguna } from "@/server/auth";
import { buatProfilDinas } from "@/server/dal/profil";

export const skemaAkunDinas = z.object({
  nama: z.string().trim().min(2, "Nama 2–80 karakter.").max(80, "Nama 2–80 karakter."),
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(8, "Password sementara minimal 8 karakter."),
});

export type InputAkunDinas = {
  nama: string;
  email: string;
  password: string;
  role: "operator" | "petugas";
  opdId: string;
  kecamatanId?: string | null;
  /** Admin/operator yang membuat akun; dicatat di log aktivitas bersama pembuatan profil. */
  pelaku?: Pick<SesiPengguna, "id" | "role"> | null;
};

export type HasilBuatUser = { userId: string | null; sudahAda: boolean };
export type HasilAkunBaru = { ok: true; userId: string } | { ok: false; pesan: string };

const PESAN_GAGAL = "Akun gagal dibuat. Coba lagi.";

async function buatUserBawaan(email: string, password: string): Promise<HasilBuatUser> {
  const { data, error } = await createAdminClient().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) {
    const sudahAda =
      error.code === "email_exists" || error.code === "user_already_exists" || /already (been )?registered/i.test(error.message);
    if (!sudahAda) console.error("buatAkunDinas: createUser gagal", error);
    return { userId: null, sudahAda };
  }
  return { userId: data.user?.id ?? null, sudahAda: false };
}

async function hapusUserBawaan(userId: string): Promise<void> {
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) throw error;
}

/**
 * Buat akun dinas: user auth (email terkonfirmasi) + baris profil. Jika profil gagal,
 * user auth dihapus lagi (tidak ada user yatim). Dependensi bisa diinjeksi untuk uji.
 */
export async function buatAkunDinas(
  input: InputAkunDinas,
  deps: {
    buatUser?: (email: string, password: string) => Promise<HasilBuatUser>;
    hapusUser?: (userId: string) => Promise<void>;
    buatProfil?: (v: {
      id: string;
      nama: string;
      role: "operator" | "petugas";
      opdId: string;
      kecamatanId: string | null;
      pelaku?: Pick<SesiPengguna, "id" | "role"> | null;
    }) => Promise<void>;
  } = {},
): Promise<HasilAkunBaru> {
  const cek = skemaAkunDinas.safeParse(input);
  if (!cek.success) return { ok: false, pesan: cek.error.issues[0].message };
  const { nama, email, password } = cek.data;

  const r = await (deps.buatUser ?? buatUserBawaan)(email, password);
  if (r.sudahAda) return { ok: false, pesan: "Email sudah dipakai akun lain." };
  if (!r.userId) return { ok: false, pesan: PESAN_GAGAL };

  try {
    await (deps.buatProfil ?? buatProfilDinas)({
      id: r.userId,
      nama,
      role: input.role,
      opdId: input.opdId,
      kecamatanId: input.kecamatanId ?? null,
      pelaku: input.pelaku,
    });
  } catch (e) {
    console.error("buatAkunDinas: gagal membuat profil", e);
    try {
      await (deps.hapusUser ?? hapusUserBawaan)(r.userId);
    } catch (e2) {
      console.error("buatAkunDinas: gagal menghapus user yatim", r.userId, e2);
    }
    return { ok: false, pesan: PESAN_GAGAL };
  }
  return { ok: true, userId: r.userId };
}
