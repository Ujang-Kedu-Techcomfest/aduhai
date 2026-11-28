"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { daftarWarga, petakanHasilSignUp } from "@/server/lapor/daftar";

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
      signUp: async (email, password, nama) => {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { nama } } });
        adaSesi = !!data?.session;
        return petakanHasilSignUp(data, error);
      },
      hapusUser: async (userId) => {
        const { error } = await createAdminClient().auth.admin.deleteUser(userId);
        if (error) throw error;
      },
    },
  );
  if (!hasil.ok) {
    if (adaSesi) {
      try {
        await supabase.auth.signOut();
      } catch (e) {
        console.error(`[daftar] signOut gagal: ${e instanceof Error ? e.name : typeof e}`);
      }
    }
    return hasil;
  }
  if (adaSesi) redirect("/warga");
  return { ok: true, perluKonfirmasi: true };
}
