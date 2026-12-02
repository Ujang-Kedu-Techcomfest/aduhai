import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  aduan,
  bukti,
  kabupatenKota,
  kategori,
  opd,
  perpanjangan,
  profil,
  riwayatStatus,
  sengketa,
  tanggapan,
} from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { listLaporanMasuk } from "@/server/dal/admin-aduan";
import { getDashboardAdmin, PeriodeDashboardTidakSahError } from "@/server/dal/dashboard-admin";
import { getKinerjaSemuaOpd } from "@/server/dal/kinerja";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const mocks = vi.hoisted(() => ({ sesi: { id: "00000000-0000-4000-8000-000000000001", role: "admin", opdId: null, nama: "Uji" } }));
vi.mock("@/server/auth", async (impor) => ({
  ...(await impor<typeof import("@/server/auth")>()),
  requireRole: vi.fn(async () => mocks.sesi),
}));

/*
 * Waktu "sekarang" dipatok 15 Maret 2031 12:00 WIB (jauh dari data seed), jadi angka periode dapat dihitung tangan.
 * Periode 7 hari = 9..15 Maret, pembanding = 2..8 Maret.
 */
const NOW = new Date("2031-03-15T12:00:00+07:00");
const wib = (s: string) => new Date(`2031-${s}+07:00`);
const auth = adminAuthClient();
const KODE = Array.from({ length: 80 }, (_, i) => `ADH-DSB-${String(i + 1).padStart(3, "0")}`);
let nKode = 0;
const KOTA = "Kota Uji Dashboard";
const admin = (): SesiPengguna => ({ id: "00000000-0000-4000-8000-000000000001", role: "admin", opdId: null, nama: "Uji" });
const sesiRole = (role: SesiPengguna["role"]): SesiPengguna => ({ id: "00000000-0000-4000-8000-000000000002", role, opdId: null, nama: "Uji" });
const dash = (periode: Parameters<typeof getDashboardAdmin>[1]) => getDashboardAdmin(admin(), periode, { sekarang: NOW });

let katId: string;
let katKode: string;
let wargaA: string;
let wargaB: string;
let petugasId: string;
const OPD = {} as Record<"K", string>;

async function buat(status: StatusAduan, o: Partial<typeof aduan.$inferInsert> = {}) {
  const [a] = await testDb
    .insert(aduan)
    .values({ kode: KODE[nKode++], kategoriId: katId, status, keparahan: 3, lokasi: { x: 120.9, y: -3.9 }, dibuatPada: wib("01-01T00:00:00"), ...o })
    .returning();
  return a;
}
const rw = (aduanId: string, dari: StatusAduan | null, ke: StatusAduan, pada: Date) =>
  testDb.insert(riwayatStatus).values({ aduanId, dari, ke, dibuatPada: pada });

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
  katKode = k.kode;
  const [w] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "warga")).limit(1);
  const [w2] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "admin")).limit(1);
  const [p] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "petugas")).limit(1);
  wargaA = w.id;
  wargaB = w2.id;
  petugasId = p.id;

  // ---- Jendela sekarang (9..15 Maret) ----
  await buat("menunggu_verifikasi", { dibuatPada: wib("03-10T12:00:00") });
  await buat("dikerjakan", { dibuatPada: wib("03-11T09:00:00") });
  const m3 = await buat("selesai_terverifikasi", { dibuatPada: wib("03-12T09:00:00") });
  await rw(m3.id, "selesai", "selesai_terverifikasi", wib("03-13T08:00:00"));
  await rw(m3.id, "selesai", "selesai_terverifikasi", wib("03-13T10:00:00")); // dua kali: tetap satu aduan
  await buat("ditolak", { dibuatPada: wib("03-12T10:00:00") });
  await buat("menunggu_verifikasi", { dibuatPada: wib("03-09T00:00:00") }); // b1: tepat awal 9 Maret WIB
  await buat("menunggu_verifikasi", { aduanAsalId: m3.id, jenisUlang: "otomatis", dibuatPada: wib("03-14T14:00:00") }); // anak aktif
  await buat("ditolak", { aduanAsalId: m3.id, jenisUlang: "otomatis", dibuatPada: wib("03-14T15:00:00") }); // anak ditolak: tak dihitung
  await buat("dikerjakan", { dibuatPada: wib("03-15T00:00:00") }); // tepat awal 15 Maret WIB
  await buat("menunggu_verifikasi", { dibuatPada: wib("03-16T00:00:00") }); // besok WIB: di luar
  await testDb.insert(tanggapan).values({ aduanId: m3.id, wargaId: wargaA, nilai: "beres", bintang: 4, dibuatPada: wib("03-13T12:00:00") });

  // ---- Pembanding (2..8 Maret) ----
  const e1 = await buat("selesai_terverifikasi", { dibuatPada: wib("03-03T09:00:00") });
  await rw(e1.id, "selesai", "selesai_terverifikasi", wib("03-12T09:00:00")); // selesai di jendela sekarang
  await testDb.insert(tanggapan).values({ aduanId: e1.id, wargaId: wargaA, nilai: "beres", bintang: 5, dibuatPada: wib("03-14T09:00:00") });
  await buat("dikerjakan", { dibuatPada: wib("03-04T09:00:00") });
  const p3 = await buat("selesai_terverifikasi", { dibuatPada: wib("03-05T09:00:00") });
  await rw(p3.id, "selesai", "selesai_terverifikasi", wib("03-05T11:00:00"));
  await testDb.insert(tanggapan).values({ aduanId: p3.id, wargaId: wargaB, nilai: "beres", bintang: 2, dibuatPada: wib("03-06T09:00:00") });
  await buat("menunggu_verifikasi", { dibuatPada: wib("03-08T23:59:59") }); // b2: sedetik sebelum 9 Maret WIB
  // Aduan lama: bukan jendela mana pun.
  await buat("dikerjakan", { dibuatPada: wib("02-01T09:00:00") });
});

