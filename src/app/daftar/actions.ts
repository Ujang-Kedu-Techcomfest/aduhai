"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { daftarWarga } from "@/server/lapor/daftar";

export type HasilDaftarAksi = { ok: false; pesan: string } | { ok: true; perluKonfirmasi: true } | null;

/** Pendaftaran warga. Dipakai dengan useActionState: (state, formData). */
export async function daftar(_state: HasilDaftarAksi, formData: FormData): Promise<HasilDaftarAksi> {
  const supabase = await createClient();
  let adaSesi = false;
  const hasil = await daftarWarga(
    {
      nama: String(formData.get("nama") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    },
    {
      signUp: async (email, password) => {
        const nama = String(formData.get("nama") ?? "").trim();
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { nama } } });
        if (error) {
          const sudahAda = error.code === "user_already_exists" || /already registered/i.test(error.message);
          return { userId: null, sudahAda, perluKonfirmasi: false, error: error.message };
        }
        // Konfirmasi email aktif + email sudah ada: user palsu tanpa identities.
        if (!data.user || (data.user.identities?.length ?? 1) === 0) {
          return { userId: null, sudahAda: !!data.user, perluKonfirmasi: false, error: data.user ? null : "no user" };
        }
        adaSesi = !!data.session;
        return { userId: data.user.id, sudahAda: false, perluKonfirmasi: !data.session, error: null };
      },
    },
  );
  if (!hasil.ok) return hasil;
  if (adaSesi) redirect("/warga");
  return { ok: true, perluKonfirmasi: true };
}
