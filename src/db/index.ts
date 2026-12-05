import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Koneksi lewat Supabase Transaction pooler (:6543):
// - prepare: false -> prepared statement tidak didukung di mode transaksi.
// - max_pipeline: 1 -> Supavisor :6543 tidak mendukung pipelining lintas transaksi
//   (bawaan postgres v4 max_pipeline=100 membuat soket menggantung beberapa menit).
// - fetch_types: false -> lewati introspeksi katalog pg_type untuk OID enum/PostGIS
//   yang menahan (pause) koneksi di pooler; Drizzle memetakan tipe sendiri.
// - idle_timeout/keep_alive/query_timeout/queue_timeout -> buang soket menganggur
//   sebelum diputus NAT dan cegah query menggantung tanpa batas.
const KUNCIPOOL = "__aduhaiPgV2" as const;
const global = globalThis as unknown as {
  __aduhaiPg?: postgres.Sql;
  [KUNCIPOOL]?: postgres.Sql;
};

if (global.__aduhaiPg && !global[KUNCIPOOL]) {
  global.__aduhaiPg.end({ timeout: 1 }).catch(() => {});
  delete global.__aduhaiPg;
}

const client =
  global[KUNCIPOOL] ??
  postgres(process.env.DATABASE_URL!, {
    prepare: false,
    max_pipeline: 1,
    fetch_types: false,
    max: 8,
    idle_timeout: 15,
    keep_alive: 15,
    max_lifetime: 60 * 10,
    connect_timeout: 8,
    query_timeout: 15,
    queue_timeout: 15,
  });

if (process.env.NODE_ENV !== "production") global[KUNCIPOOL] = client;

export const db = drizzle({ client, schema });