afterAll(async () => {
  await hapusSisa();
  await closeTestDb();
});

describe("getDashboardAdmin: KPI per periode", () => {
  it("menghitung tiap KPI dengan batas hari Jakarta dan pembanding sepanjang jendela", async () => {
    const d = await dash({ hari: 7 });
    expect(d.periode).toEqual({ dari: "2031-03-09", sampai: "2031-03-15", hari: 7, sebelumnya: { dari: "2031-03-02", sampai: "2031-03-08" } });
    // masuk: m1, dikerjakan, m3, b1, anak aktif, 15 Maret (ditolak dan anak ditolak tidak; 16 Maret di luar)
    expect(d.kpi.masuk).toEqual({ nilai: 6, sebelumnya: 4, perubahanPersen: 50 });
    expect(d.kpi.menungguVerifikasi).toEqual({ nilai: 3, sebelumnya: 1, perubahanPersen: 200 });
    expect(d.kpi.dikerjakanOpd).toEqual({ nilai: 2, sebelumnya: 1, perubahanPersen: 100 });
    expect(d.kpi.selesaiTerverifikasi).toEqual({ nilai: 2, sebelumnya: 1, perubahanPersen: 100 });
    // pembanding 0 -> perubahanPersen null, bukan 0 atau Infinity
    expect(d.kpi.laporanUlang).toEqual({ nilai: 1, sebelumnya: 0, perubahanPersen: null });
    expect(d.kepuasan).toEqual({ nilai: 4.5, jumlahPenilaian: 2, sebelumnya: 2 });
  });

  it("hari 1 = hari ini Jakarta saja; pembanding = kemarin", async () => {
    const d = await dash({ hari: 1 });
    expect(d.periode.dari).toBe("2031-03-15");
    expect(d.kpi.masuk).toEqual({ nilai: 1, sebelumnya: 1, perubahanPersen: 0 });
  });

  it("rentang tanggal sama dengan preset yang sepadan", async () => {
    const a = await dash({ hari: 7 });
    const b = await dash({ dari: "2031-03-09", sampai: "2031-03-15" });
    expect(b.kpi).toEqual(a.kpi);
    expect(b.periode.sebelumnya).toEqual({ dari: "2031-03-02", sampai: "2031-03-08" });
  });

  it("semua waktu: tanpa pembanding", async () => {
    const d = await dash({ hari: null });
    expect(d.periode.dari).toBeNull();
    expect(d.periode.sebelumnya).toBeNull();
    for (const k of Object.values(d.kpi)) {
      expect(k.sebelumnya).toBeNull();
      expect(k.perubahanPersen).toBeNull();
    }
    expect(d.kpi.masuk.nilai).toBeGreaterThanOrEqual(11);
    expect(d.kepuasan.sebelumnya).toBeNull();
  });

  it("jendela tanpa data: nol dan kepuasan null, tanpa pembagian nol", async () => {
    const d = await dash({ dari: "2031-06-01", sampai: "2031-06-03" });
    expect(d.kpi.masuk).toEqual({ nilai: 0, sebelumnya: 0, perubahanPersen: null });
    expect(d.kepuasan).toEqual({ nilai: null, jumlahPenilaian: 0, sebelumnya: null });
    expect(d.kinerja).toEqual([]);
  });
});

