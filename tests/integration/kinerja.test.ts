import { eq, inArray, sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { aduan, bukti, kabupatenKota, kategori, opd, profil, riwayatStatus, tanggapan } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import {
  adalahPeriodeBulan,
  getKinerjaOpd,
  getKinerjaSemuaOpd,
  getTransparansiPublik,
  getTransparansiPublikTanpaCache,
  kinerjaOpdBulanIni,
  type KinerjaMentah,
  PeriodeTidakSahError,
  rentangPeriode,
  susunKinerja,
} from "@/server/dal/kinerja";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

/*
 * Isolasi: waktu "sekarang" dipatok 15 Maret 2031 12:00 WIB, jauh dari data seed (2026), dan semua aduan
 * memakai OPD sementara di kota sementara. Jadi angka periode dapat dihitung tangan.
 */
const NOW = new Date("2031-03-15T12:00:00+07:00");
const wib = (s: string) => new Date(`2031-${s}+07:00`);
const auth = adminAuthClient();
const EMAIL = (s: string) => `kinerja-uji-${s}@aduhai.test`;
const KOTA = "Kota Uji Kinerja";
const KODE = Array.from({ length: 120 }, (_, i) => `ADH-KNJ-${String(i + 1).padStart(3, "0")}`);
let nKode = 0;

type NamaOpd = "A" | "B" | "C" | "D" | "E" | "G" | "N" | "X" | "Y" | "Z";
const OPD = {} as Record<NamaOpd, string>;
const P = {} as Record<"p1" | "p2" | "p3" | "p4" | "pB", string>;
let wargaId: string;
let wargaLain: string;
let katId: string;
let katNama: string;

const sesi = (role: SesiPengguna["role"], opdId: string | null = null, id = "00000000-0000-4000-8000-000000000001"): SesiPengguna => ({
  id,
  role,
  opdId,
  nama: "Uji",
});

async function buat(opdId: string | null, status: StatusAduan, o: Partial<typeof aduan.$inferInsert> = {}) {
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode: KODE[nKode++],
      kategoriId: katId,
      status,
      opdId,
      keparahan: 3,
      lokasi: { x: 120.9, y: -3.9 },
      dibuatPada: wib("01-01T00:00:00"),
      ...o,
    })
    .returning();
  return a;
}
const rw = (aduanId: string, dari: StatusAduan | null, ke: StatusAduan, pada: Date) =>
  testDb.insert(riwayatStatus).values({ aduanId, dari, ke, dibuatPada: pada });
const bk = (aduanId: string, petugasId: string, keputusan: "lolos" | "perlu_tinjau" | "gagal" | null, pada: Date) =>
  testDb.insert(bukti).values({ aduanId, petugasId, fotoPath: "uji/kinerja.jpg", lokasi: { x: 120.9, y: -3.9 }, keputusan, diambilPada: pada });
const tg = (aduanId: string, warga: string, bintang: number | null, pada: Date) =>
  testDb.insert(tanggapan).values({ aduanId, wargaId: warga, nilai: bintang === null ? "belum_beres" : "beres", bintang, dibuatPada: pada });

/** Aduan selesai dengan satu disposisi, satu penerimaan, satu bukti pertama. */
async function tuntas(opdId: string, o: { disposisi: Date; terima: Date; selesai: Date; petugas?: string; lolos?: "lolos" | "gagal" | "perlu_tinjau" }) {
  const a = await buat(opdId, "selesai");
  await rw(a.id, "menunggu_verifikasi", "didisposisikan", o.disposisi);
  await rw(a.id, "didisposisikan", "dikerjakan", o.terima);
  if (o.petugas) await bk(a.id, o.petugas, o.lolos ?? "lolos", new Date(o.selesai.getTime() - 3600e3));
  await rw(a.id, "menunggu_cek_bukti", "selesai", o.selesai);
  return a;
}

async function hapusSisa() {
  await hapusAduanUji(KODE);
  const { data } = await auth.listUsers({ perPage: 1000 });
  for (const u of data.users.filter((x) => x.email?.startsWith("kinerja-uji-"))) await auth.deleteUser(u.id);
  const kotas = await testDb.select({ id: kabupatenKota.id }).from(kabupatenKota).where(eq(kabupatenKota.nama, KOTA));
  if (kotas.length) {
    const ids = kotas.map((k) => k.id);
    await testDb.delete(opd).where(inArray(opd.kabupatenKotaId, ids));
    await testDb.delete(kabupatenKota).where(inArray(kabupatenKota.id, ids));
  }
}

