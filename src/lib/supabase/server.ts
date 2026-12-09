import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { COOKIE_SESI_SINGKAT, opsiCookieSesi } from "./ingat-saya";

// Supabase di server (Server Components, Server Actions, Route Handlers).
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            const sesiSingkat = cookieStore.get(COOKIE_SESI_SINGKAT)?.value === "1";
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, opsiCookieSesi(options, sesiSingkat)),
            );
          } catch {
            // Dipanggil dari Server Component: cookie tidak bisa ditulis di sini.
            // Aman diabaikan karena proxy.ts yang memperbarui sesi di setiap request.
          }
        },
      },
    },
  );
}
