import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, kabupatenKota, kategori, kecamatan, opd } from "@/db/schema";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { bacaAduanCsv } from "@/server/dal/unduh-aduan";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const KOTA = "Kota Uji Unduh Aduan";
const KODE = Array.from({ length: 12 }, (_, i) => `ADH-UDA-${String(i + 1).padStart(3, "0")}`);
const admin: SesiPengguna = { id: "00000000-0000-4000-8000-000000000001", role: "admin", opdId: null, nama: "Uji" };
const wib = (s: string) => new Date(`2031-${s}+07:00`);
let opdA: string;
let kats: { id: string; nama: string }[];
let kecId: string;
let kecNama: string;

async function hapusSisa() {
  await hapusAduanUji(KODE);
  const kotas = await testDb.select({ id: kabupatenKota.id }).from(kabupatenKota).where(eq(kabupatenKota.nama, KOTA));
  if (kotas.length) {
    const ids = kotas.map((k) => k.id);
    await testDb.delete(opd).where(inArray(opd.kabupatenKotaId, ids));
    await testDb.delete(kabupatenKota).where(inArray(kabupatenKota.id, ids));
  }
}

let n = 0;
const buat = async (o: Partial<typeof aduan.$inferInsert>) =>
  (await testDb.insert(aduan).values({ kode: KODE[n++], kategoriId: kats[0].id, status: "menunggu_verifikasi", keparahan: 3, lokasi: { x: 110.4, y: -7 }, ...o }).returning())[0];
const kodeHasil = async (f: Parameters<typeof bacaAduanCsv>[1]) =>
  (await bacaAduanCsv(admin, f)).baris.map((b) => b[0]).filter((k) => KODE.includes(String(k)));

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusSisa();
  kats = await testDb.select({ id: kategori.id, nama: kategori.nama }).from(kategori).limit(2);
  const [kc] = await testDb.select({ id: kecamatan.id, nama: kecamatan.nama }).from(kecamatan).limit(1);
  kecId = kc.id;
  kecNama = kc.nama;
  const [kota] = await testDb.insert(kabupatenKota).values({ nama: KOTA }).returning();
  [{ id: opdA }] = await testDb.insert(opd).values({ kabupatenKotaId: kota.id, nama: "Uji Unduh A", singkatan: "UUA" }).returning();
  // 0: kritis, dikerjakan, OPD A, kategori 0, kecamatan, alamat khusus
  await buat({ status: "dikerjakan", opdId: opdA, skorPrioritas: 90, kecamatanId: kecId, alamat: "Jl. Mawar 100% =cmd", dibuatPada: wib("03-10T10:00:00") });
  // 1: sedang, menunggu, tanpa OPD, kategori 1
  await buat({ skorPrioritas: 45, kategoriId: kats[1].id, dibuatPada: wib("03-12T23:30:00") });
  // 2: rendah, ditolak
  await buat({ status: "ditolak", skorPrioritas: 10, dibuatPada: wib("03-15T00:00:00") });
  // 3: tinggi, OPD A
  await buat({ status: "didisposisikan", opdId: opdA, skorPrioritas: 60, dibuatPada: wib("03-11T10:00:00") });
});

afterAll(async () => {
  await hapusSisa();
  await closeTestDb();
});

describe("bacaAduanCsv", () => {
  it("hanya admin", async () => {
    for (const role of ["warga", "operator", "petugas"] as const)
      await expect(bacaAduanCsv({ ...admin, role }, {})).rejects.toBeInstanceOf(AksesDitolakError);
  });
  it("urut skor menurun lalu tertua; kolom sesuai halaman, tanpa identitas pelapor", async () => {
    const r = await bacaAduanCsv(admin, {});
    const k = r.baris.filter((b) => KODE.includes(String(b[0])));
    expect(k.map((b) => b[0])).toEqual([KODE[0], KODE[3], KODE[1], KODE[2]]);
    expect(k[0]).toEqual([KODE[0], kats[0].nama, "Jl. Mawar 100% =cmd", kecNama, "UUA", "Dalam Pengerjaan", 90, "Kritis", expect.any(Number), "2031-03-10 10:00"]);
    expect(r.baris[0]).toHaveLength(10);
    expect(r.total).toBeGreaterThanOrEqual(4);
  });
  it("filter status, opd (id dan belum), kategori, kecamatan, prioritas", async () => {
    expect(await kodeHasil({ status: "ditolak" })).toEqual([KODE[2]]);
    expect(await kodeHasil({ opd: opdA })).toEqual([KODE[0], KODE[3]]);
    expect(await kodeHasil({ opd: "belum" })).toEqual([KODE[1], KODE[2]]);
    expect(await kodeHasil({ kategori: kats[1].nama })).toContain(KODE[1]);
    expect(await kodeHasil({ kategori: kats[1].nama })).not.toContain(KODE[0]);
    expect(await kodeHasil({ kecamatan: kecNama })).toContain(KODE[0]);
    expect(await kodeHasil({ prioritas: "kritis" })).toEqual([KODE[0]]);
    expect(await kodeHasil({ prioritas: "tinggi" })).toEqual([KODE[3]]);
    expect(await kodeHasil({ prioritas: "sedang" })).toEqual([KODE[1]]);
    expect(await kodeHasil({ prioritas: "rendah" })).toEqual([KODE[2]]);
  });
  it("hari = jendela bergulir N x 24 jam dari sekarang (seperti pilih-periode)", async () => {
    const a = await buat({ skorPrioritas: 5, dibuatPada: new Date(Date.now() - 6.9 * 86_400_000) });
    const b = await buat({ skorPrioritas: 4, dibuatPada: new Date(Date.now() - 7.1 * 86_400_000) });
    // Fixture lain bertanggal 2031 (masa depan) ikut masuk seperti pada halaman; periksa hanya dua aduan ini.
    const ini = async (hari: 1 | 7 | 30) => (await kodeHasil({ hari })).filter((k) => k === a.kode || k === b.kode);
    expect(await ini(7)).toEqual([a.kode]);
    expect(await ini(30)).toEqual([a.kode, b.kode]);
    expect(await ini(1)).toEqual([]);
  });
  it("dari/sampai inklusif menurut tanggal Jakarta; cari kode, alamat, dan karakter khusus", async () => {
    expect(await kodeHasil({ dari: "2031-03-12", sampai: "2031-03-12" })).toEqual([KODE[1]]);
    expect(await kodeHasil({ dari: "2031-03-11", sampai: "2031-03-12" })).toEqual([KODE[3], KODE[1]]);
    expect(await kodeHasil({ cari: KODE[3].toLowerCase() })).toEqual([KODE[3]]);
    expect(await kodeHasil({ cari: "100%" })).toEqual([KODE[0]]);
    expect(await kodeHasil({ cari: "l_ M" })).toEqual([]);
    expect(await kodeHasil({ cari: kats[1].nama })).toContain(KODE[1]);
  });
});