async function petugas(s: string, opdId: string, aktif = true) {
  const { data, error } = await auth.createUser({ email: EMAIL(s), password: "sementara123", email_confirm: true });
  if (error) throw error;
  await testDb
    .insert(profil)
    .values({ id: data.user.id, nama: `Petugas ${s}`, role: "petugas", opdId, aktif })
    .onConflictDoUpdate({ target: profil.id, set: { nama: `Petugas ${s}`, role: "petugas", opdId, aktif } });
  return data.user.id;
}

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusSisa();
  const [k] = await testDb.select().from(kategori).limit(1);
  katId = k.id;
  katNama = k.nama;
  const [w] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "warga")).limit(1);
  const [w2] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "admin")).limit(1);
  wargaId = w.id;
  wargaLain = w2.id;
  const [kota] = await testDb.insert(kabupatenKota).values({ nama: KOTA }).returning();
  for (const n of ["A", "B", "C", "D", "E", "G", "N", "X", "Y", "Z"] as NamaOpd[]) {
    const [o] = await testDb
      .insert(opd)
      .values({ kabupatenKotaId: kota.id, nama: `Uji Kinerja ${n}`, singkatan: `UK${n}`, aktif: n !== "X" && n !== "Y" })
      .returning();
    OPD[n] = o.id;
  }
  P.p1 = await petugas("p1", OPD.A);
  P.p2 = await petugas("p2", OPD.A);
  P.p3 = await petugas("p3", OPD.A); // aktif, tanpa data
  P.p4 = await petugas("p4", OPD.A, false); // nonaktif, tanpa data: tidak tampil
  P.pB = await petugas("pb", OPD.B);

  // ---- OPD A (angka di bawah dihitung tangan dalam test) ----
  const a1 = await tuntas(OPD.A, { disposisi: wib("03-02T08:00:00"), terima: wib("03-02T20:00:00"), selesai: wib("03-03T10:00:00") });
  await testDb.update(aduan).set({ mulaiDikerjakanPada: wib("03-02T22:00:00"), alamat: "Jl. Uji 1" }).where(eq(aduan.id, a1.id));
  await bk(a1.id, P.p1, "lolos", wib("03-03T08:00:00"));
  const a2 = await tuntas(OPD.A, { disposisi: wib("03-03T00:00:00"), terima: wib("03-04T12:00:00"), selesai: wib("03-06T12:00:00") });
  await bk(a2.id, P.p2, "gagal", wib("03-05T08:00:00"));
  await bk(a2.id, P.p2, "lolos", wib("03-05T12:00:00")); // lolos lebih awal: pemilik tetap bukti lolos TERAKHIR (p1)
  await bk(a2.id, P.p1, "lolos", wib("03-06T08:00:00"));
  const a3 = await tuntas(OPD.A, { disposisi: wib("03-04T00:00:00"), terima: wib("03-04T12:00:00"), selesai: wib("03-08T12:00:00") });
  await testDb.update(aduan).set({ mulaiDikerjakanPada: wib("03-07T12:00:00") }).where(eq(aduan.id, a3.id));
  await bk(a3.id, P.p2, "gagal", wib("03-07T13:00:00"));
  await bk(a3.id, P.p2, "lolos", wib("03-08T08:00:00"));
  await bk(a3.id, P.p1, "gagal", wib("03-08T09:00:00")); // bukan lolos: tidak mengubah pemilik (p2)
  // Bukti pertama p1 bulan Februari: hanya masuk tren, bukan periode Maret.
  // Bukti pertama p1 masih perlu_tinjau (menunggu admin): bukan penyebut di mana pun.
  const aT = await buat(OPD.A, "perlu_tinjau_bukti");
  await bk(aT.id, P.p1, "perlu_tinjau", wib("03-09T00:00:00"));
  const a0 = await buat(OPD.A, "dikerjakan");
  await bk(a0.id, P.p1, "gagal", wib("02-15T00:00:00"));
  // a4: bukti pertama belum diputuskan -> bukan penyebut; respons 24 jam.
  const a4 = await buat(OPD.A, "menunggu_cek_bukti", { targetSelesai: "2031-03-10" });
  await rw(a4.id, "menunggu_verifikasi", "didisposisikan", wib("03-05T00:00:00"));
  await rw(a4.id, "didisposisikan", "dikerjakan", wib("03-06T00:00:00"));
  await bk(a4.id, P.p1, null, wib("03-07T00:00:00"));
  // a5: ditolak dengan segala peristiwa -> tidak dihitung di metrik mana pun.
  const a5 = await tuntas(OPD.A, { disposisi: wib("03-05T00:00:00"), terima: wib("03-09T00:00:00"), selesai: wib("03-10T00:00:00"), petugas: P.p1 });
  await tg(a5.id, wargaId, 1, wib("03-11T00:00:00"));
  await testDb.update(aduan).set({ status: "ditolak", targetSelesai: "2031-03-01" }).where(eq(aduan.id, a5.id));
  // Lewat batas: hanya target < 15 Maret, bukan beku (a4), bukan ditolak (a5), bukan hari ini.
  await buat(OPD.A, "dikerjakan", { targetSelesai: "2031-03-14" });
  await buat(OPD.A, "dikerjakan", { targetSelesai: "2031-03-15" });
  await tg(a1.id, wargaId, 5, wib("03-10T00:00:00"));
  await tg(a1.id, wargaLain, 1, wib("02-28T23:59:59.999")); // bulan lalu
  await tg(a2.id, wargaId, 4, wib("03-11T00:00:00"));
  await tg(a3.id, wargaId, null, wib("03-12T00:00:00"));
  // Laporan ulang: OPD aduan ASAL yang dihitung, walau anak milik OPD B atau belum punya OPD.
  await buat(null, "menunggu_verifikasi", { aduanAsalId: a1.id, jenisUlang: "belum_beres", dibuatPada: wib("03-10T09:00:00"), alamat: "Jl. Anak" });
  await buat(OPD.B, "dikerjakan", { aduanAsalId: a2.id, jenisUlang: "otomatis", dibuatPada: wib("03-14T12:00:00") });
  await buat(null, "ditolak", { aduanAsalId: a2.id, jenisUlang: "otomatis", dibuatPada: wib("03-14T13:00:00") });
  await buat(null, "menunggu_verifikasi", { aduanAsalId: a5.id, jenisUlang: "otomatis", dibuatPada: wib("03-14T13:00:00") }); // asal ditolak
  await buat(null, "menunggu_verifikasi", { aduanAsalId: a1.id, jenisUlang: "otomatis", dibuatPada: wib("02-28T23:59:59.999") }); // bulan lalu, sebelum a1 selesai

  // ---- B, C, D: 2 dari 4 / 2 dari 4 / 2 dari 4 lolos. Respons B 2 jam, C dan D 1 jam -> C (nama), D, B. ----
  for (const [n, jam] of [["B", 2], ["C", 1], ["D", 1]] as [NamaOpd, number][]) {
    for (let i = 0; i < 4; i++) {
      await tuntas(OPD[n], {
        disposisi: wib("03-03T08:00:00"),
        terima: new Date(wib("03-03T08:00:00").getTime() + jam * 3600e3),
        selesai: wib("03-04T08:00:00"),
        petugas: P.pB,
        lolos: i < 2 ? "lolos" : "gagal",
      });
    }
  }
  // Z: 2 selesai, semua lolos -> belum cukup data. N: 3 selesai tanpa bukti -> lolos null, tanpa peringkat.
  for (let i = 0; i < 2; i++)
    await tuntas(OPD.Z, { disposisi: wib("03-03T08:00:00"), terima: wib("03-03T09:00:00"), selesai: wib("03-04T08:00:00"), petugas: P.pB });
  for (let i = 0; i < 3; i++)
    await tuntas(OPD.N, { disposisi: wib("03-03T08:00:00"), terima: wib("03-03T09:00:00"), selesai: wib("03-04T08:00:00") });
  // X nonaktif dengan 3 selesai 100% lolos.
  for (let i = 0; i < 3; i++)
    await tuntas(OPD.X, { disposisi: wib("03-03T08:00:00"), terima: wib("03-03T08:30:00"), selesai: wib("03-04T08:00:00"), petugas: P.pB });

  // ---- G: batas bulan tengah malam Jakarta. ----
  // g1: semua peristiwa tepat 1 Maret 00:00 WIB (= 28 Feb 17:00 UTC) -> Maret. Disposisi Feb digantikan disposisi Maret.
  const g1 = await buat(OPD.G, "selesai");
  await rw(g1.id, "menunggu_verifikasi", "didisposisikan", wib("02-10T00:00:00"));
  await rw(g1.id, "didisposisikan", "menunggu_verifikasi", wib("02-11T00:00:00"));
  await rw(g1.id, "menunggu_verifikasi", "didisposisikan", wib("03-01T00:00:00"));
  await rw(g1.id, "didisposisikan", "dikerjakan", wib("03-01T00:00:00"));
  await bk(g1.id, P.pB, "lolos", wib("03-01T00:00:00"));
  await rw(g1.id, "menunggu_cek_bukti", "selesai", wib("03-01T00:00:00"));
  await tg(g1.id, wargaId, 3, wib("03-01T00:00:00"));
  await buat(null, "menunggu_verifikasi", { aduanAsalId: g1.id, jenisUlang: "otomatis", dibuatPada: wib("03-01T00:00:00") });
  // g2: 1 milidetik sebelumnya -> Februari.
  const g2 = await buat(OPD.G, "selesai");
  const akhirFeb = wib("02-28T23:59:59.999");
  await rw(g2.id, "menunggu_verifikasi", "didisposisikan", akhirFeb);
  await rw(g2.id, "didisposisikan", "dikerjakan", akhirFeb);
  await bk(g2.id, P.pB, "gagal", akhirFeb);
  await rw(g2.id, "menunggu_cek_bukti", "selesai", akhirFeb);
  await tg(g2.id, wargaId, 1, akhirFeb);
  // g3: 1 Januari 00:00 WIB -> termasuk periode 3 (Jan-Mar); g4: 1 ms sebelumnya -> tidak.
  for (const t of ["2030-12-31T17:00:00.000Z", "2030-12-31T16:59:59.999Z"]) {
    const g = await buat(OPD.G, "selesai");
    await rw(g.id, "menunggu_verifikasi", "didisposisikan", new Date(t));
    await rw(g.id, "menunggu_cek_bukti", "selesai", new Date(t));
  }
  // g6: semua peristiwa tepat 1 April 00:00 WIB -> bukan Maret (batas atas eksklusif).
  const apr = wib("04-01T00:00:00");
  const g6 = await buat(OPD.G, "selesai");
  await rw(g6.id, "menunggu_verifikasi", "didisposisikan", apr);
  await rw(g6.id, "didisposisikan", "dikerjakan", apr);
  await bk(g6.id, P.pB, "gagal", apr);
  await rw(g6.id, "menunggu_cek_bukti", "selesai", apr);
  await tg(g6.id, wargaId, 1, apr);
  await buat(null, "menunggu_verifikasi", { aduanAsalId: g1.id, jenisUlang: "otomatis", dibuatPada: apr });
  // g5: disposisi terakhir bulan depan (1 April 00:00 WIB) -> bukan Maret walau pernah didisposisikan Maret.
  const g5 = await buat(OPD.G, "didisposisikan");
  await rw(g5.id, "menunggu_verifikasi", "didisposisikan", wib("03-05T00:00:00"));
  await rw(g5.id, "menunggu_verifikasi", "didisposisikan", wib("04-01T00:00:00"));
}, 120000);