describe("getDashboardAdmin: validasi periode dan akses", () => {
  it.each([
    ["rentang terbalik", { dari: "2031-03-10", sampai: "2031-03-09" }],
    ["lebih dari 366 hari", { dari: "2030-03-14", sampai: "2031-03-15" }],
    ["tanggal tidak nyata", { dari: "2031-02-30", sampai: "2031-03-01" }],
    ["format salah", { dari: "10/03/2031", sampai: "2031-03-11" }],
    ["salah satu tanggal hilang", { dari: "2031-03-10" }],
    ["preset tidak diizinkan", { hari: 5 }],
    ["tanpa isi", {}],
  ])("menolak %s", async (_n, p) => {
    await expect(dash(p as never)).rejects.toBeInstanceOf(PeriodeDashboardTidakSahError);
  });

  it("menerima tepat 366 hari", async () => {
    const d = await dash({ dari: "2030-03-15", sampai: "2031-03-15" });
    expect(d.periode.hari).toBe(366);
  });

  it.each(["operator", "petugas", "warga"] as const)("menolak %s", async (role) => {
    await expect(getDashboardAdmin(sesiRole(role), { hari: 7 }, { sekarang: NOW })).rejects.toBeInstanceOf(AksesDitolakError);
  });
});

describe("getDashboardAdmin: perlu tindakan (live)", () => {
  it("menghitung tiap item dan mengabaikan yang tidak memenuhi syarat", async () => {
    const sebelum = (await dash({ hari: 7 })).perluTindakan;
    const pilihan = { dibuatPada: new Date("2020-01-01T00:00:00Z") };
    // Menunggu verifikasi dengan skor tertinggi.
    await buat("menunggu_verifikasi", { ...pilihan, skorPrioritas: 100, lokasi: { x: 121.5, y: -4.5 } });
    // Laporan ganda: dua aduan menunggu sekategori dalam radius (pasangan terpencil).
    await buat("menunggu_verifikasi", { ...pilihan, lokasi: { x: 121.5, y: -4.5 } });
    // Bukti perlu ditinjau: sengketa terbuka pada aduan perlu_tinjau_bukti; sengketa selesai dan aduan lain tidak.
    const ptb = await buat("perlu_tinjau_bukti", { ...pilihan, lokasi: { x: 122.5, y: -5.5 } });
    await testDb.insert(sengketa).values({ aduanId: ptb.id, jenis: "bukti_ragu", status: "terbuka" });
    const lain = await buat("dikerjakan", { ...pilihan, lokasi: { x: 123.5, y: -5.5 }, targetSelesai: "2031-03-10" });
    await testDb.insert(sengketa).values({ aduanId: lain.id, jenis: "bukti_ragu", status: "terbuka" });
    const sel = await buat("selesai", { ...pilihan, lokasi: { x: 124.5, y: -5.5 }, targetSelesai: "2031-01-01" }); // beku: bukan lewat batas
    await buat("ditolak", { ...pilihan, lokasi: { x: 125.5, y: -5.5 }, targetSelesai: "2031-01-01" });
    await buat("dikerjakan", { ...pilihan, lokasi: { x: 126.5, y: -5.5 }, targetSelesai: "2031-03-15" }); // hari ini: belum lewat
    // Perpanjangan diajukan dan yang sudah diputuskan.
    await testDb.insert(perpanjangan).values({ aduanId: lain.id, tambahanHari: 3, status: "diajukan" });
    await testDb.insert(perpanjangan).values({ aduanId: sel.id, tambahanHari: 3, status: "disetujui" });
    // Laporan ulang aktif dan yang sudah selesai.
    await buat("dikerjakan", { ...pilihan, lokasi: { x: 127.5, y: -5.5 }, aduanAsalId: sel.id, jenisUlang: "belum_beres" });
    await buat("selesai", { ...pilihan, lokasi: { x: 128.5, y: -5.5 }, aduanAsalId: sel.id, jenisUlang: "belum_beres" });

    const sesudah = (await dash({ hari: 7 })).perluTindakan;
    expect(sesudah.menungguVerifikasi.jumlah - sebelum.menungguVerifikasi.jumlah).toBe(2);
    expect(sesudah.menungguVerifikasi.skorTertinggi).toBe(100);
    expect(sesudah.buktiPerluDitinjau - sebelum.buktiPerluDitinjau).toBe(1);
    expect(sesudah.lewatBatas.jumlah - sebelum.lewatBatas.jumlah).toBe(1); // hanya aduan dikerjakan target 10 Maret
    expect(sesudah.lewatBatas.hariTerlama).toBeGreaterThanOrEqual(5);
    expect(sesudah.laporanGanda - sebelum.laporanGanda).toBe(2);
    expect(sesudah.perpanjanganDiajukan - sebelum.perpanjanganDiajukan).toBe(1);
    expect(sesudah.laporanUlangAktif - sebelum.laporanUlangAktif).toBe(1);
  });

  it("anak laporan ulang yang aduan asalnya ditolak tidak dihitung (KPI dan laporanUlangAktif)", async () => {
    const sebelum = await dash({ hari: 7 });
    const asal = await buat("ditolak", { lokasi: { x: 130.5, y: -5.5 }, dibuatPada: wib("03-10T09:00:00") });
    const anak = await buat("dikerjakan", { lokasi: { x: 131.5, y: -5.5 }, aduanAsalId: asal.id, jenisUlang: "belum_beres", dibuatPada: wib("03-11T09:00:00") });
    const sesudah = await dash({ hari: 7 });
    // Bersihkan segera: angka tren dan kategori pada tes lain dihitung tangan.
    await testDb.delete(aduan).where(eq(aduan.id, anak.id));
    await testDb.delete(aduan).where(eq(aduan.id, asal.id));
    expect(sesudah.kpi.laporanUlang.nilai).toBe(sebelum.kpi.laporanUlang.nilai);
    expect(sesudah.perluTindakan.laporanUlangAktif).toBe(sebelum.perluTindakan.laporanUlangAktif);
    expect(sesudah.kpi.masuk.nilai).toBe(sebelum.kpi.masuk.nilai + 1); // anaknya tetap aduan masuk biasa
  });

  it("laporan ganda memakai definisi tab kemungkinan_duplikat (tanpa batas 100)", async () => {
    const d = await dash({ hari: 7 });
    const tab = await listLaporanMasuk(admin(), { tab: "kemungkinan_duplikat", limit: 100000 });
    expect(d.perluTindakan.laporanGanda).toBe(tab.length);
  });

  it("tidak bergantung pada periode", async () => {
    const a = await dash({ hari: 7 });
    const b = await dash({ hari: 1 });
    expect(b.perluTindakan).toEqual(a.perluTindakan);
  });
});

