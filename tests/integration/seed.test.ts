import type { PgTable } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { count, inArray, sql } from "drizzle-orm";
import { aduan, kategori, kecamatan, laporan, opd, pengaturan, profil } from "@/db/schema";
import { AKUN_DEMO, AKUN_DEMO_TAMBAHAN } from "@/lib/akun-demo";
import { ADUAN_CONTOH } from "../../scripts/data/semarang";
import { formatKodeAduan } from "@/domain/kode";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, testDb } from "./helpers";

const KODE_SEED = ADUAN_CONTOH.map((c) => formatKodeAduan(c.n));

async function hitung(tabel: PgTable): Promise<number> {
  const [r] = await testDb.select({ n: count() }).from(tabel);
  return r.n;
}

// Suite lain menyisipkan aduan uji; hitung hanya aduan hasil seed.
async function hitungSeed(): Promise<number> {
  const [r] = await testDb.select({ n: count() }).from(aduan).where(inArray(aduan.kode, KODE_SEED));
  return r.n;
}

describe("seed Kota Semarang", () => {
  let aduanSetelahPertama = 0;

  beforeAll(async () => {
    await seed(testDb, adminAuthClient());
    aduanSetelahPertama = await hitungSeed();
    await seed(testDb, adminAuthClient());
  }, 60000);

  afterAll(async () => {
    await closeTestDb();
  });

  it("jumlah data master sesuai", async () => {
    expect(await hitung(kecamatan)).toBe(16);
    expect(await hitung(opd)).toBe(4);
    expect(await hitung(kategori)).toBe(8);
    expect(await hitung(pengaturan)).toBe(1);
  });

  it("profil demo = 6", async () => {
    const emails = [...Object.values(AKUN_DEMO), ...AKUN_DEMO_TAMBAHAN].map((a) => a.email);
    const r = await testDb.execute(
      sql`select count(*)::int as n from profil p join auth.users u on u.id = p.id where u.email in (${sql.join(emails.map((e) => sql`${e}`), sql`, `)})`,
    );
    expect((r as unknown as { n: number }[])[0].n).toBe(6);
    expect(await hitung(profil)).toBeGreaterThanOrEqual(6);
  });

  it("idempoten: jumlah aduan sama setelah run kedua", async () => {
    expect(aduanSetelahPertama).toBeGreaterThanOrEqual(12);
    expect(await hitungSeed()).toBe(aduanSetelahPertama);
    expect(await hitung(laporan)).toBe(aduanSetelahPertama);
  });

  it("semua aduan.lokasi di dalam bounding box Semarang", async () => {
    const rows = await testDb
      .select({ lokasi: aduan.lokasi })
      .from(aduan)
      .where(inArray(aduan.kode, KODE_SEED));
    for (const { lokasi } of rows) {
      expect(lokasi.x).toBeGreaterThanOrEqual(110.35);
      expect(lokasi.x).toBeLessThanOrEqual(110.5);
      expect(lokasi.y).toBeGreaterThanOrEqual(-7.1);
      expect(lokasi.y).toBeLessThanOrEqual(-6.95);
    }
  });

  it("aduan Dishub dan status menunggu_verifikasi/didisposisikan per OPD tersedia", async () => {
    const r = (await testDb.execute(
      sql`select o.singkatan, a.status, count(*)::int as n from aduan a left join opd o on o.id = a.opd_id group by 1, 2`,
    )) as unknown as { singkatan: string | null; status: string; n: number }[];
    const ada = (s: string | null, st: string) => r.some((x) => x.singkatan === s && x.status === st);
    expect(ada("DPU", "didisposisikan")).toBe(true);
    expect(ada("Dishub", "didisposisikan")).toBe(true);
    expect(r.some((x) => x.status === "menunggu_verifikasi")).toBe(true);
    expect(r.filter((x) => x.singkatan === "Dishub").length).toBeGreaterThan(0);
  });
});