afterAll(async () => {
  await hapusSisa();
  await closeTestDb();
});

const M = (o: Partial<KinerjaMentah> & { nama: string }): KinerjaMentah => ({
  id: o.nama, singkatan: o.nama, aktif: true, ditangani: 0, selesai: 5, jumlahRespons: 0, msRespons: 0, lolos: 0,
  diputuskan: 0, jumlahTanggapan: 0, jumlahPenilaian: 0, totalBintang: 0, ulangBelumBeres: 0, ulangOtomatis: 0, lewatBatas: 0, ...o,
});
const urut = (m: KinerjaMentah[]) => susunKinerja(m).map((b) => [b.opd.nama, b.peringkat]);

describe("susunKinerja (murni)", () => {
  it("rasio lolos TANPA pembulatan: 5/13 (38,46) di atas 3/8 (37,5) walau sama-sama 38", () => {
    const h = susunKinerja([M({ nama: "a", lolos: 3, diputuskan: 8 }), M({ nama: "b", lolos: 5, diputuskan: 13 })]);
    expect(h.map((b) => [b.opd.nama, b.peringkat, b.lolosPertama])).toEqual([["b", 1, 38], ["a", 2, 38]]);
  });
  it("seri rasio (1/2 = 2/4): respons rata-rata tak dibulatkan tercepat, null terakhir, lalu nama; tanpa peringkat kembar", () => {
    expect(
      urut([
        M({ nama: "d", lolos: 1, diputuskan: 2 }),
        M({ nama: "c", lolos: 2, diputuskan: 4, jumlahRespons: 2, msRespons: 2002 }), // 1001 ms
        M({ nama: "b", lolos: 1, diputuskan: 2, jumlahRespons: 1, msRespons: 1000 }), // 1000 ms
        M({ nama: "a", lolos: 1, diputuskan: 2, jumlahRespons: 3, msRespons: 3000 }), // 1000 ms
      ]),
    ).toEqual([["a", 1], ["b", 2], ["c", 3], ["d", 4]]);
  });
  it("tanpa peringkat (< 3 selesai, lolos null, nonaktif) di bawah, urut nama; 0% tetap berperingkat", () => {
    expect(
      urut([
        M({ nama: "z", selesai: 2, lolos: 9, diputuskan: 9 }),
        M({ nama: "y" }),
        M({ nama: "n", aktif: false, lolos: 9, diputuskan: 9 }),
        M({ nama: "nol", selesai: 3, lolos: 0, diputuskan: 3 }),
      ]),
    ).toEqual([["nol", 1], ["n", null], ["y", null], ["z", null]]);
  });
  it("kosong", () => expect(susunKinerja([])).toEqual([]));
});

