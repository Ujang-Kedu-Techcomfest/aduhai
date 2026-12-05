import { pathToFileURL } from "node:url";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { AKUN_DEMO, AKUN_DEMO_TAMBAHAN } from "../src/lib/akun-demo";

/**
 * Bersihkan sisa test pada akun demo di database LOKAL: semua notifikasi milik akun demo dan baris `log_aktivitas`
 * yang pelaku atau objeknya akun demo. Seed tidak membuat notifikasi/log, jadi baris-baris ini hanya berasal dari
 * test integrasi atau dari mencoba aplikasi dengan akun demo. Data akun lain, aduan, dan baris log lain tidak disentuh.
 *
 * Menolak berjalan kecuali host DATABASE_URL adalah 127.0.0.1 atau localhost. `--dry-run`: hanya menghitung.
 * `log_aktivitas` append-only: trigger dimatikan hanya di dalam transaksi ini.
 */
const HOST_DIIZINKAN = new Set(["127.0.0.1", "localhost"]);

export function adalahDatabaseLokal(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return HOST_DIIZINKAN.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

export const EMAIL_DEMO = [...new Set([...Object.values(AKUN_DEMO).map((a) => a.email), ...AKUN_DEMO_TAMBAHAN.map((a) => a.email)])];

async function main() {
  const nextEnv = await import("@next/env");
  const loadEnvConfig = nextEnv.loadEnvConfig ?? nextEnv.default.loadEnvConfig;
  const nodeEnvAwal = process.env.NODE_ENV;
  (process.env as Record<string, string | undefined>).NODE_ENV = "development";
  loadEnvConfig(process.cwd(), true);
  (process.env as Record<string, string | undefined>).NODE_ENV = nodeEnvAwal;

  const url = process.env.DATABASE_URL;
  if (!adalahDatabaseLokal(url)) {
    throw new Error("bersihkan:lokal ditolak: DATABASE_URL harus mengarah ke 127.0.0.1 atau localhost.");
  }
  const dry = process.argv.includes("--dry-run");
  const client = postgres(url!, { prepare: false, max: 1 });
  const db = drizzle({ client, schema });
  try {
    const demo = sql.join(EMAIL_DEMO.map((e) => sql`${e}`), sql`, `);
    const idDemo = sql`(select p.id from profil p join auth.users u on u.id = p.id where u.email in (${demo}))`;
    const cond = sql`pelaku_id in ${idDemo} or objek_id in ${idDemo}`;
    const [h] = await db.execute<{ notif: number; log: number }>(sql`
      select (select count(*)::int from notifikasi where penerima_id in ${idDemo}) as notif,
             (select count(*)::int from log_aktivitas where ${cond}) as log`);
    console.log(`Notifikasi akun demo: ${h.notif}; log aktivitas akun demo: ${h.log}.`);
    if (dry) {
      console.log("--dry-run: tidak ada yang dihapus.");
      return;
    }
    await db.transaction(async (tx) => {
      await tx.execute(sql`delete from notifikasi where penerima_id in ${idDemo}`);
      await tx.execute(sql`alter table log_aktivitas disable trigger log_aktivitas_append_only`);
      try {
        await tx.execute(sql`delete from log_aktivitas where ${cond}`);
      } finally {
        await tx.execute(sql`alter table log_aktivitas enable trigger log_aktivitas_append_only`);
      }
    });
    console.log("Selesai: notifikasi dan log akun demo dihapus.");
  } finally {
    await client.end({ timeout: 5 });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
