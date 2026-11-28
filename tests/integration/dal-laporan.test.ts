import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { aduan, laporan, riwayatStatus } from "@/db/schema";
import { AKUN_DEMO } from "@/lib/akun-demo";
import { hitungSkorPrioritas } from "@/domain/prioritas";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import {
  type InputLaporan,
  buatLaporanBaru,
  dukungAduan,
  hitungLaporanSejak,
} from "@/server/dal/laporan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { seed } from "../../scripts/seed";
import {
  adminAuthClient,
  closeTestDb,
  hapusAduanUji,
  hapusLaporanUji,
  testDb,
} from "./helpers";

const auth = adminAuthClient();
let sesi: SesiPengguna;
const kodeAduan: string[] = [];
const kodeLaporan: string[] = [];

// Titik jauh dari lokasi penting seed (tepi selatan Semarang, area kosong).
const JAUH = { lat: -7.5, lng: 111.5 };
const KARIADI = { lat: -7.0074, lng: 110.4237 };
// ~0,00009 derajat lintang ~ 10 m.
const geser = (t: { lat: number; lng: number }, m: number) => ({
  lat: t.lat + m / 111_320,
  lng: t.lng,
});

const hasilAi = {
  relevan: true,
  alasanTolak: null,
  kategoriKode: "jalan_jembatan" as const,
  jenisKerusakan: "lubang",
  keparahan: 3 as const,
  deskripsi: "Lubang di jalan",
};

function input(titik: { lat: number; lng: number }, o: Partial<InputLaporan> = {}): InputLaporan {
  return {
    fotoPath: "uji/foto.jpg",
    titik,
    alamat: "Jl. Uji",
    deskripsi: "Lubang besar",
    kategoriKode: "jalan_jembatan",
    keparahan: 3,
    hasilAi,
    ...o,
  };
}

async function buat(i: InputLaporan) {
  const r = await buatLaporanBaru(sesi, i);
  kodeLaporan.push(r.laporanKode);
  if (r.aduan) kodeAduan.push(r.aduan.kode);
  return r;
}

async function bersihkan() {
  await hapusAduanUji(kodeAduan);
  await hapusLaporanUji(kodeLaporan);
  // sisa laporan warga demo dari uji ini
  await testDb.delete(laporan).where(eq(laporan.fotoPath, "uji/foto.jpg"));
  kodeAduan.length = 0;
  kodeLaporan.length = 0;
}