describe("periode", () => {
  it("rentang Jakarta setengah terbuka; lintas tahun", () => {
    expect(rentangPeriode(1, NOW)).toEqual({ dari: "2031-03-01T00:00:00+07:00", sampai: "2031-04-01T00:00:00+07:00" });
    expect(rentangPeriode(12, NOW).dari).toBe("2030-04-01T00:00:00+07:00");
    // 31 Mar 17:00 UTC = 1 April 00:00 WIB; Desember -> Januari.
    expect(rentangPeriode(1, new Date("2031-03-31T17:00:00Z")).dari).toBe("2031-04-01T00:00:00+07:00");
    expect(rentangPeriode(1, new Date("2031-12-31T16:59:59Z"))).toEqual({ dari: "2031-12-01T00:00:00+07:00", sampai: "2032-01-01T00:00:00+07:00" });
  });
  it("hanya 1|3|6|12; selain itu ditolak sebelum cache dan database", async () => {
    expect([1, 3, 6, 12].every(adalahPeriodeBulan)).toBe(true);
    for (const x of [0, 2, 7, 1.5, Number.NaN, "3", null, undefined]) {
      expect(adalahPeriodeBulan(x)).toBe(false);
      await expect(getTransparansiPublik(x as never)).rejects.toBeInstanceOf(PeriodeTidakSahError);
      await expect(getKinerjaSemuaOpd(sesi("admin"), x as never)).rejects.toBeInstanceOf(PeriodeTidakSahError);
      await expect(getKinerjaOpd(sesi("operator", OPD.A), { periode: x as never })).rejects.toBeInstanceOf(PeriodeTidakSahError);
    }
  });
});

