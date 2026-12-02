import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, kategori } from "@/db/schema";
import { listAduanPublikTanpaCache } from "@/server/dal/publik";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const KODE = ["ADH-PUB-001", "ADH-PUB-002", "ADH-PUB-003"];

describe("listAduanPublikTanpaCache", () => {
  beforeAll(async () => {
    await seed(testDb, adminAuthClient());
    await hapusAduanUji(KODE);
    const [kat] = await testDb.select().from(kategori).limit(1);
    const dasar = { kategoriId: kat.id, keparahan: 3, lokasi: { x: 110.42, y: -6.99 } };
    await testDb.insert(aduan).values([
      { ...dasar, kode: KODE[0], status: "menunggu_verifikasi", dibuatPada: new Date("2030-01-01") },
      { ...dasar, kode: KODE[1], status: "ditolak", dibuatPada: new Date("2030-01-02") },
      { ...dasar, kode: KODE[2], status: "dikerjakan", dibuatPada: new Date("2030-01-03") },
    ]);
  });
  afterAll(async () => {
    await hapusAduanUji(KODE);
    await closeTestDb();
  });

  it("paling banyak limit baris, bukan ditolak, urut terbaru", async () => {
    const hasil = await listAduanPublikTanpaCache(5);
    expect(hasil.length).toBeLessThanOrEqual(5);
    expect(hasil.every((r) => r.status !== "ditolak")).toBe(true);
    expect(hasil.map((r) => r.kode)).not.toContain(KODE[1]);
    const waktu = hasil.map((r) => r.dibuatPada.getTime());
    expect(waktu).toEqual([...waktu].sort((a, b) => b - a));
    expect(hasil[0].kode).toBe(KODE[2]);
    expect(await listAduanPublikTanpaCache(1)).toHaveLength(1);
  });

  it("tidak membocorkan identitas", async () => {
    const [r] = await listAduanPublikTanpaCache(1);
    expect(Object.keys(r).sort()).toEqual(
      ["alamat", "belumTerverifikasi", "deskripsi", "dibuatPada", "fotoUrl", "kategoriNama", "kode", "status", "titik"].sort(),
    );
    expect(r).not.toHaveProperty("pelaporId");
    expect(r).not.toHaveProperty("petugasId");
  });
});
