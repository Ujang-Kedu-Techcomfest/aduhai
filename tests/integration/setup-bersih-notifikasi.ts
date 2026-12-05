import postgres from "postgres";
import { afterAll, beforeAll } from "vitest";

/*
 * Dijalankan untuk setiap berkas test integrasi (setupFiles): notifikasi yang dibuat selama berkas itu berjalan untuk
 * AKUN DEMO dihapus setelah selesai, supaya test tidak menumpuk sampah di notifikasi akun demo lokal. Hanya penerima
 * akun demo (email *@demo.aduhai.id) dan hanya baris yang dibuat sejak berkas mulai. Baris `log_aktivitas` dengan pelaku akun demo
 * dibersihkan dengan cara yang sama. Memakai koneksi sendiri karena
 * test menutup koneksi bersamanya di afterAll mereka. Test yang membuat akun sendiri membersihkan akun itu sendiri.
 */
let mulai: string | null = null;
const url = () => process.env.DATABASE_URL!;

beforeAll(async () => {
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
