"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AKUN_DEMO } from "@/lib/akun-demo";
import { serverEnv } from "@/lib/env";
import { BERANDA_ROLE, getSesiDariUserId, type Role } from "@/server/auth";

export type HasilMasuk = { ok: false; pesan: string } | null;

const ROLE_SCHEMA = z.enum(["warga", "admin", "operator", "petugas"]);

const GAGAL = { ok: false, pesan: "Email atau password salah." } as const;

async function masukDenganPassword(email: string, password: string): Promise<HasilMasuk> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return GAGAL;

  const sesi = await getSesiDariUserId(data.user.id);
  if (!sesi) {
    await supabase.auth.signOut();
    return { ok: false, pesan: "Akun tidak aktif atau belum memiliki profil." };
  }
  redirect(BERANDA_ROLE[sesi.role]);
}

/** Login email+password. Dipakai dengan useActionState: (state, formData). */
export async function masuk(_state: HasilMasuk, formData: FormData): Promise<HasilMasuk> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { ok: false, pesan: "Email dan password wajib diisi." };
  return masukDenganPassword(email, password);
}

/** Login cepat akun demo. Melempar error jika DEMO_LOGIN_ENABLED bukan true. */
export async function masukCepat(role: Role): Promise<HasilMasuk> {
  if (!serverEnv.DEMO_LOGIN_ENABLED) throw new Error("Login cepat tidak aktif.");
  const cek = ROLE_SCHEMA.safeParse(role);
  if (!cek.success) return { ok: false, pesan: "Role tidak dikenal." };
  const akun = AKUN_DEMO[cek.data];
  return masukDenganPassword(akun.email, akun.password);
}

export async function keluar(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
