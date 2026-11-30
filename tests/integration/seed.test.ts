import type { PgTable } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { count, eq, inArray, sql } from "drizzle-orm";
import { aduan, kategori, kecamatan, laporan, opd, pengaturan, profil, sengketa, tanggapan } from "@/db/schema";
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

  it("aduan perlu_tinjau_bukti (n=9) punya tepat satu sengketa bukti_ragu terbuka, tetap satu setelah seed ulang", async () => {
    const [a] = await testDb.select({ id: aduan.id }).from(aduan).where(eq(aduan.kode, formatKodeAduan(9)));
    const s = await testDb.select().from(sengketa).where(eq(sengketa.aduanId, a.id));
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ jenis: "bukti_ragu", status: "terbuka", buktiId: null });
    expect(s[0].alasan).toBeTruthy();
  });

  it("baris baru n=8 dan n=13 (diuji di transaksi yang dibatalkan, data lokal tidak berubah)", async () => {
    class Batal extends Error {}
    const kode = [formatKodeAduan(8), formatKodeAduan(13)];
    const sebelum = await hitungSeed();
    await expect(
      testDb.transaction(async (tx) => {
        const ids = sql.join(kode.map((k) => sql`${k}`), sql`, `);
        await tx.execute(sql`delete from tanggapan where aduan_id in (select id from aduan where kode in (${ids}))`);
        await tx.execute(sql`delete from laporan where aduan_id in (select id from aduan where kode in (${ids}))`);
        await tx.execute(sql`alter table riwayat_status disable trigger riwayat_status_append_only`);
        await tx.execute(sql`delete from riwayat_status where aduan_id in (select id from aduan where kode in (${ids}))`);
        await tx.execute(sql`alter table riwayat_status enable trigger riwayat_status_append_only`);
        await tx.execute(sql`delete from aduan where kode in (${ids})`);
        await seed(tx as unknown as Parameters<typeof seed>[0], adminAuthClient());

        const baris = await tx.select().from(aduan).where(inArray(aduan.kode, [formatKodeAduan(8), formatKodeAduan(10), formatKodeAduan(13)]));
        const per = (n: number) => baris.find((b) => b.kode === formatKodeAduan(n))!;
        expect(per(8).status).toBe("dikerjakan");
        expect(per(13)).toMatchObject({ status: "didisposisikan", aduanAsalId: per(10).id, kategoriId: per(10).kategoriId, alamat: per(10).alamat });
        expect(per(13).lokasi).toEqual(per(10).lokasi);
        const t = await tx.select().from(tanggapan).where(eq(tanggapan.aduanId, per(10).id));
        expect(t).toHaveLength(1);
        expect(t[0].nilai).toBe("belum_beres");
        throw new Batal();
      }),
    ).rejects.toBeInstanceOf(Batal);
    expect(await hitungSeed()).toBe(sebelum);
  }, 60000);
});
