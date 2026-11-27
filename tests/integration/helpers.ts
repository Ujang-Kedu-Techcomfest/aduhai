import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import * as schema from "@/db/schema";

const client = postgres(process.env.DATABASE_URL!, { prepare: false, max: 2 });

export const testDb = drizzle({ client, schema });

export async function closeTestDb() {
  await client.end({ timeout: 5 });
}

const opsi = { auth: { persistSession: false, autoRefreshToken: false } };

export function anonClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    opsi,
  );
}

export function adminAuthClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    opsi,
  ).auth.admin;
}
