import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";

/** Client Supabase dengan secret key (melewati RLS). Hanya untuk kode server. */
export function createAdminClient(): SupabaseClient {
  return createClient(serverEnv.NEXT_PUBLIC_SUPABASE_URL, serverEnv.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Client Supabase publik TANPA sesi/cookie. Untuk alur auth atas nama orang lain (admin mendaftarkan warga):
 * signUp/verifyOtp di sini tidak menimpa sesi pengguna yang sedang masuk.
 */
export function createClientTanpaSesi(): SupabaseClient {
  return createClient(serverEnv.NEXT_PUBLIC_SUPABASE_URL, serverEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
