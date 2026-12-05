import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { inArray, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import { aduan, laporan } from "@/db/schema";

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

/**
 * Hapus aduan uji beserta riwayatnya. riwayat_status append-only, jadi trigger
 * dimatikan hanya di dalam transaksi pembersihan ini.
 */
export async function hapusAduanUji(kodes: string[]) {
  if (kodes.length === 0) return;
  const daftarKode = sql.join(
    kodes.map((k) => sql`${k}`),
    sql`, `,
  );
  // Urutan FK: tanggapan (merujuk aduan dan laporan) dan sengketa (merujuk aduan dan bukti) dulu,
  // lalu laporan dan bukti, lalu sisanya.
  await testDb.execute(
    sql`delete from tanggapan where aduan_id in (select id from aduan where kode in (${daftarKode}))
      or laporan_id in (select id from laporan where aduan_id in (select id from aduan where kode in (${daftarKode})))`,
  );
  await testDb.execute(
    sql`delete from sengketa where aduan_id in (select id from aduan where kode in (${daftarKode}))
      or bukti_id in (select id from bukti where aduan_id in (select id from aduan where kode in (${daftarKode})))`,
  );
  await testDb.execute(
    sql`delete from laporan where aduan_id in (select id from aduan where kode in (${daftarKode}))`,
  );
  await testDb.execute(
    sql`delete from kandidat_duplikat where aduan_id in (select id from aduan where kode in (${daftarKode}))
      or aduan_mirip_id in (select id from aduan where kode in (${daftarKode}))`,
  );
  for (const tabel of ["bukti", "kendala"]) {
    await testDb.execute(
      sql`delete from ${sql.identifier(tabel)} where aduan_id in (select id from aduan where kode in (${daftarKode}))`,
    );
  }
  await testDb.execute(
    sql`delete from perpanjangan where aduan_id in (select id from aduan where kode in (${daftarKode}))`,
  );
  await testDb.execute(
    sql`delete from cek_kemiripan where aduan_id in (select id from aduan where kode in (${daftarKode}))`,
  );
  await testDb.transaction(async (tx) => {
    await tx.execute(sql`alter table riwayat_status disable trigger riwayat_status_append_only`);
    await tx.execute(
      sql`delete from riwayat_status where aduan_id in (select id from aduan where kode in (${sql.join(
        kodes.map((k) => sql`${k}`),
        sql`, `,
      )}))`,
    );
    await tx.execute(sql`alter table riwayat_status enable trigger riwayat_status_append_only`);
    // log_aktivitas juga append-only dan tanpa FK ke aduan: bersihkan barisnya agar tidak tertinggal.
    await tx.execute(sql`alter table log_aktivitas disable trigger log_aktivitas_append_only`);
    await tx.execute(sql`delete from log_aktivitas where objek_jenis = 'aduan' and objek_label in (${daftarKode})`);
    await tx.execute(sql`alter table log_aktivitas enable trigger log_aktivitas_append_only`);
  });
  // Aduan lain (anak laporan ulang, mis. anak otomatis yang kode-nya tidak dilacak test) yang menunjuk aduan
  // ini sebagai asal: lepas tautannya (jenis_ulang ikut null karena check), lalu hapus.
  await testDb.execute(
    sql`update aduan set aduan_asal_id = null, jenis_ulang = null
      where aduan_asal_id in (select id from aduan where kode in (${daftarKode}))`,
  );
  await testDb.delete(aduan).where(inArray(aduan.kode, kodes));
}

/** Hapus laporan uji berdasarkan kode laporan. */
export async function hapusLaporanUji(kodes: string[]) {
  if (kodes.length === 0) return;
  await testDb.execute(
    sql`delete from tanggapan where laporan_id in (select id from laporan where kode in (${sql.join(
      kodes.map((k) => sql`${k}`),
      sql`, `,
    )}))`,
  );
  await testDb.delete(laporan).where(inArray(laporan.kode, kodes));
}
