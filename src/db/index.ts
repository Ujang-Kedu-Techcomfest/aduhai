import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Koneksi lewat Supabase Transaction pooler: prepared statement tidak didukung.
// Saat dev, pool disimpan di globalThis agar hot-reload tidak membuat pool baru (dan menumpuk koneksi ke pooler).
// idle_timeout/max_lifetime membuang koneksi menganggur/basi; connect_timeout mencegah menunggu tanpa batas.
const global = globalThis as unknown as { __aduhaiPg?: postgres.Sql };

const client =
  global.__aduhaiPg ??
  postgres(process.env.DATABASE_URL!, {
    prepare: false,
    max: 10,
    idle_timeout: 20,
    max_lifetime: 60 * 30,
    connect_timeout: 10,
  });

if (process.env.NODE_ENV !== "production") global.__aduhaiPg = client;

export const db = drizzle({ client, schema });
