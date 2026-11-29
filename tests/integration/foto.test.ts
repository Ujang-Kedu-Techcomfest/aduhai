import { afterAll, describe, expect, it } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { hapusFotoLaporan, simpanFotoLaporan, urlFotoLaporan, type FotoValid } from "@/server/foto";

const userId = crypto.randomUUID();
const dibuat: string[] = [];
const foto: FotoValid = {
  data: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]),
  mimeType: "image/jpeg",
};

afterAll(async () => {
  if (dibuat.length) await createAdminClient().storage.from("laporan").remove(dibuat);
});

describe("penyimpanan foto laporan", () => {
  it("menyimpan, bisa diunduh, lalu dihapus", async () => {
    const path = await simpanFotoLaporan(foto);
    dibuat.push(path);
    expect(path).toMatch(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.jpg$/);
    expect(path).not.toContain(userId);

    const bucket = createAdminClient().storage.from("laporan");
    const unduh = await bucket.download(path);
    expect(unduh.error).toBeNull();
    expect(unduh.data?.size).toBe(foto.data.length);

    await hapusFotoLaporan(path);
    const lagi = await bucket.download(path);
    expect(lagi.error).not.toBeNull();
  });

  it("tanggal path memakai Asia/Jakarta (23:30 UTC sudah hari berikutnya)", async () => {
    const path = await simpanFotoLaporan(foto, new Date("2026-12-31T20:30:00Z"));
    dibuat.push(path);
    expect(path.startsWith("2027/01/")).toBe(true);
  });

  it("WebP berakhiran .webp", async () => {
    const path = await simpanFotoLaporan({ ...foto, mimeType: "image/webp" });
    dibuat.push(path);
    expect(path.endsWith(".webp")).toBe(true);
  });

  it("urlFotoLaporan: URL bertoken; path yang gagal tidak ada di hasil", async () => {
    const path = await simpanFotoLaporan(foto);
    dibuat.push(path);
    const hasil = await urlFotoLaporan([path, `${userId}/tidak-ada.jpg`]);
    expect(hasil[path]).toContain("token=");
    expect(hasil[`${userId}/tidak-ada.jpg`]).toBeUndefined();
    expect(await urlFotoLaporan([])).toEqual({});
  });
});
