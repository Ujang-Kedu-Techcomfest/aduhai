import { afterAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { getStatistikPublikTanpaCache, getBerandaPublikTanpaCache, rakitBeranda } from "@/server/dal/statistik";
import { listAduanPublikTanpaCache } from "@/server/dal/publik";
import { closeTestDb, testDb } from "./helpers";

describe("getBerandaPublikTanpaCache", () => {
  afterAll(closeTestDb);

  it("tuntas = aduan berstatus selesai + selesai_terverifikasi; sisanya dari statistik dan daftar terbaru", async () => {
    const [{ n }] = await testDb.execute<{ n: number }>(
      sql`select count(*)::int as n from aduan where status in ('selesai', 'selesai_terverifikasi')`,
    );
    const b = await getBerandaPublikTanpaCache(4);
    const s = await getStatistikPublikTanpaCache();
    expect(b.tuntas).toBe(n);
    expect(b.tuntas).toBe(s.selesai);
    expect(b.persenTerverifikasi).toBe(s.persenTerverifikasi);
    expect(b.responsJam).toBe(s.responsJam);
    expect(b.titikRawan).toBe(s.titikRawan);
    expect(b.terbaru.map((x) => x.kode)).toEqual((await listAduanPublikTanpaCache(4)).map((x) => x.kode));
    expect(Object.keys(b).sort()).toEqual(["persenTerverifikasi", "responsJam", "terbaru", "titikRawan", "tuntas"]);
  });
});

describe("rakitBeranda (data kosong)", () => {
  it("kosong -> tuntas 0, persen/respons null, daftar kosong", () => {
    const kosong = {
      totalLaporan: 0, totalAduan: 0, selesai: 0, terverifikasi: 0, persenTerverifikasi: null,
      laporanDigabung: 0, responsJam: null, titikRawan: 0,
    };
    expect(rakitBeranda(kosong, [])).toEqual({ tuntas: 0, persenTerverifikasi: null, responsJam: null, titikRawan: 0, terbaru: [] });
  });
});
