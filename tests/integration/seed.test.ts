import type { PgTable } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { count, eq, inArray, sql } from "drizzle-orm";
import { aduan, bukti, kategori, kecamatan, laporan, opd, pengaturan, profil, sengketa, tanggapan } from "@/db/schema";
import { AKUN_DEMO, AKUN_DEMO_TAMBAHAN } from "../../scripts/akun-demo";
import { ADUAN_CONTOH } from "../../scripts/data/semarang";
import { formatKodeAduan } from "@/domain/kode";
import { dalamMasaTanggapanSql, selesaiPadaSql } from "@/server/dal/tanggapan";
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

  it("data baru sub-rencana 05 (diuji dua kali di transaksi yang dibatalkan; data lokal tidak berubah)", async () => {
    class Batal extends Error {}
    const kode = [8, 9, 10, 13, 14].map(formatKodeAduan);
    const sebelum = await hitungSeed();
    await expect(
      testDb.transaction(async (tx) => {
        const ids = sql.join(kode.map((k) => sql`${k}`), sql`, `);
        const dari = sql`select id from aduan where kode in (${ids})`;
        // Hapus ulang dari nol; kedua kali dimulai dari baris berbentuk baru (tanggapan n=10 menunjuk laporan n=13).
        const kosongkan = async () => {
          await tx.execute(sql`delete from tanggapan where aduan_id in (${dari}) or laporan_id in (select id from laporan where aduan_id in (${dari}))`);
          await tx.execute(sql`delete from sengketa where aduan_id in (${dari})`);
          await tx.execute(sql`delete from bukti where aduan_id in (${dari})`);
          await tx.execute(sql`delete from laporan where aduan_id in (${dari})`);
          await tx.execute(sql`alter table riwayat_status disable trigger riwayat_status_append_only`);
          await tx.execute(sql`delete from riwayat_status where aduan_id in (${dari})`);
          await tx.execute(sql`alter table riwayat_status enable trigger riwayat_status_append_only`);
          await tx.execute(sql`delete from aduan where kode = ${formatKodeAduan(13)}`);
          await tx.execute(sql`delete from aduan where kode in (${ids})`);
        };
        for (let putaran = 0; putaran < 2; putaran++) {
          await kosongkan();
          await seed(tx as unknown as Parameters<typeof seed>[0], adminAuthClient());
          if (putaran === 0) await seed(tx as unknown as Parameters<typeof seed>[0], adminAuthClient()); // idempoten

          const baris = await tx.select().from(aduan).where(inArray(aduan.kode, kode));
          const per = (n: number) => baris.find((b) => b.kode === formatKodeAduan(n))!;
          expect(per(8).status).toBe("dikerjakan");
          expect(per(13)).toMatchObject({ status: "didisposisikan", aduanAsalId: per(10).id, kategoriId: per(10).kategoriId, alamat: per(10).alamat });
          expect(per(13).lokasi).toEqual(per(10).lokasi);
          const t = await tx.select().from(tanggapan).where(eq(tanggapan.aduanId, per(10).id));
          expect(t).toHaveLength(1);
          expect(t[0].nilai).toBe("belum_beres");

          // Sengketa n=9: tepat satu, terbuka.
          const s9 = await tx.select().from(sengketa).where(eq(sengketa.aduanId, per(9).id));
          expect(s9).toHaveLength(1);
          // Bukti contoh: tepat satu per aduan yang melewati tahap bukti (juga setelah seed diulang), sengketa n=9 tertaut.
          const buktiDari = (n: number) => tx.select().from(bukti).where(eq(bukti.aduanId, per(n).id));
          const b9 = await buktiDari(9);
          expect(b9).toHaveLength(1);
          expect(b9[0]).toMatchObject({ keputusan: "perlu_tinjau", fotoPath: "contoh/ADH-000009.jpg", petugasId: per(9).petugasId });
          expect(s9[0]).toMatchObject({ jenis: "bukti_ragu", status: "terbuka", buktiId: b9[0].id });
          for (const n of [10, 14]) expect(await buktiDari(n)).toMatchObject([{ keputusan: "lolos" }]);
          for (const n of [8, 13]) expect(await buktiDari(n)).toHaveLength(0);
          const [{ jarak }] = await tx.execute<{ jarak: number }>(sql`
            select ST_Distance(b.lokasi::geography, a.lokasi::geography)::float8 as jarak
            from bukti b join aduan a on a.id = b.aduan_id where a.kode = ${formatKodeAduan(9)}`);
          expect(Math.abs(jarak - b9[0].jarakM!)).toBeLessThan(1);

          // Masa tanggapan: "belum beres" n=10 jatuh di dalam 14 hari sejak selesai; n=14 masih bisa dinilai.
          const [w] = await tx.execute<{ dalam: boolean }>(sql`
            select (t.dibuat_pada <= ${selesaiPadaSql(sql`a.id`)} + interval '14 days') as dalam
            from tanggapan t join aduan a on a.id = t.aduan_id where a.kode = ${formatKodeAduan(10)}`);
          expect(w.dalam).toBe(true);
          const [b14] = await tx.execute<{ dalam: boolean; selesai: boolean }>(sql`
            select ${dalamMasaTanggapanSql(selesaiPadaSql(sql`a.id`), 14)} as dalam, a.status = 'selesai' as selesai
            from aduan a where a.kode = ${formatKodeAduan(14)}`);
          expect(b14).toEqual({ dalam: true, selesai: true });
          const [l14] = await tx.execute<{ n: number }>(sql`select count(*)::int n from laporan l join aduan a on a.id = l.aduan_id where a.kode = ${formatKodeAduan(14)}`);
          expect(l14.n).toBe(1);
        }
        throw new Batal();
      }),
    ).rejects.toBeInstanceOf(Batal);
    expect(await hitungSeed()).toBe(sebelum);
  }, 90000);
});