describe("papan transparansi", () => {
  it("angka OPD A dihitung tangan", async () => {
    const b = (await getTransparansiPublikTanpaCache(1, NOW)).find((x) => x.opd.singkatan === "UKA")!;
    expect(b).toEqual({
      peringkat: 4, // 33% di bawah C, D, B (50%)
      opd: { nama: "Uji Kinerja A", singkatan: "UKA" },
      ditangani: 4, // a1..a4; a5 ditolak
      responsHari: 0.9, // (12+36+12+24)/4 = 21 jam = 0,875 hari
      lolosPertama: 33, // a1 lolos; a2, a3 gagal; a4 (null) dan aT (perlu_tinjau) belum diputuskan
      kepuasan: 4.5, // (5+4)/2
      jumlahTanggapan: 3,
      jumlahPenilaian: 2,
      laporanUlang: 2,
      laporanUlangBelumBeres: 1,
      laporanUlangOtomatis: 1,
      lewatBatas: 1,
      cukupData: true, // tepat 3 selesai
    });
  });

  it("peringkat, seri, belum cukup data, kosong, nonaktif; tanpa id atau petugas", async () => {
    const semua = await getTransparansiPublikTanpaCache(1, NOW);
    const uji = semua.filter((x) => x.opd.singkatan.startsWith("UK") && x.opd.nama.startsWith("Uji Kinerja"));
    expect(uji.map((x) => [x.opd.singkatan, x.peringkat, x.cukupData])).toEqual([
      ["UKC", 1, true], ["UKD", 2, true], ["UKB", 3, true], ["UKA", 4, true],
      ["UKE", null, false], ["UKG", null, false], ["UKN", null, true], ["UKZ", null, false],
    ]);
    // Z 100% tetapi 2 selesai; N 3 selesai tanpa bukti.
    expect(uji.find((x) => x.opd.singkatan === "UKZ")).toMatchObject({ lolosPertama: 100, ditangani: 2 });
    expect(uji.find((x) => x.opd.singkatan === "UKN")).toMatchObject({ lolosPertama: null, ditangani: 3 });
    expect(uji.find((x) => x.opd.singkatan === "UKE")).toEqual({
      peringkat: null, opd: { nama: "Uji Kinerja E", singkatan: "UKE" }, ditangani: 0, responsHari: null, lolosPertama: null,
      kepuasan: null, jumlahTanggapan: 0, jumlahPenilaian: 0, laporanUlang: 0, laporanUlangBelumBeres: 0,
      laporanUlangOtomatis: 0, lewatBatas: 0, cukupData: false,
    });
    const teks = JSON.stringify(semua);
    expect(teks).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
    expect(teks).not.toContain("Petugas");
  });

  it("batas bulan tepat tengah malam Jakarta dan periode lintas bulan/tahun", async () => {
    const g = async (p: 1 | 3 | 6) => (await getTransparansiPublikTanpaCache(p, NOW)).find((x) => x.opd.singkatan === "UKG")!;
    // Maret: hanya g1 (g5 disposisi terakhir di April).
    expect(await g(1)).toMatchObject({ ditangani: 1, responsHari: 0, lolosPertama: 100, kepuasan: 3, laporanUlang: 1, cukupData: false });
    // Jan-Mar: g1, g2, g3 -> 3 selesai; lolos 1/2; kepuasan (3+1)/2.
    expect(await g(3)).toMatchObject({ ditangani: 3, lolosPertama: 50, kepuasan: 2, laporanUlang: 1, cukupData: true });
    // Okt-Mar: tambah g4.
    expect(await g(6)).toMatchObject({ ditangani: 4 });
  });

  it("tanpa data sama sekali di periode: semua OPD aktif tampil, null bukan 0, tanpa peringkat", async () => {
    const h = await getTransparansiPublikTanpaCache(1, new Date("2035-01-10T00:00:00Z"));
    expect(h.length).toBeGreaterThan(0);
    expect(h.every((b) => b.peringkat === null && b.lolosPertama === null && b.responsHari === null && b.kepuasan === null && !b.cukupData)).toBe(true);
    expect(h.some((b) => b.opd.singkatan === "UKX")).toBe(false);
  });
});

