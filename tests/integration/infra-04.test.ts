import { afterAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { createAdminClient } from "@/lib/supabase/admin";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { hapusFoto, simpanFoto, unduhFoto, urlFoto, type FotoValid } from "@/server/foto";
import { closeTestDb, testDb } from "./helpers";

const foto: FotoValid = {
  data: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]),
  mimeType: "image/jpeg",
};
const dibuat: string[] = [];

afterAll(async () => {
  if (dibuat.length) await createAdminClient().storage.from("bukti").remove(dibuat);
  await closeTestDb();
});

describe("infra sub-rencana 04", () => {
  it("bucket bukti privat, 2 MB, jpeg/webp", async () => {
    const r = await testDb.execute<{
      public: boolean;
      file_size_limit: string;
      allowed_mime_types: string[];
    }>(sql`select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'bukti'`);
    expect(r[0].public).toBe(false);
    expect(Number(r[0].file_size_limit)).toBe(2097152);
    expect(r[0].allowed_mime_types).toEqual(["image/jpeg", "image/webp"]);
  });

  it("kolom baru ada", async () => {
    const r = await testDb.execute<{ t: string; c: string }>(
      sql`select table_name t, column_name c from information_schema.columns where
        (table_name='bukti' and column_name in ('akurasi_m','percobaan_ai'))
        or (table_name='aduan' and column_name='mulai_dikerjakan_pada')
        or (table_name='pengaturan' and column_name='akurasi_gps_maks_m')
        or (table_name='kendala' and column_name in ('aduan_id','petugas_id','alasan','catatan','usulan_hari','foto_path','status','dibuat_pada','ditindaklanjuti_oleh','ditindaklanjuti_pada'))`,
    );
    expect(r.length).toBe(14);
  });

  it("kendala menolak usulan_hari di luar 1/3/7", async () => {
    const r = await testDb.execute<{ definisi: string }>(
      sql`select pg_get_constraintdef(oid) definisi from pg_constraint where conrelid='kendala'::regclass and contype='c'`,
    );
    expect(r.some((x) => /usulan_hari/.test(x.definisi))).toBe(true);
  });

  it("bacaPengaturan membaca radiusBuktiM 30, akurasiGpsMaksM 50, ambangKeyakinanAi 0,75", async () => {
    const p = await bacaPengaturan();
    expect(p.radiusBuktiM).toBe(30);
    expect(p.akurasiGpsMaksM).toBe(50);
    expect(p.ambangKeyakinanAi).toBe(0.75);
  });

  it("simpan, unduh, URL, hapus di bucket bukti", async () => {
    const path = await simpanFoto("bukti", foto);
    dibuat.push(path);
    expect(path).toMatch(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.jpg$/);
    const unduh = await unduhFoto("bukti", path);
    expect(unduh.data.length).toBe(foto.data.length);
    expect(unduh.mimeType).toBe("image/jpeg");
    const url = await urlFoto("bukti", [path, "x/tidak-ada.jpg"]);
    expect(url[path]).toContain("token=");
    expect(url["x/tidak-ada.jpg"]).toBeUndefined();
    await hapusFoto("bukti", path);
    const lagi = await createAdminClient().storage.from("bukti").download(path);
    expect(lagi.error).not.toBeNull();
  });
});
