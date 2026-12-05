import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, bukti, kabupatenKota, kategori, opd, profil, riwayatStatus, tanggapan } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { getKinerjaAdmin } from "@/server/dal/kinerja-opd";
import { getKinerjaOpd, getKinerjaSemuaOpd, getTransparansiPublikTanpaCache, PeriodeTidakSahError, type PeriodeBulan } from "@/server/dal/kinerja";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

/* Halaman Kinerja admin harus memakai SATU rumus: angkanya sama dengan getKinerjaSemuaOpd dan papan publik. */
const NOW = new Date("2032-03-15T12:00:00+07:00");
const wib = (s: string) => new Date(`2032-${s}+07:00`);
const auth = adminAuthClient();
const KOTA = "Kota Uji Kinerja Admin";
const KODE = Array.from({ length: 30 }, (_, i) => `ADH-KOA-${String(i + 1).padStart(3, "0")}`);
let nKode = 0;
const OPD = {} as Record<"P" | "Q" | "E", string>;
let katId: string;
let adminId: string;
const admin: SesiPengguna = { id: "00000000-0000-4000-8000-000000000001", role: "admin", opdId: null, nama: "Uji" };

async function buat(opdId: string | null, status: StatusAduan, o: Partial<typeof aduan.$inferInsert> = {}) {
  const [a] = await testDb
    .insert(aduan)
    .values({ kode: KODE[nKode++], kategoriId: katId, status, opdId, keparahan: 3, lokasi: { x: 120.9, y: -3.9 }, dibuatPada: wib("01-01T00:00:00"), ...o })
    .returning();
  return a;
}
const rw = (aduanId: string, dari: StatusAduan | null, ke: StatusAduan, pada: Date) =>
  testDb.insert(riwayatStatus).values({ aduanId, dari, ke, dibuatPada: pada });

async function tuntas(opdId: string, o: { disposisi: Date; terima: Date; selesai: Date; lolos: "lolos" | "gagal" }) {
  const a = await buat(opdId, "selesai");
  await rw(a.id, "menunggu_verifikasi", "didisposisikan", o.disposisi);
  await rw(a.id, "didisposisikan", "dikerjakan", o.terima);
  await testDb.insert(bukti).values({
    aduanId: a.id, petugasId: adminId, fotoPath: "uji/koa.jpg", lokasi: { x: 120.9, y: -3.9 }, keputusan: o.lolos,
    diambilPada: new Date(o.selesai.getTime() - 3600e3),
  });
  await rw(a.id, "menunggu_cek_bukti", "selesai", o.selesai);
  return a;
}

async function hapusSisa() {
  await hapusAduanUji(KODE);
  const kotas = await testDb.select({ id: kabupatenKota.id }).from(kabupatenKota).where(eq(kabupatenKota.nama, KOTA));
  if (kotas.length) {
    const ids = kotas.map((k) => k.id);
    await testDb.delete(opd).where(inArray(opd.kabupatenKotaId, ids));
    await testDb.delete(kabupatenKota).where(inArray(kabupatenKota.id, ids));
  }
}

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusSisa();
  const [k] = await testDb.select().from(kategori).limit(1);
  katId = k.id;
  const [ad] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "admin")).limit(1);
  adminId = ad.id;
  const [kota] = await testDb.insert(kabupatenKota).values({ nama: KOTA }).returning();
  for (const n of ["P", "Q", "E"] as const) {
    const [o] = await testDb.insert(opd).values({ kabupatenKotaId: kota.id, nama: `Uji KOA ${n}`, singkatan: `KO${n}` }).returning();
    OPD[n] = o.id;
  }
  // P: 3 selesai (2 lolos, 1 gagal), respons 2 jam; Q: 3 selesai (3 lolos), respons 1 jam. E: kosong.
  const hasil: Array<[string, "lolos" | "gagal", number]> = [
    [OPD.P, "lolos", 2], [OPD.P, "lolos", 2], [OPD.P, "gagal", 2],
    [OPD.Q, "lolos", 1], [OPD.Q, "lolos", 1], [OPD.Q, "lolos", 1],
  ];
  const dibuat = [];
  for (const [o, lolos, jam] of hasil) {
    const d = wib("03-03T08:00:00");
    dibuat.push(await tuntas(o, { disposisi: d, terima: new Date(d.getTime() + jam * 3600e3), selesai: wib("03-04T08:00:00"), lolos }));
  }
  await testDb.insert(tanggapan).values({ aduanId: dibuat[0].id, wargaId: adminId, nilai: "beres", bintang: 4, dibuatPada: wib("03-10T00:00:00") });
  await buat(null, "menunggu_verifikasi", { aduanAsalId: dibuat[1].id, jenisUlang: "belum_beres", dibuatPada: wib("03-12T00:00:00"), alamat: "Jl. Ulang" });
  await buat(OPD.P, "dikerjakan", { targetSelesai: "2032-03-10" }); // lewat batas
}, 120000);

afterAll(async () => {
  await hapusSisa();
  await closeTestDb();
});