describe("getKinerjaSemuaOpd", () => {
  it("hanya admin", async () => {
    for (const r of ["operator", "petugas", "warga"] as const)
      await expect(getKinerjaSemuaOpd(sesi(r, OPD.A), 1)).rejects.toBeInstanceOf(AksesDitolakError);
  });

  it("baris sama dengan papan publik (+id); OPD nonaktif hanya bila ada data dan tidak menggeser peringkat", async () => {
    const h = await getKinerjaSemuaOpd(sesi("admin"), 1, { sekarang: NOW });
    const publik = await getTransparansiPublikTanpaCache(1, NOW);
    const tanpaX = h.baris.filter((b) => b.opd.aktif).map((b) => {
      const { opd: o, selesai, ...sisa } = b;
      expect(selesai).toBeGreaterThanOrEqual(0);
      return { ...sisa, opd: { nama: o.nama, singkatan: o.singkatan } };
    });
    expect(tanpaX).toEqual(publik);
    expect(h.baris.find((b) => b.opd.id === OPD.X)).toMatchObject({ peringkat: null, lolosPertama: 100, selesai: 3, opd: { aktif: false } });
    expect(h.baris.some((b) => b.opd.id === OPD.Y)).toBe(false);
  });

  it("total gabungan dari jumlah mentah (bukan rata-rata dari rata-rata)", async () => {
    const { total } = await getKinerjaSemuaOpd(sesi("admin"), 1, { sekarang: NOW });
    // ditangani: A4 B4 C4 D4 Z2 N3 X3 G1 = 25. selesai: A3 B4 C4 D4 Z2 N3 X3 G1 = 24.
    // lolos: A1/3 B2/4 C2/4 D2/4 Z2/2 X3/3 G1/1 = 13/21 = 61,9.
    // respons jam: A 84 (4), B 8 (4), C 4 (4), D 4 (4), Z 2 (2), N 3 (3), X 1,5 (3), G 0 (1) = 106,5/25 = 4,26 jam = 0,1775 hari.
    // kepuasan: A 5+4, G 3 = 12/3 = 4. ulang: A2 G1.
    expect(total).toMatchObject({
      ditangani: 25, selesai: 24, lolosPertama: 62, responsHari: 0.2, kepuasan: 4, jumlahTanggapan: 4, jumlahPenilaian: 3,
      laporanUlang: 3, laporanUlangBelumBeres: 1, laporanUlangOtomatis: 2,
    });
  });

  it("tren respons 6 bulan Jakarta, bulan kosong null; daftar laporan ulang", async () => {
    const h = await getKinerjaSemuaOpd(sesi("admin"), 1, { sekarang: NOW });
    expect(h.trenRespons.bulan).toEqual(["2030-10", "2030-11", "2030-12", "2031-01", "2031-02", "2031-03"]);
    expect(h.trenRespons.total).toEqual([null, null, null, null, 0, 0.2]);
    // Satu baris per OPD, urutan sama dengan `baris`; titik sejajar dengan `bulan`.
    expect(h.trenRespons.perOpd.map((t) => t.opd)).toEqual(h.baris.map((b) => ({ id: b.opd.id, singkatan: b.opd.singkatan })));
    const titik = (n: NamaOpd) => h.trenRespons.perOpd.find((t) => t.opd.id === OPD[n])!.titik;
    expect(titik("A")).toEqual([null, null, null, null, null, 0.9]);
    expect(titik("B")).toEqual([null, null, null, null, null, 0.1]); // 2 jam = 0,083 hari
    expect(titik("G")).toEqual([null, null, null, null, 0, 0]); // Feb 23:59:59.999 dan Mar 00:00 terpisah
    expect(titik("E")).toEqual([null, null, null, null, null, null]);
    expect(titik("X")).toEqual([null, null, null, null, null, 0]); // 30 menit = 0,02 hari
    expect(h.laporanUlang.map((u) => [u.opd.singkatan, u.jenis, u.hariSetelahSelesai])).toEqual([
      ["UKA", "otomatis", 8], ["UKA", "belum_beres", 6], ["UKG", "otomatis", 0],
    ]);
  });
});

