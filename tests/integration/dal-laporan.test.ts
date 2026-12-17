import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, notInArray } from "drizzle-orm";
import { aduan, laporan, profil, riwayatStatus } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { hitungSkorPrioritas } from "@/domain/prioritas";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { getAduanWargaByKode } from "@/server/dal/aduan";
import {
  type InputLaporan,
  buatLaporanBaru,
  dukungAduan,
  getTimelineAduan,
  hitungLaporanSejak,
  jadikanAduanDariLaporan,
  listAduanDekat,
  listLaporanMenungguAi,
  listLaporanSaya,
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

/** Laporan legacy `menunggu_ai`: buatLaporanBaru tidak lagi membuatnya, jadi kembalikan ke antrean cron. */
async function buatMenunggu(sesiBuat: SesiPengguna, i: InputLaporan) {
  const r = await buatLaporanBaru(sesiBuat, i);
  kodeLaporan.push(r.laporanKode);
  await testDb
    .update(laporan)
    .set({ statusLaporan: "menunggu_ai", aduanId: null, hasilAi: null })
    .where(eq(laporan.kode, r.laporanKode));
  await hapusAduanUji([r.aduan.kode]);
  return r;
}

async function buat(i: InputLaporan) {
  const r = await buatLaporanBaru(sesi, i);
  kodeLaporan.push(r.laporanKode);
  kodeAduan.push(r.aduan.kode);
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

  it("titik di dalam radius lokasi penting memakai faktor tambahan_skor (10) / 30", async () => {
    const r = await buat(input(KARIADI, { keparahan: 4 }));
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, r.aduan!.id));
    const { bobot } = await bacaPengaturan();
    expect(a.skorPrioritas).toBe(
      hitungSkorPrioritas(
        { keparahan: 4, faktorLokasi: 10 / 30, jumlahPelapor: 1, umurHari: 0 },
        bobot,
      ),
    );
  });

  it("tanpa hasil AI langsung membuat aduan", async () => {
    const r = await buat(input(JAUH, { hasilAi: null }));
    const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, r.laporanKode));
    expect(l).toMatchObject({ statusLaporan: "jadi_aduan", aduanId: r.aduan.id, peran: "utama" });
    expect(l.hasilAi).toBeNull();
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, r.aduan.id));
    expect(a.status).toBe("menunggu_verifikasi");
    expect(a.keparahan).toBe(l.keparahan);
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

  describe("aduan dekat, Laporanku, timeline", () => {
    let sesiB: SesiPengguna;
    let userB: string;

    beforeAll(async () => {
      const { data, error } = await auth.createUser({
        email: `uji-b-${Date.now()}@uji.aduhai.id`,
        password: "Uji-12345-abc",
        email_confirm: true,
      });
      if (error) throw error;
      userB = data.user.id;
      await testDb.insert(profil).values({ id: userB, nama: "Warga Uji B", role: "warga" });
      sesiB = (await getSesiDariUserId(userB))!;
    });

    afterAll(async () => {
      await testDb.delete(laporan).where(eq(laporan.pelaporId, userB));
      await auth.deleteUser(userB); // profil ikut terhapus (cascade)
    });

    it("listAduanDekat: aktif muncul urut jarak dengan jumlahPelapor, ditolak tidak", async () => {
      const r = await buat(input(JAUH));
      const hasil = await listAduanDekat(JAUH, 20);
      const ini = hasil.find((x) => x.id === r.aduan!.id)!;
      expect(ini).toMatchObject({
        kode: r.aduan!.kode,
        status: "menunggu_verifikasi",
        jumlahPelapor: 1,
        alamat: "Jl. Uji",
      });
      expect(typeof ini.kategoriNama).toBe("string");
      expect(ini.jarakM).toBeLessThan(1);
      expect(Object.keys(ini).sort()).toEqual(
        ["alamat", "id", "jarakM", "jumlahPelapor", "kategoriNama", "kode", "status"],
      );
      const jarak = hasil.map((x) => x.jarakM);
      expect(jarak).toEqual([...jarak].sort((a, b) => a - b));

      await testDb.update(aduan).set({ status: "ditolak" }).where(eq(aduan.id, r.aduan!.id));
      expect((await listAduanDekat(JAUH, 20)).some((x) => x.id === r.aduan!.id)).toBe(false);
    });

    it("listAduanDekat menemukan aduan seed aktif dengan jumlahPelapor >= 1", async () => {
      const [s] = await testDb
        .select({ lokasi: aduan.lokasi, id: aduan.id })
        .from(aduan)
        .where(notInArray(aduan.status, ["ditolak", "selesai", "selesai_terverifikasi"]))
        .limit(1);
      const hasil = await listAduanDekat({ lat: s.lokasi.y, lng: s.lokasi.x }, 20);
      const ini = hasil.find((x) => x.id === s.id);
      expect(ini).toBeDefined();
      expect(ini!.jumlahPelapor).toBeGreaterThanOrEqual(1);
    });

    it("listLaporanSaya hanya laporan milik sesi, terbaru dulu, dengan ringkasan aduan", async () => {
      const mine = await buat(input(JAUH));
      const tunggu = await buatMenunggu(sesi, input(JAUH, { hasilAi: null }));
      const rB = await buatMenunggu(sesiB, input(JAUH, { hasilAi: null }));

      const daftar = await listLaporanSaya(sesi);
      const kode = daftar.map((x) => x.kode);
      expect(kode).toContain(mine.laporanKode);
      expect(kode).toContain(tunggu.laporanKode);
      expect(kode).not.toContain(rB.laporanKode);
      expect(daftar.length).toBeLessThanOrEqual(100);
      const t = daftar.map((x) => x.dibuatPada.getTime());
      expect(t).toEqual([...t].sort((a, b) => b - a));

      const a = daftar.find((x) => x.kode === mine.laporanKode)!;
      expect(a).toMatchObject({ peran: "utama", statusLaporan: "jadi_aduan", alasanTolak: null });
      expect(a.aduan).toMatchObject({ id: mine.aduan!.id, kode: mine.aduan!.kode, alamat: "Jl. Uji" });
      expect(daftar.find((x) => x.kode === tunggu.laporanKode)!.aduan).toBeNull();

      // semua laporan seed warga demo ikut
      const seedMilik = await testDb.select().from(laporan).where(eq(laporan.pelaporId, sesi.id));
      expect(daftar.length).toBe(Math.min(seedMilik.length, 100));

      const daftarB = await listLaporanSaya(sesiB);
      expect(daftarB.map((x) => x.kode)).toEqual([rB.laporanKode]);
    });

    it("getTimelineAduan: null di luar cakupan, urut waktu, tanpa id pelaku", async () => {
      const r = await buat(input(JAUH));
      expect(await getTimelineAduan(sesiB, r.aduan!.id)).toBeNull();

      const tl = (await getTimelineAduan(sesi, r.aduan!.id))!;
      expect(tl).toHaveLength(1);
      expect(tl[0]).toMatchObject({ dari: null, ke: "menunggu_verifikasi", olehRole: null, catatan: null });
      expect(tl[0].dibuatPada).toBeInstanceOf(Date);
      expect(Object.keys(tl[0]).sort()).toEqual(["catatan", "dari", "dibuatPada", "ke", "olehRole"]);

      await testDb.insert(riwayatStatus).values({
        aduanId: r.aduan!.id,
        dari: "menunggu_verifikasi",
        ke: "didisposisikan",
        oleh: sesi.id,
        catatan: "uji",
      });
      const tl2 = (await getTimelineAduan(sesi, r.aduan!.id))!;
      expect(tl2.map((x) => x.ke)).toEqual(["menunggu_verifikasi", "didisposisikan"]);
      expect(tl2[1].olehRole).toBe("warga");
    });

    it("getTimelineAduan (warga): hanya penolakan admin dan 'Digabung ke <kode>' yang membawa catatan", async () => {
      const [adm] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "admin")).limit(1);
      const r = await buat(input(JAUH));
      const id = r.aduan!.id;
      const baris = [
        { dari: "menunggu_verifikasi", ke: "didisposisikan", oleh: adm.id, catatan: "Hubungi Pak Budi 0812" },
        { dari: "didisposisikan", ke: "menunggu_verifikasi", oleh: sesi.id, catatan: "Bukan kewenangan" },
        { dari: "menunggu_verifikasi", ke: "ditolak", oleh: adm.id, catatan: "Digabung ke ADH-000001: internal" },
      ] as const;
      for (const b of baris) await testDb.insert(riwayatStatus).values({ aduanId: id, ...b });
      const tl = (await getTimelineAduan(sesi, id))!;
      expect(tl.map((x) => x.catatan)).toEqual([null, null, null, "Digabung ke ADH-000001"]);
      // Admin melihat catatan utuh (jalur terpisah dari warga).
      const tlAdmin = (await getTimelineAduan({ ...sesi, role: "admin" }, id))!;
      expect(tlAdmin.map((x) => x.catatan)).toEqual([null, "Hubungi Pak Budi 0812", "Bukan kewenangan", "Digabung ke ADH-000001: internal"]);
    });

    it("getAduanWargaByKode: kode ADH-/ADU- tanpa pandang huruf, hanya aduan milik pelapor", async () => {
      const r = await buat(input(JAUH));
      const kode = r.aduan!.kode;
      expect((await getAduanWargaByKode(sesi, kode))?.id).toBe(r.aduan!.id);
      expect((await getAduanWargaByKode(sesi, ` ${kode.toLowerCase()} `))?.id).toBe(r.aduan!.id);
      expect((await getAduanWargaByKode(sesi, r.laporanKode))?.id).toBe(r.aduan!.id);
      expect(await getAduanWargaByKode(sesiB, kode)).toBeNull();
      expect(await getAduanWargaByKode(sesi, "ADH-TIDAK-ADA")).toBeNull();
      expect(await getAduanWargaByKode(sesi, "% OR 1=1")).toBeNull();
      expect(await getAduanWargaByKode({ ...sesi, role: "operator" }, kode)).toBeNull();
    });
  });

  describe("laporan menunggu AI", () => {
    const sampai = (id: string) => testDb.select().from(laporan).where(eq(laporan.id, id));

    async function antrean(o: Partial<InputLaporan> = {}) {
      const r = await buatMenunggu(sesi, input(JAUH, { hasilAi: null, ...o }));
      const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, r.laporanKode));
      return l;
    }

    it("listLaporanMenungguAi memuat laporan menunggu_ai, terlama dulu, dalam limit", async () => {
      const a = await antrean();
      const b = await antrean();
      const daftar = await listLaporanMenungguAi(500);
      const ia = daftar.findIndex((x) => x.id === a.id);
      const ib = daftar.findIndex((x) => x.id === b.id);
      expect(ia).toBeGreaterThanOrEqual(0);
      expect(ib).toBeGreaterThan(ia);
      expect(daftar[ia]).toMatchObject({
        kode: a.kode,
        fotoPath: "uji/foto.jpg",
        pelaporId: sesi.id,
        titik: JAUH,
        alamat: "Jl. Uji",
        deskripsi: "Lubang besar",
      });
      expect(await listLaporanMenungguAi(1)).toHaveLength(1);
    });

    it("hasil relevan membuat aduan dari pilihan warga dan menandai jadi_aduan", async () => {
      const l = await antrean({ kategoriKode: "drainase", keparahan: 5 });
      // AI menyarankan hal lain; pilihan warga yang dipakai
      const r = await jadikanAduanDariLaporan(l.id, hasilAi);
      expect(r).toEqual({ aduanKode: expect.stringMatching(/^ADH-\d{6}$/) });
      if (!("aduanKode" in r)) return;
      kodeAduan.push(r.aduanKode);

      const [sesudah] = await sampai(l.id);
      expect(sesudah.statusLaporan).toBe("jadi_aduan");
      expect(sesudah.hasilAi).toMatchObject({ relevan: true });
      const [a] = await testDb.select().from(aduan).where(eq(aduan.id, sesudah.aduanId!));
      expect(a).toMatchObject({ kode: r.aduanKode, keparahan: 5, status: "menunggu_verifikasi", kategoriId: l.kategoriId });
      const riw = await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, a.id));
      expect(riw).toHaveLength(1);
      expect(riw[0]).toMatchObject({ dari: null, ke: "menunggu_verifikasi", oleh: null });
      expect(a.skorPrioritas).toBeGreaterThan(0);
      expect((await listLaporanMenungguAi(500)).some((x) => x.id === l.id)).toBe(false);
    });

    it("alamat laporan antrean dipakai untuk aduan baru", async () => {
      const l = await antrean({ alamat: "Jl. Uji 1" });
      const r = await jadikanAduanDariLaporan(l.id, hasilAi);
      if (!("aduanKode" in r)) throw new Error("harus jadi aduan");
      kodeAduan.push(r.aduanKode);
      const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, r.aduanKode));
      expect(a.alamat).toBe("Jl. Uji 1");
    });

    it("relevan false menolak laporan tanpa membuat aduan", async () => {
      const l = await antrean();
      const sebelum = (await testDb.select().from(aduan)).length;
      const r = await jadikanAduanDariLaporan(l.id, {
        ...hasilAi,
        relevan: false,
        alasanTolak: "Bukan fasilitas umum",
      });
      expect(r).toEqual({ ditolak: true });
      const [sesudah] = await sampai(l.id);
      expect(sesudah).toMatchObject({
        statusLaporan: "ditolak",
        alasanTolak: "Bukan fasilitas umum",
        aduanId: null,
      });
      expect((await testDb.select().from(aduan)).length).toBe(sebelum);
    });

    it("idempoten: dua kali (juga serentak) tidak membuat aduan ganda", async () => {
      const l = await antrean();
      const [x, y] = await Promise.all([
        jadikanAduanDariLaporan(l.id, hasilAi),
        jadikanAduanDariLaporan(l.id, hasilAi),
      ]);
      expect(x).toEqual(y);
      if ("aduanKode" in x) kodeAduan.push(x.aduanKode);
      const lagi = await jadikanAduanDariLaporan(l.id, hasilAi);
      expect(lagi).toEqual(x);
      const [s] = await sampai(l.id);
      const banyak = await testDb
        .select()
        .from(aduan)
        .where(and(eq(aduan.id, s.aduanId!)));
      expect(banyak).toHaveLength(1);
      const riw = await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, s.aduanId!));
      expect(riw).toHaveLength(1);

      const t = await antrean();
      const tolak = { ...hasilAi, relevan: false, alasanTolak: "x" };
      expect(await jadikanAduanDariLaporan(t.id, tolak)).toEqual({ ditolak: true });
      // hasil berbeda pada panggilan kedua tidak mengubah apa pun
      expect(await jadikanAduanDariLaporan(t.id, hasilAi)).toEqual({ ditolak: true });
      expect((await sampai(t.id))[0].aduanId).toBeNull();
    });
  });
});