describe("getKinerjaAdmin: satu rumus", () => {
  it("hanya admin dan periode sah", async () => {
    await expect(getKinerjaAdmin({ ...admin, role: "operator", opdId: OPD.P }, 1)).rejects.toBeInstanceOf(AksesDitolakError);
    await expect(getKinerjaAdmin(admin, 5 as PeriodeBulan)).rejects.toBeInstanceOf(PeriodeTidakSahError);
  });

  for (const periode of [1, 3, 6, 12] as const) {
    it(`periode ${periode}: sama dengan getKinerjaSemuaOpd dan papan publik untuk tiap OPD`, async () => {
      const [k, mentah, publik] = await Promise.all([
        getKinerjaAdmin(admin, periode, { sekarang: NOW }),
        getKinerjaSemuaOpd(admin, periode, { sekarang: NOW }),
        getTransparansiPublikTanpaCache(periode, NOW),
      ]);
      expect(k.periode).toBe(periode);
      // Urutan dan peringkat identik.
      expect(k.baris.map((b) => b.opdId)).toEqual(mentah.baris.map((b) => b.opd.id));
      for (const [i, b] of k.baris.entries()) {
        const m = mentah.baris[i];
        expect(b).toMatchObject({
          opdId: m.opd.id, nama: m.opd.nama, singkatan: m.opd.singkatan, peringkat: m.peringkat, cukupData: m.cukupData,
          ditangani: m.ditangani, selesai: m.selesai, rataRespons: m.responsHari, persenLolos: m.lolosPertama,
          kepuasan: m.kepuasan, laporanUlang: m.laporanUlang, lewatBatas: m.lewatBatas,
        });
        const p = publik.find((x) => x.opd.singkatan === m.opd.singkatan);
        if (p) {
          expect(b.peringkat).toBe(p.peringkat);
          expect([b.persenLolos, b.rataRespons, b.laporanUlang, b.lewatBatas]).toEqual([p.lolosPertama, p.responsHari, p.laporanUlang, p.lewatBatas]);
        }
      }
      expect(k.kpi).toEqual({
        rataRespons: mentah.total.responsHari, persenLolos: mentah.total.lolosPertama,
        laporanUlang: mentah.total.laporanUlang, lewatBatas: mentah.total.lewatBatas,
      });
      expect(k.tren.bulan).toEqual(mentah.trenRespons.bulan);
      expect(k.tren.perOpd.map((t) => [t.opdId, t.titik])).toEqual(mentah.trenRespons.perOpd.map((t) => [t.opd.id, t.titik]));
      expect(k.laporanUlang.map((u) => u.kode)).toEqual(mentah.laporanUlang.map((u) => u.kode));
    });
  }

  it("angka tangan periode 1: P 67% / Q 100% dan peringkat Q di atas P", async () => {
    const k = await getKinerjaAdmin(admin, 1, { sekarang: NOW });
    const p = k.baris.find((b) => b.opdId === OPD.P)!;
    const q = k.baris.find((b) => b.opdId === OPD.Q)!;
    expect(p).toMatchObject({ ditangani: 3, selesai: 3, persenLolos: 67, rataRespons: 0.1, kepuasan: 4, lewatBatas: 1 });
    expect(q).toMatchObject({ ditangani: 3, persenLolos: 100, rataRespons: 0, laporanUlang: 0, lewatBatas: 0 });
    expect(q.peringkat!).toBeLessThan(p.peringkat!);
    expect(p.laporanUlang).toBe(1); // anak dari aduan asal milik P
    expect(k.laporanUlang[0]).toMatchObject({ kode: KODE[6], jenis: "belum_beres", alamat: "Jl. Ulang" });
    expect(k.laporanUlang[0].aduanId).toEqual(expect.any(String));
  });

  it("getKinerjaOpd (sisi OPD) tidak membocorkan aduanId laporan ulang", async () => {
    const sesiOp: SesiPengguna = { id: adminId, role: "operator", opdId: OPD.P, nama: "Uji" };
    const k = await getKinerjaOpd(sesiOp, { periode: 1 }, { sekarang: NOW });
    expect(k!.laporanUlang[0]).toMatchObject({ kode: KODE[6], jenis: "belum_beres" });
    expect(Object.keys(k!.laporanUlang[0])).not.toContain("aduanId");
    expect(Object.keys(k!.laporanUlang[0])).not.toContain("opd");
  });

  it("OPD kosong tetap muncul dengan null, bukan 0, tanpa peringkat", async () => {
    const k = await getKinerjaAdmin(admin, 1, { sekarang: NOW });
    expect(k.baris.find((b) => b.opdId === OPD.E)).toMatchObject({
      ditangani: 0, selesai: 0, rataRespons: null, persenLolos: null, kepuasan: null, laporanUlang: 0, lewatBatas: 0, peringkat: null, cukupData: false,
    });
    const tren = k.tren.perOpd.find((t) => t.opdId === OPD.E)!;
    expect(tren.titik.every((x) => x === null)).toBe(true);
  });
});