describe("kinerjaOpdBulanIni", () => {
  it("sama dengan baris OPD pada perhitungan penuh, dan hanya menghitung OPD yang diminta", async () => {
    const { baris } = await getKinerjaSemuaOpd(sesi("admin"), 1, { sekarang: NOW });
    for (const b of baris) {
      expect(await kinerjaOpdBulanIni(b.opd.id, NOW)).toEqual({ selesai: b.selesai, lolosPertama: b.lolosPertama, kepuasan: b.kepuasan, laporanUlang: b.laporanUlang });
    }
    expect(await kinerjaOpdBulanIni("00000000-0000-4000-8000-0000000000ff", NOW)).toEqual({ selesai: 0, lolosPertama: null, kepuasan: null, laporanUlang: 0 });
    const spy = vi.spyOn(db, "execute");
    await kinerjaOpdBulanIni(OPD.A, NOW);
    const q = new PgDialect().sqlToQuery(spy.mock.calls[0][0] as never);
    spy.mockRestore();
    expect(q.params).toContain(OPD.A);
  });
});

describe("getKinerjaOpd", () => {
  it("cakupan: admin wajib opdId; operator/petugas hanya OPD sendiri; warga ditolak", async () => {
    const tolak = (s: SesiPengguna, opdId?: string) =>
      expect(getKinerjaOpd(s, { periode: 1, opdId }, { sekarang: NOW })).rejects.toBeInstanceOf(AksesDitolakError);
    await tolak(sesi("admin"));
    await tolak(sesi("warga"), OPD.A);
    await tolak(sesi("operator", OPD.A), OPD.B);
    await tolak(sesi("petugas", OPD.A), OPD.B);
    await tolak(sesi("operator", null));
    await tolak(sesi("petugas", null), OPD.A);
    expect(await getKinerjaOpd(sesi("admin"), { periode: 1, opdId: "bukan-uuid" })).toBeNull();
    expect(await getKinerjaOpd(sesi("admin"), { periode: 1, opdId: "00000000-0000-4000-8000-00000000dead" })).toBeNull();
    expect((await getKinerjaOpd(sesi("operator", OPD.A), { periode: 1, opdId: OPD.A }, { sekarang: NOW }))!.opd.id).toBe(OPD.A);
  });

  it("operator: ringkasan dan peringkat sama dengan papan publik, tren lolos, laporan ulang", async () => {
    const h = (await getKinerjaOpd(sesi("operator", OPD.A), { periode: 1 }, { sekarang: NOW }))!;
    const publik = (await getTransparansiPublikTanpaCache(1, NOW)).find((x) => x.opd.singkatan === "UKA")!;
    expect(h.peringkat).toBe(publik.peringkat);
    const { peringkat: _p, opd: _o, ...angka } = publik;
    void _p; void _o;
    expect(h.ringkasan).toEqual({ ...angka, selesai: 3 });
    expect(h.trenLolos).toEqual([
      { bulan: "2030-10", lolosPertama: null }, { bulan: "2030-11", lolosPertama: null }, { bulan: "2030-12", lolosPertama: null },
      { bulan: "2031-01", lolosPertama: null }, { bulan: "2031-02", lolosPertama: 0 }, { bulan: "2031-03", lolosPertama: 33 },
    ]);
    // a2 selesai 6 Mar 12:00 -> anak 14 Mar 12:00 = tepat 8 hari; a1 selesai 3 Mar 10:00 -> anak 10 Mar 09:00 = 6 hari 23 jam = 6.
    expect(h.laporanUlang).toEqual([
      { kode: expect.any(String), kategoriNama: katNama, alamat: null, hariSetelahSelesai: 8, jenis: "otomatis" },
      { kode: expect.any(String), kategoriNama: katNama, alamat: "Jl. Anak", hariSetelahSelesai: 6, jenis: "belum_beres" },
    ]);
  });

  it("tren lolos memakai bulan Jakarta: 28 Feb 23:59:59.999 = Februari, 1 Mar 00:00 = Maret", async () => {
    const h = (await getKinerjaOpd(sesi("admin"), { periode: 1, opdId: OPD.G }, { sekarang: NOW }))!;
    expect(h.trenLolos.slice(-2)).toEqual([{ bulan: "2031-02", lolosPertama: 0 }, { bulan: "2031-03", lolosPertama: 100 }]);
    expect(h.ringkasan.selesai).toBe(1);
  });

  it("laporan ulang yang dibuat sebelum asal selesai: hariSetelahSelesai null", async () => {
    const h = (await getKinerjaOpd(sesi("admin"), { periode: 3, opdId: OPD.A }, { sekarang: NOW }))!;
    expect(h.laporanUlang.map((u) => u.hariSetelahSelesai)).toEqual([8, 6, null]);
  });

  it("perPetugas dihitung tangan (admin dan operator)", async () => {
    const harap = [
      // Sampai bukti lolos terakhir: a1 2 Mar 22:00 -> 3 Mar 08:00 = 10 jam (dari mulai); a2 4 Mar 12:00 -> 6 Mar 08:00 = 44 jam
      // (dari diterima). Rata 27 jam = 1,125 hari. Bukti pertama a1 lolos; a4 (null) dan aT (perlu_tinjau) belum diputuskan.
      { petugasId: P.p1, nama: "Petugas p1", selesai: 2, lolosPertama: 100, pengerjaanJam: 27, pengerjaanHari: 1.1, kepuasan: 4.5, laporanUlang: 2 },
      // a3 7 Mar 12:00 -> 8 Mar 08:00 = 20 jam = 0,83 hari; bukti pertama a2 dan a3 gagal.
      { petugasId: P.p2, nama: "Petugas p2", selesai: 1, lolosPertama: 0, pengerjaanJam: 20, pengerjaanHari: 0.8, kepuasan: null, laporanUlang: 0 },
      { petugasId: P.p3, nama: "Petugas p3", selesai: 0, lolosPertama: null, pengerjaanJam: null, pengerjaanHari: null, kepuasan: null, laporanUlang: 0 },
    ];
    for (const s of [sesi("operator", OPD.A), sesi("admin")])
      expect((await getKinerjaOpd(s, { periode: 1, opdId: OPD.A }, { sekarang: NOW }))!.perPetugas).toEqual(harap);
  });

  it("petugas: ringkasan OPD sendiri tanpa perPetugas dan tanpa nama rekan", async () => {
    const h = (await getKinerjaOpd(sesi("petugas", OPD.A, P.p1), { periode: 1 }, { sekarang: NOW }))!;
    expect(h.perPetugas).toBeNull();
    expect(JSON.stringify(h)).not.toContain("Petugas p");
    expect(h.ringkasan.ditangani).toBe(4);
  });

  it("OPD kosong dan OPD nonaktif tanpa data tetap terbaca dengan null/daftar kosong", async () => {
    for (const n of ["E", "Y"] as const) {
      const h = (await getKinerjaOpd(sesi("admin"), { periode: 12, opdId: OPD[n] }, { sekarang: NOW }))!;
      expect(h).toMatchObject({ peringkat: null, laporanUlang: [], perPetugas: [] });
      expect(h.ringkasan).toMatchObject({ ditangani: 0, responsHari: null, lolosPertama: null, kepuasan: null, cukupData: false });
      expect(h.trenLolos).toHaveLength(6);
      expect(h.trenLolos.every((t) => t.lolosPertama === null)).toBe(true);
    }
  });
});

