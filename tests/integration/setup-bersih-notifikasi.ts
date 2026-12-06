import postgres from "postgres";
import { afterAll, beforeAll } from "vitest";
import { adalahDatabaseLokal } from "../../src/lib/db-lokal";

/*
 * Dijalankan untuk setiap berkas test integrasi (setupFiles): notifikasi yang dibuat selama berkas itu berjalan untuk
 * AKUN DEMO dihapus setelah selesai, supaya test tidak menumpuk sampah di notifikasi akun demo lokal. Hanya penerima
 * akun demo (email *@demo.aduhai.id) dan hanya baris yang dibuat sejak berkas mulai. Baris `log_aktivitas` dengan pelaku akun demo
 * dibersihkan dengan cara yang sama. Memakai koneksi sendiri karena
 * test menutup koneksi bersamanya di afterAll mereka. Test yang membuat akun sendiri membersihkan akun itu sendiri.
 * Catatan: pemakaian manual aplikasi dengan akun demo selama test berjalan juga ikut terhapus (kriterianya akun demo + waktu,
 * bukan asal baris). Menolak berjalan bila DATABASE_URL bukan database lokal.
 */
let mulai: string | null = null;
const url = () => process.env.DATABASE_URL!;

beforeAll(async () => {
  // Pagar: pembersih ini menghapus data, jadi menolak (test gagal) bila DATABASE_URL bukan database lokal.
  if (!adalahDatabaseLokal(process.env.DATABASE_URL)) {
    throw new Error("Test integrasi ditolak: DATABASE_URL harus mengarah ke 127.0.0.1, localhost, atau [::1] tanpa parameter host/port.");
  }
  const c = postgres(url(), { prepare: false, max: 1 });
  try {
    mulai = (await c`select clock_timestamp()::text as t`)[0].t as string;
  } finally {
    await c.end({ timeout: 5 });
  }
});

afterAll(async () => {
  if (!mulai) return;
  const c = postgres(url(), { prepare: false, max: 1 });
  try {
    await c`delete from notifikasi where dibuat_pada >= ${mulai}::timestamptz
      and penerima_id in (select p.id from profil p join auth.users u on u.id = p.id where u.email like '%@demo.aduhai.id')`;
    // log_aktivitas append-only: trigger dimatikan hanya di dalam transaksi ini; hanya baris pelaku akun demo sejak mulai.
    await c.begin(async (tx) => {
      await tx`alter table log_aktivitas disable trigger log_aktivitas_append_only`;
      await tx`delete from log_aktivitas where dibuat_pada >= ${mulai!}::timestamptz
        and pelaku_id in (select p.id from profil p join auth.users u on u.id = p.id where u.email like '%@demo.aduhai.id')`;
      await tx`alter table log_aktivitas enable trigger log_aktivitas_append_only`;
    });
  } finally {
    await c.end({ timeout: 5 });
  }
});
