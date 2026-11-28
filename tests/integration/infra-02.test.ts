import { afterAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { closeTestDb, testDb } from "./helpers";

afterAll(closeTestDb);

describe("infra sub-rencana 02", () => {
  it("kode_aduan_seq mulai di atas kode aduan terbesar dan naik monoton", async () => {
    const maks = await testDb.execute<{ m: number }>(
      sql`select coalesce(max(substring(kode from '[0-9]+$')::int), 0) as m from aduan`,
    );
    const a = await testDb.execute<{ n: string }>(sql`select nextval('kode_aduan_seq')::text as n`);
    const b = await testDb.execute<{ n: string }>(sql`select nextval('kode_aduan_seq')::text as n`);
    expect(Number(a[0].n)).toBeGreaterThan(Number(maks[0].m));
    expect(b[0].n).not.toBe(a[0].n);
  });

  it("kode_laporan_seq mulai di atas kode laporan terbesar", async () => {
    const maks = await testDb.execute<{ m: number }>(
      sql`select coalesce(max(substring(kode from '[0-9]+$')::int), 0) as m from laporan`,
    );
    const a = await testDb.execute<{ n: string }>(sql`select nextval('kode_laporan_seq')::text as n`);
    expect(Number(a[0].n)).toBeGreaterThan(Number(maks[0].m));
  });

  it("bucket laporan privat, 2 MB, jpeg/webp", async () => {
    const r = await testDb.execute<{
      public: boolean;
      file_size_limit: string;
      allowed_mime_types: string[];
    }>(sql`select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'laporan'`);
    expect(r[0].public).toBe(false);
    expect(Number(r[0].file_size_limit)).toBe(2097152);
    expect(r[0].allowed_mime_types).toEqual(["image/jpeg", "image/webp"]);
  });

  it("kolom laporan.kategori_id dan keparahan ada", async () => {
    const r = await testDb.execute<{ column_name: string }>(
      sql`select column_name from information_schema.columns where table_name='laporan' and column_name in ('kategori_id','keparahan')`,
    );
    expect(r.length).toBe(2);
  });
});