it("disposisi pindah OPD: A mengembalikan, B menerima -> hanya B mendapat respons dan ditangani", async () => {
  const [kota] = await testDb.select().from(kabupatenKota).where(eq(kabupatenKota.nama, KOTA));
  const [ka, kb] = await testDb
    .insert(opd)
    .values(["PA", "PB"].map((n) => ({ kabupatenKotaId: kota.id, nama: `Uji Pindah ${n}`, singkatan: `UP${n}` })))
    .returning();
  const a = await buat(kb.id, "dikerjakan");
  await rw(a.id, "menunggu_verifikasi", "didisposisikan", wib("03-02T08:00:00")); // ke PA
  await rw(a.id, "didisposisikan", "menunggu_verifikasi", wib("03-03T08:00:00")); // dikembalikan
  await rw(a.id, "menunggu_verifikasi", "didisposisikan", wib("03-05T08:00:00")); // ke PB
  await rw(a.id, "didisposisikan", "dikerjakan", wib("03-05T20:00:00")); // 12 jam = 0,5 hari (bukan 3,5 hari dari disposisi PA)
  const { baris, trenRespons } = await getKinerjaSemuaOpd(sesi("admin"), 1, { sekarang: NOW });
  expect(baris.find((b) => b.opd.id === kb.id)).toMatchObject({ ditangani: 1, responsHari: 0.5 });
  expect(baris.find((b) => b.opd.id === ka.id)).toMatchObject({ ditangani: 0, responsHari: null });
  const titik = (id: string) => trenRespons.perOpd.find((t) => t.opd.id === id)!.titik;
  expect(titik(kb.id)).toEqual([null, null, null, null, null, 0.5]);
  expect(titik(ka.id).every((x) => x === null)).toBe(true);
});

it("fixture tidak melebihi kode yang dibersihkan", async () => {
  expect(nKode).toBeLessThanOrEqual(KODE.length);
  const [r] = await testDb.execute<{ n: number }>(sql`select count(*)::int as n from aduan where kode like 'ADH-KNJ-%'`);
  expect(r.n).toBe(nKode);
});