describe("getDashboardAdmin: tren", () => {
  it("7 hari: per hari, 7 titik, terisi nol", async () => {
    const t = (await dash({ hari: 7 })).tren;
    expect(t.satuan).toBe("hari");
    expect(t.titik.map((x) => x.awal)).toEqual(["2031-03-09", "2031-03-10", "2031-03-11", "2031-03-12", "2031-03-13", "2031-03-14", "2031-03-15"]);
    expect(t.titik.map((x) => x.masuk)).toEqual([1, 1, 1, 1, 0, 1, 1]);
    expect(t.titik.map((x) => x.terverifikasi)).toEqual([0, 0, 0, 1, 1, 0, 0]);
  });

  it("30 hari: per minggu (blok 7 hari dari tanggal awal), 5 titik", async () => {
    const t = (await dash({ hari: 30 })).tren;
    expect(t.satuan).toBe("minggu");
    expect(t.titik.map((x) => x.awal)).toEqual(["2031-02-14", "2031-02-21", "2031-02-28", "2031-03-07", "2031-03-14"]);
    expect(t.titik[4].akhir).toBe("2031-03-15");
    expect(t.titik.map((x) => x.masuk)).toEqual([0, 0, 3, 5, 2]);
    expect(t.titik.map((x) => x.terverifikasi)).toEqual([0, 0, 1, 2, 0]);
  });

  it("90 hari: per bulan", async () => {
    const t = (await dash({ hari: 90 })).tren;
    expect(t.satuan).toBe("bulan");
    expect(t.titik.map((x) => x.kunci)).toEqual(["2030-12", "2031-01", "2031-02", "2031-03"]);
    expect(t.titik[2].masuk).toBe(1);
    expect(t.titik[3].masuk).toBe(10);
  });

  it("semua waktu = 12 bulan terakhir; rentang 366 hari dibatasi 12 titik", async () => {
    const semua = (await dash({ hari: null })).tren;
    expect(semua.titik).toHaveLength(12);
    expect(semua.titik[0].kunci).toBe("2030-04");
    expect(semua.titik[11].kunci).toBe("2031-03");
    const tahun = (await dash({ dari: "2030-03-15", sampai: "2031-03-15" })).tren;
    expect(tahun.titik).toHaveLength(12);
    expect(tahun.titik[0].kunci).toBe("2030-04");
  });

  it("per kategori menghitung masuk selama jendela, bukan ditolak", async () => {
    const d = await dash({ hari: 7 });
    const k = d.tren.perKategori.find((x) => x.kode === katKode);
    expect(k?.jumlah).toBe(6);
    expect(d.tren.perKategori.every((x) => x.jumlah > 0)).toBe(true);
  });
});

