import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { aduan, kategori } from "@/db/schema";
import { anonClient, closeTestDb, testDb } from "./helpers";

const TABEL = [
  "aduan",
  "laporan",
  "profil",
  "pengaturan",
  "riwayat_status",
  "kabupaten_kota",
  "kecamatan",
  "kategori",
  "opd",
  "opd_kategori",
  "lokasi_penting",
  "bukti",
  "tanggapan",
  "sengketa",
  "perpanjangan",
  "notifikasi",
] as const;

const KODE_KATEGORI = "rls-test";
const KODE_ADUAN = "ADH-RLSTEST";

describe("RLS: anon tidak bisa membaca tabel public", () => {
  beforeAll(async () => {
    const [kat] = await testDb
      .insert(kategori)
      .values({ kode: KODE_KATEGORI, nama: "RLS test", batasWaktuHari: 7 })
      .returning();
    await testDb.insert(aduan).values({
      kode: KODE_ADUAN,
      kategoriId: kat.id,
      status: "menunggu_verifikasi",
      lokasi: { x: 110.42, y: -6.99 },
      keparahan: 3,
      skorPrioritas: 50,
    });
    await testDb.execute(
      sql`insert into pengaturan (id) values (true) on conflict do nothing`,
    );
  });

  afterAll(async () => {
    await testDb.delete(aduan).where(eq(aduan.kode, KODE_ADUAN));
    await testDb.delete(kategori).where(eq(kategori.kode, KODE_KATEGORI));
    await closeTestDb();
  });

  it("baris benar-benar ada lewat koneksi Drizzle", async () => {
    const rows = await testDb.select().from(aduan).where(eq(aduan.kode, KODE_ADUAN));
    expect(rows).toHaveLength(1);
  });

  it.each(TABEL)("anon select %s kosong atau error", async (t) => {
    const { data, error } = await anonClient().from(t).select("*");
    expect(error !== null || (Array.isArray(data) && data.length === 0)).toBe(true);
  });
});