describe("DAL laporan", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    const { data } = await auth.listUsers({ perPage: 1000 });
    const u = data.users.find((x) => x.email === AKUN_DEMO.warga.email)!;
    sesi = (await getSesiDariUserId(u.id))!;
  });

  afterAll(async () => {
    await bersihkan();
    await closeTestDb();
  });

  it("laporan dengan hasil AI membuat aduan baru lengkap dengan riwayat dan skor", async () => {
    const r = await buat(input(JAUH));
    expect(r.laporanKode).toMatch(/^ADU-\d{4}-\d{4}$/);
    expect(r.aduan!.kode).toMatch(/^ADH-\d{6}$/);

    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, r.aduan!.id));
    expect(a.status).toBe("menunggu_verifikasi");
    const riw = await testDb
      .select()
      .from(riwayatStatus)
      .where(eq(riwayatStatus.aduanId, a.id));
    expect(riw).toHaveLength(1);
    expect(riw[0]).toMatchObject({ dari: null, ke: "menunggu_verifikasi", oleh: null });

    const { bobot } = await bacaPengaturan();
    expect(a.skorPrioritas).toBe(
      hitungSkorPrioritas(
        { keparahan: 3, dekatLokasiPenting: false, jumlahPelapor: 1, umurHari: 0 },
        bobot,
      ),
    );

    const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, r.laporanKode));
    expect(l).toMatchObject({ peran: "utama", statusLaporan: "jadi_aduan", aduanId: a.id, keparahan: 3 });
    expect(l.kategoriId).toBe(a.kategoriId);
  });

  it("titik di dalam radius lokasi penting memakai dekatLokasiPenting true", async () => {
    const r = await buat(input(KARIADI, { keparahan: 4 }));
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, r.aduan!.id));
    const { bobot } = await bacaPengaturan();
    expect(a.skorPrioritas).toBe(
      hitungSkorPrioritas(
        { keparahan: 4, dekatLokasiPenting: true, jumlahPelapor: 1, umurHari: 0 },
        bobot,
      ),
    );
  });

  it("tanpa hasil AI hanya membuat laporan menunggu_ai", async () => {
    const sebelum = await testDb.select().from(aduan);
    const r = await buat(input(JAUH, { hasilAi: null }));
    expect(r.aduan).toBeNull();
    const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, r.laporanKode));
    expect(l).toMatchObject({ statusLaporan: "menunggu_ai", aduanId: null, peran: "utama" });
    expect(l.hasilAi).toBeNull();
    expect(await testDb.select().from(aduan)).toHaveLength(sebelum.length);
  });

  it("dua laporan serentak menghasilkan kode aduan dan laporan berbeda", async () => {
    const [a, b] = await Promise.all([buat(input(JAUH)), buat(input(JAUH))]);
    expect(a.aduan!.kode).not.toBe(b.aduan!.kode);
    expect(a.laporanKode).not.toBe(b.laporanKode);
  });

  describe("dukungAduan", () => {
    it("dalam 10 m menambah laporan pendukung dan menaikkan skor", async () => {
      const dasar = await buat(input(JAUH, { keparahan: 3 }));
      const [sebelum] = await testDb.select().from(aduan).where(eq(aduan.id, dasar.aduan!.id));
      // pendukung dari akun lain: pakai pelapor berbeda agar lolos "sudah melaporkan"
      const { data } = await auth.listUsers({ perPage: 1000 });
      const lain = data.users.find((x) => x.email === AKUN_DEMO.admin.email)!;
      const sesiLain = (await getSesiDariUserId(lain.id))!;
      const r = await dukungAduan(sesiLain, dasar.aduan!.id, input(geser(JAUH, 10)));
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      kodeLaporan.push(r.laporanKode);
      expect(r.aduanKode).toBe(dasar.aduan!.kode);
      const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, r.laporanKode));
      expect(l).toMatchObject({ peran: "pendukung", statusLaporan: "digabung" });
      const [sesudah] = await testDb.select().from(aduan).where(eq(aduan.id, dasar.aduan!.id));
      expect(sesudah.skorPrioritas).toBeGreaterThan(sebelum.skorPrioritas);
    });

    it("menolak aduan ditolak, terlalu jauh, dan duplikat tanpa menambah laporan", async () => {
      const dasar = await buat(input(JAUH));
      const jumlah = async (id: string) =>
        (await testDb.select().from(laporan).where(eq(laporan.aduanId, id))).length;

      // warga yang sama sudah melapor
      const dobel = await dukungAduan(sesi, dasar.aduan!.id, input(geser(JAUH, 5)));
      expect(dobel).toEqual({ ok: false, pesan: "Anda sudah melaporkan aduan ini." });

      // terlalu jauh (50 m)
      const { data } = await auth.listUsers({ perPage: 1000 });
      const lain = data.users.find((x) => x.email === AKUN_DEMO.admin.email)!;
      const sesiLain = (await getSesiDariUserId(lain.id))!;
      const jauh = await dukungAduan(sesiLain, dasar.aduan!.id, input(geser(JAUH, 50)));
      expect(jauh).toEqual({ ok: false, pesan: "Lokasi Anda terlalu jauh dari aduan ini." });
      expect(await jumlah(dasar.aduan!.id)).toBe(1);

      // ditolak
      await testDb.update(aduan).set({ status: "ditolak" }).where(eq(aduan.id, dasar.aduan!.id));
      const tolak = await dukungAduan(sesiLain, dasar.aduan!.id, input(geser(JAUH, 5)));
      expect(tolak).toEqual({ ok: false, pesan: "Aduan ini sudah tidak menerima dukungan." });
      expect(await jumlah(dasar.aduan!.id)).toBe(1);
    });
  });

  it("hitungLaporanSejak menghitung laporan warga sejak waktu tertentu", async () => {
    const sebelum = await hitungLaporanSejak(sesi, new Date(Date.now() - 60_000));
    await buat(input(JAUH, { hasilAi: null }));
    expect(await hitungLaporanSejak(sesi, new Date(Date.now() - 60_000))).toBe(sebelum + 1);
    expect(await hitungLaporanSejak(sesi, new Date(Date.now() + 60_000))).toBe(0);
  });
});