describe("getDashboardAdmin: kinerja 5 teratas", () => {
  it("memakai perhitungan kinerja bersama (periode bulan mencakup jendela)", async () => {
    const [kota] = await testDb.insert(kabupatenKota).values({ nama: KOTA }).returning();
    const [o] = await testDb.insert(opd).values({ kabupatenKotaId: kota.id, nama: "Uji Dashboard K", singkatan: "UDK" }).returning();
    OPD.K = o.id;
    for (let i = 0; i < 3; i++) {
      const a = await buat("selesai", { opdId: o.id, dibuatPada: new Date("2030-06-01T00:00:00Z") });
      await rw(a.id, "menunggu_verifikasi", "didisposisikan", wib("03-03T08:00:00"));
      await rw(a.id, "didisposisikan", "dikerjakan", wib("03-03T09:00:00"));
      await testDb.insert(bukti).values({ aduanId: a.id, petugasId, fotoPath: "uji/dsb.jpg", lokasi: { x: 120.9, y: -3.9 }, keputusan: "lolos", diambilPada: wib("03-04T08:00:00") });
      await rw(a.id, "menunggu_cek_bukti", "selesai", wib("03-04T10:00:00"));
    }
    const d = await dash({ hari: 7 });
    const acuan = (await getKinerjaSemuaOpd(admin(), 1, { sekarang: NOW })).baris.filter((b) => b.peringkat !== null).slice(0, 5);
    expect(d.kinerja.map((b) => [b.peringkat, b.opd.id, b.lolosPertama, b.responsHari, b.selesai])).toEqual(
      acuan.map((b) => [b.peringkat, b.opd.id, b.lolosPertama, b.responsHari, b.selesai]),
    );
    expect(d.kinerja[0].opd.id).toBe(o.id);
    expect(d.kinerja[0].lolosPertama).toBe(100);
    expect(d.kinerja.length).toBeLessThanOrEqual(5);
  });
});

describe("muatDashboardAksi", () => {
  it("mengembalikan data yang dapat diserialisasi untuk admin", async () => {
    const { muatDashboardAksi } = await import("@/app/admin/actions");
    const h = await muatDashboardAksi({ hari: 7 });
    expect(h.ok).toBe(true);
    if (!h.ok) return;
    expect(JSON.parse(JSON.stringify(h.data))).toEqual(h.data);
    expect(h.data.kpi.masuk).toHaveProperty("perubahanPersen");
  });

  it("periode tidak sah: pesan zod, bukan error", async () => {
    const { muatDashboardAksi } = await import("@/app/admin/actions");
    const h = await muatDashboardAksi({ dari: "2031-03-10", sampai: "2031-03-09" });
    expect(h).toEqual({ ok: false, pesan: "Tanggal akhir tidak boleh sebelum tanggal awal." });
    const h2 = await muatDashboardAksi({ hari: 5 });
    expect(h2.ok).toBe(false);
  });

  it("menerima bentuk periode dari komponen (jenis preset/rentang)", async () => {
    const { muatDashboardAksi } = await import("@/app/admin/actions");
    expect((await muatDashboardAksi({ jenis: "preset", hari: null })).ok).toBe(true);
    expect((await muatDashboardAksi({ jenis: "rentang", dari: "2031-03-01", sampai: "2031-03-02" })).ok).toBe(true);
  });
});
