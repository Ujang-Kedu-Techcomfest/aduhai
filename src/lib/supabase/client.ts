import { createBrowserClient } from "@supabase/ssr";

// Supabase di browser: hanya untuk Auth, Storage, dan Realtime.
// Data utama dibaca/ditulis lewat Drizzle di server (src/db).
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
