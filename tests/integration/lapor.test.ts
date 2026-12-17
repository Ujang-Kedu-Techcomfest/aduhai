import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { aduan, laporan, profil } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { createAdminClient } from "@/lib/supabase/admin";
import type { HasilAnalisis, HasilAi } from "@/server/ai/analisis-laporan";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { buatLaporanBaru, jadikanAduanDariLaporan } from "@/server/dal/laporan";
import { buatProfilWarga } from "@/server/dal/profil";
import { hapusFotoLaporan, simpanFotoLaporan, unduhFotoLaporan } from "@/server/foto";
import { prosesKirimLaporan } from "@/server/lapor/kirim";
import { prosesLaporanMenungguAi } from "@/server/lapor/proses-ai";
import { GET } from "@/app/api/cron/proses-ai/route";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, hapusLaporanUji, testDb } from "./helpers";

// Route cron memakai analisis nyata: jangan pernah memanggil Gemini sungguhan di test.
vi.mock("@/server/ai/analisis-laporan", async (impor) => ({
  ...(await impor<typeof import("@/server/ai/analisis-laporan")>()),
  analisisFotoLaporan: vi.fn(async () => ({ status: "tidak_tersedia", alasan: "tanpa_kunci" })),
}));

// Route cron juga menutup masa tanggapan: jangan menutup aduan seed/lain dari test ini.
vi.mock("@/server/tanggapan/tutup", () => ({ tutupMasaTanggapan: vi.fn(async () => ({ diproses: 0, ditutup: 0, gagal: 0 })) }));

vi.mock("@/server/ai/bandingkan-bukti", async (impor) => ({
  ...(await impor<typeof import("@/server/ai/bandingkan-bukti")>()),
  bandingkanBukti: vi.fn(async () => ({ status: "tidak_tersedia", alasan: "tanpa_kunci" })),
}));

const auth = adminAuthClient();
let sesi: SesiPengguna;
const kodeAduan: string[] = [];
const kodeLaporan: string[] = [];
const userSementara: string[] = [];
const JAUH = { lat: -7.5, lng: 111.5 };
const JAUH2 = { lat: -7.51, lng: 111.52 };

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const fotoFile = () => new File([JPEG], "f.jpg", { type: "image/jpeg" });

const hasilAi: HasilAi = {
  relevan: true,
  alasanTolak: null,
  kategoriKode: "jalan_jembatan",
  jenisKerusakan: "lubang",
  keparahan: 3,
  deskripsi: "Lubang di jalan",
};
const ok = (h: Partial<HasilAi> = {}): HasilAnalisis => ({ status: "ok", hasil: { ...hasilAi, ...h } });
const tidakTersedia: HasilAnalisis = { status: "tidak_tersedia", alasan: "kuota" };

const deps = (analisis: () => Promise<HasilAnalisis>) => ({
  analisis,
  simpanFoto: simpanFotoLaporan,
  hapusFoto: hapusFotoLaporan,
});

function masukan(o: Record<string, unknown> = {}) {
  return {
    foto: fotoFile(),
    lat: JAUH.lat,
    lng: JAUH.lng,
    alamat: "Jl. Uji",
    deskripsi: "Lubang besar di jalan",
    kategoriKode: "jalan_jembatan",
    keparahan: 3,
    dukungAduanId: null,
    dariAi: true,
    ...o,
  } as Parameters<typeof prosesKirimLaporan>[1];
}

async function kirim(s: SesiPengguna, o: Record<string, unknown>, a: () => Promise<HasilAnalisis>) {
  const r = await prosesKirimLaporan(s, masukan(o), deps(a));
  if (r.ok) {
    kodeLaporan.push(r.laporanKode);
    if (r.aduanKode) kodeAduan.push(r.aduanKode);
  }
  return r;
}

/** Laporan legacy `menunggu_ai`: kirim lalu kembalikan ke antrean cron (jalur kirim tidak lagi membuatnya). */
async function kirimMenunggu(s: SesiPengguna, o: Record<string, unknown>) {
  const r = await kirim(s, o, async () => tidakTersedia);
  if (!r.ok) return r;
  const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, r.laporanKode));
  await testDb
    .update(laporan)
    .set({ statusLaporan: "menunggu_ai", aduanId: null, hasilAi: null })
    .where(eq(laporan.id, l.id));
  if (r.aduanKode) {
    kodeAduan.splice(kodeAduan.indexOf(r.aduanKode), 1);
    await hapusAduanUji([r.aduanKode]);
  }
  return r;
}

async function fotoLaporan(kode: string) {
  const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, kode));
  return l;
}
async function adaDiStorage(path: string) {
  const { error } = await createAdminClient().storage.from("laporan").download(path);
  return !error;
}

async function bersihkan() {
  const l = kodeLaporan.length
    ? await testDb.select({ p: laporan.fotoPath }).from(laporan).where(inArray(laporan.kode, kodeLaporan))
    : [];
  // Aduan yang lahir dari laporan terlacak lewat proses cron (mis. laporan `menunggu_ai` yang baru jadi
  // aduan di run berikutnya) tidak pernah masuk `kodeAduan`; tanpa ini satu aduan "Jl. Uji" bocor per run.
  const turunan = kodeLaporan.length
    ? await testDb
        .select({ kode: aduan.kode })
        .from(aduan)
        .innerJoin(laporan, eq(laporan.aduanId, aduan.id))
        .where(inArray(laporan.kode, kodeLaporan))
    : [];
  await hapusAduanUji([...new Set([...kodeAduan, ...turunan.map((t) => t.kode)])]);
  await hapusLaporanUji(kodeLaporan);
  if (l.length) await createAdminClient().storage.from("laporan").remove(l.flatMap((x) => (x.p ? [x.p] : [])));
  kodeAduan.length = 0;
  kodeLaporan.length = 0;
}

async function userBaru(): Promise<SesiPengguna> {
  const { data, error } = await auth.createUser({
    email: `spam-${crypto.randomUUID()}@aduhai.test`,
    password: "rahasia-123456",
    email_confirm: true,
  });
  if (error) throw error;
  userSementara.push(data.user.id);
  await buatProfilWarga(data.user.id, "Warga Spam");
  return { id: data.user.id, role: "warga", opdId: null, nama: "Warga Spam" };
}

describe("prosesKirimLaporan", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    const { data } = await auth.listUsers({ perPage: 1000 });
    const u = data.users.find((x) => x.email === AKUN_DEMO.warga.email)!;
    sesi = (await getSesiDariUserId(u.id))!;
  });

  afterAll(async () => {
    await bersihkan();
    for (const id of userSementara) {
      await testDb.delete(laporan).where(eq(laporan.pelaporId, id));
      await testDb.delete(profil).where(eq(profil.id, id));
      await auth.deleteUser(id).catch(() => {});
    }
  });

  it("AI ok: aduan dibuat, foto tersimpan", async () => {
    const r = await kirim(sesi, {}, async () => ok());
    expect(r).toMatchObject({ ok: true, menungguAi: false });
    if (!r.ok) throw new Error();
    expect(r.aduanKode).toMatch(/^ADH-\d{6}$/);
    const l = await fotoLaporan(r.laporanKode);
    expect(l.statusLaporan).toBe("jadi_aduan");
    expect(l.alamat).toBe("Jl. Uji");
    expect(await adaDiStorage(l.fotoPath!)).toBe(true);
  });

  it("dariAi false: tidak memanggil AI, langsung jadi aduan", async () => {
    const analisis = vi.fn(async () => ok());
    const r = await kirim(sesi, { dariAi: false, lat: JAUH2.lat, lng: JAUH2.lng }, analisis);
    expect(r).toMatchObject({ ok: true, menungguAi: false });
    if (!r.ok) throw new Error();
    expect(r.aduanKode).toMatch(/^ADH-\d{6}$/);
    expect(analisis).not.toHaveBeenCalled();
  });

  it("AI tidak tersedia: menungguAi false, langsung jadi aduan", async () => {
    const r = await kirim(sesi, {}, async () => tidakTersedia);
    expect(r).toMatchObject({ ok: true, menungguAi: false });
    if (!r.ok) throw new Error();
    expect(r.aduanKode).toMatch(/^ADH-\d{6}$/);
    expect((await fotoLaporan(r.laporanKode)).statusLaporan).toBe("jadi_aduan");
  });

  it("AI relevan false: pesan alasan, foto dihapus, tidak ada laporan", async () => {
    const sebelum = await testDb.select({ id: laporan.id }).from(laporan).where(eq(laporan.pelaporId, sesi.id));
    const simpan = vi.fn(simpanFotoLaporan);
    const r = await prosesKirimLaporan(
      sesi,
      masukan(),
      { ...deps(async () => ok({ relevan: false, alasanTolak: "Foto buram." })), simpanFoto: simpan },
    );
    expect(r).toEqual({ ok: false, pesan: "Foto buram." });
    const path = await simpan.mock.results[0].value;
    expect(await adaDiStorage(path)).toBe(false);
    const sesudah = await testDb.select({ id: laporan.id }).from(laporan).where(eq(laporan.pelaporId, sesi.id));
    expect(sesudah.length).toBe(sebelum.length);
  });

  it("AI relevan false tanpa alasan: pesan bawaan", async () => {
    const r = await kirim(sesi, {}, async () => ok({ relevan: false, alasanTolak: null }));
    expect(r).toEqual({ ok: false, pesan: "Foto tidak menunjukkan kerusakan fasilitas umum." });
  });

  it("dukung aduan aktif dalam 20 m: sukses dengan aduanKode itu", async () => {
    const awal = await kirim(sesi, { lat: -7.6, lng: 111.6 }, async () => ok());
    if (!awal.ok) throw new Error();
    const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, awal.aduanKode!));
    const warga2 = await userBaru();
    const analisis = vi.fn(async () => ok());
    const r = await kirim(warga2, { lat: -7.6, lng: 111.6, dukungAduanId: a.id }, analisis);
    expect(r).toMatchObject({ ok: true, aduanKode: awal.aduanKode, menungguAi: false });
    expect(analisis).toHaveBeenCalledTimes(1); // pemeriksaan relevansi di server
  });

  it("dukung aduan ditolak: pesan DAL, foto dihapus", async () => {
    const awal = await kirim(sesi, { lat: -7.7, lng: 111.7 }, async () => ok());
    if (!awal.ok) throw new Error();
    await testDb.update(aduan).set({ status: "ditolak" }).where(eq(aduan.kode, awal.aduanKode!));
    const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, awal.aduanKode!));
    const warga2 = await userBaru();
    const simpan = vi.fn(simpanFotoLaporan);
    const r = await prosesKirimLaporan(
      warga2,
      masukan({ lat: -7.7, lng: 111.7, dukungAduanId: a.id }),
      { ...deps(async () => ok()), simpanFoto: simpan },
    );
    expect(r).toEqual({ ok: false, pesan: "Aduan ini sudah tidak menerima dukungan." });
    expect(await adaDiStorage(await simpan.mock.results[0].value)).toBe(false);
  });

  it("dukung dengan dariAi dan AI menilai tidak relevan: foto dihapus, pesan alasan", async () => {
    const awal = await kirim(sesi, { lat: -7.61, lng: 111.61 }, async () => ok());
    if (!awal.ok) throw new Error();
    const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, awal.aduanKode!));
    const warga2 = await userBaru();
    const simpan = vi.fn(simpanFotoLaporan);
    const r = await prosesKirimLaporan(
      warga2,
      masukan({ lat: -7.61, lng: 111.61, dukungAduanId: a.id }),
      { ...deps(async () => ok({ relevan: false, alasanTolak: "Bukan fasilitas umum." })), simpanFoto: simpan },
    );
    expect(r).toEqual({ ok: false, pesan: "Bukan fasilitas umum." });
    expect(await adaDiStorage(await simpan.mock.results[0].value)).toBe(false);
    const r2 = await kirim(warga2, { lat: -7.61, lng: 111.61, dukungAduanId: a.id }, async () => ok({ relevan: false, alasanTolak: null }));
    expect(r2).toEqual({ ok: false, pesan: "Foto tidak menunjukkan kerusakan fasilitas umum." });
  });

  it("dukung dengan dariAi dan AI tidak tersedia: dukungan tetap diproses", async () => {
    const awal = await kirim(sesi, { lat: -7.62, lng: 111.62 }, async () => ok());
    if (!awal.ok) throw new Error();
    const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, awal.aduanKode!));
    const warga2 = await userBaru();
    const r = await kirim(warga2, { lat: -7.62, lng: 111.62, dukungAduanId: a.id }, async () => tidakTersedia);
    expect(r).toMatchObject({ ok: true, aduanKode: awal.aduanKode, menungguAi: false });
  });

  it("dukung tanpa kategoriKode dan keparahan: diterima", async () => {
    const awal = await kirim(sesi, { lat: -7.63, lng: 111.63 }, async () => ok());
    if (!awal.ok) throw new Error();
    const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, awal.aduanKode!));
    const warga2 = await userBaru();
    const r = await kirim(
      warga2,
      { lat: -7.63, lng: 111.63, dukungAduanId: a.id, kategoriKode: "", keparahan: 0, dariAi: false },
      async () => ok(),
    );
    expect(r).toMatchObject({ ok: true, aduanKode: awal.aduanKode });
  });

  it("dukung menyimpan keparahan dan jenis kerusakan isian pelapor", async () => {
    const pelapor1 = await userBaru(); // akun sendiri agar tidak kena batas 10 laporan/jam milik `sesi`
    const awal = await kirim(pelapor1, { lat: -7.64, lng: 111.64 }, async () => ok());
    if (!awal.ok) throw new Error();
    const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, awal.aduanKode!));
    const warga2 = await userBaru();
    const r = await kirim(
      warga2,
      { lat: -7.64, lng: 111.64, dukungAduanId: a.id, keparahan: 4, jenisKerusakan: "Jalan Berlubang", dariAi: false },
      async () => ok(),
    );
    if (!r.ok) throw new Error(r.pesan);
    const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, r.laporanKode));
    expect(l.keparahan).toBe(4);
    expect(l.hasilAi).toEqual({ sumber: "pelapor", jenisKerusakan: "Jalan Berlubang" });
  });

  it("dukung dengan keparahan tidak sah dan tanpa jenis: keduanya kosong", async () => {
    const pelapor1 = await userBaru(); // akun sendiri agar tidak kena batas 10 laporan/jam milik `sesi`
    const awal = await kirim(pelapor1, { lat: -7.65, lng: 111.65 }, async () => ok());
    if (!awal.ok) throw new Error();
    const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, awal.aduanKode!));
    const warga2 = await userBaru();
    const r = await kirim(
      warga2,
      { lat: -7.65, lng: 111.65, dukungAduanId: a.id, keparahan: 9, jenisKerusakan: null, dariAi: false },
      async () => ok(),
    );
    if (!r.ok) throw new Error(r.pesan);
    const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, r.laporanKode));
    expect(l.keparahan).toBeNull();
    expect(l.hasilAi).toBeNull();
  });

  it("simpanFoto gagal: pesan khusus", async () => {
    const r = await prosesKirimLaporan(sesi, masukan(), {
      ...deps(async () => ok()),
      simpanFoto: async () => {
        throw new Error("storage mati");
      },
    });
    expect(r).toEqual({ ok: false, pesan: "Gagal menyimpan foto. Coba lagi." });
  });

  it("hapusFoto gagal saat dukungan ditolak: pesan asli tetap dikembalikan", async () => {
    const awal = await kirim(sesi, { lat: -7.64, lng: 111.64 }, async () => ok());
    if (!awal.ok) throw new Error();
    await testDb.update(aduan).set({ status: "ditolak" }).where(eq(aduan.kode, awal.aduanKode!));
    const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, awal.aduanKode!));
    const warga2 = await userBaru();
    const r = await prosesKirimLaporan(warga2, masukan({ lat: -7.64, lng: 111.64, dukungAduanId: a.id }), {
      ...deps(async () => ok()),
      hapusFoto: async () => {
        throw new Error("hapus gagal");
      },
    });
    expect(r).toEqual({ ok: false, pesan: "Aduan ini sudah tidak menerima dukungan." });
  });

  it("anti-spam: laporan ke-11 dalam 60 menit ditolak", async () => {
    const w = await userBaru();
    for (let i = 0; i < 10; i++) {
      const r = await buatLaporanBaru(w, {
        fotoPath: "uji/spam.jpg",
        titik: JAUH,
        alamat: null,
        deskripsi: "Lubang besar di jalan",
        kategoriKode: "jalan_jembatan",
        keparahan: 3,
        hasilAi: null,
      });
      kodeLaporan.push(r.laporanKode);
    }
    const analisis = vi.fn(async () => ok());
    const r = await kirim(w, {}, analisis);
    expect(r).toEqual({ ok: false, pesan: "Batas 10 laporan per jam tercapai. Coba lagi nanti." });
    expect(analisis).not.toHaveBeenCalled();
  });

  it("pesan validasi setiap field dan foto", async () => {
    const analisis = vi.fn(async () => ok());
    const cek = async (o: Record<string, unknown>) => (await prosesKirimLaporan(sesi, masukan(o), deps(analisis)));
    expect(await cek({ lat: 91 })).toEqual({ ok: false, pesan: "Lokasi tidak valid." });
    expect(await cek({ lng: -181 })).toEqual({ ok: false, pesan: "Lokasi tidak valid." });
    expect(await cek({ lat: Number.NaN })).toEqual({ ok: false, pesan: "Lokasi tidak valid." });
    expect(await cek({ deskripsi: "pendek" })).toEqual({ ok: false, pesan: "Deskripsi 10–500 karakter." });
    expect(await cek({ deskripsi: "x".repeat(501) })).toEqual({ ok: false, pesan: "Deskripsi 10–500 karakter." });
    expect(await cek({ kategoriKode: "bukan" })).toEqual({ ok: false, pesan: "Kategori tidak dikenal." });
    expect(await cek({ keparahan: 6 })).toEqual({ ok: false, pesan: "Keparahan harus 1–5." });
    expect(await cek({ keparahan: 2.5 })).toEqual({ ok: false, pesan: "Keparahan harus 1–5." });
    expect(await cek({ dukungAduanId: "bukan-uuid" })).toEqual({ ok: false, pesan: "Aduan yang dipilih tidak valid." });
    expect(await cek({ foto: null })).toEqual({ ok: false, pesan: "Foto wajib diunggah." });
    expect(
      await cek({ foto: new File([new Uint8Array([1, 2, 3, 4])], "x.jpg", { type: "image/jpeg" }) }),
    ).toEqual({ ok: false, pesan: "Foto harus berformat JPEG atau WebP." });
    expect(analisis).not.toHaveBeenCalled();
  });
});

describe("prosesLaporanMenungguAi dan cron", () => {
  let kodeMenunggu: string;
  beforeAll(async () => {
    const r = await kirimMenunggu(sesi, { lat: -7.8, lng: 111.8 });
    if (!r.ok) throw new Error(r.pesan);
    kodeMenunggu = r.laporanKode;
  });
  afterAll(async () => {
    await bersihkan();
    vi.unstubAllEnvs();
    await closeTestDb();
  });

  it("unduhFotoLaporan membaca foto dari bucket", async () => {
    const l = await fotoLaporan(kodeMenunggu);
    const foto = await unduhFotoLaporan(l.fotoPath!);
    expect(foto.mimeType).toBe("image/jpeg");
    expect(foto.data.length).toBe(JPEG.length);
  });

  it("kuota: tertunda >= 1 dan laporan tidak berubah", async () => {
    const analisis = vi.fn(async () => tidakTersedia);
    const r = await prosesLaporanMenungguAi(50, { analisis, unduhFoto: unduhFotoLaporan });
    expect(r.tertunda).toBeGreaterThanOrEqual(1);
    expect(r.jadiAduan).toBe(0);
    expect(analisis).toHaveBeenCalledTimes(1); // berhenti di yang pertama
    expect((await fotoLaporan(kodeMenunggu)).statusLaporan).toBe("menunggu_ai");
  });

  it("run yang tumpang tindih dilewati tanpa memanggil AI", async () => {
    let lepas!: () => void;
    const tahan = new Promise<HasilAnalisis>((res) => (lepas = () => res(tidakTersedia)));
    const pertama = prosesLaporanMenungguAi(50, { analisis: () => tahan, unduhFoto: unduhFotoLaporan });
    await new Promise((r) => setTimeout(r, 500));
    const analisis2 = vi.fn(async () => tidakTersedia);
    const kedua = await prosesLaporanMenungguAi(50, { analisis: analisis2, unduhFoto: unduhFotoLaporan });
    expect(kedua).toEqual({ diproses: 0, jadiAduan: 0, ditolak: 0, tertunda: 0, gagal: 0 });
    expect(analisis2).not.toHaveBeenCalled();
    lepas();
    await pertama;
  });

  it("AI ok mengubah laporan tertunda menjadi aduan", async () => {
    const r = await prosesLaporanMenungguAi(50, {
      analisis: async () => ok(),
      unduhFoto: unduhFotoLaporan,
    });
    expect(r.jadiAduan).toBeGreaterThanOrEqual(1);
    const l = await fotoLaporan(kodeMenunggu);
    expect(l.statusLaporan).toBe("jadi_aduan");
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, l.aduanId!));
    kodeAduan.push(a.kode);
  });

  it("AI relevan false tanpa alasan: laporan ditolak dengan alasan bawaan", async () => {
    const r0 = await kirimMenunggu(sesi, { lat: -7.9, lng: 111.9 });
    if (!r0.ok) throw new Error();
    const r = await prosesLaporanMenungguAi(50, {
      analisis: async () => ok({ relevan: false, alasanTolak: null }),
      unduhFoto: unduhFotoLaporan,
    });
    expect(r.ditolak).toBeGreaterThanOrEqual(1);
    const l = await fotoLaporan(r0.laporanKode);
    expect(l).toMatchObject({
      statusLaporan: "ditolak",
      alasanTolak: "Foto tidak menunjukkan kerusakan fasilitas umum.",
    });
  });

  it("foto hilang ditolak, laporan baik tetap jadi aduan, error lain dihitung gagal", async () => {
    // Bersihkan antrean sisa lebih dulu supaya urutan deterministik.
    await prosesLaporanMenungguAi(50, { analisis: async () => ok(), unduhFoto: unduhFotoLaporan });
    const buruk = await kirimMenunggu(sesi, { lat: -8.1, lng: 112.1 });
    if (!buruk.ok) throw new Error();
    const baik = await kirimMenunggu(sesi, { lat: -8.2, lng: 112.2 });
    if (!baik.ok) throw new Error();
    const lb = await fotoLaporan(buruk.laporanKode);
    await createAdminClient().storage.from("laporan").remove([lb.fotoPath!]);
    const r = await prosesLaporanMenungguAi(50, { analisis: async () => ok(), unduhFoto: unduhFotoLaporan });
    expect(r).toEqual({ diproses: 2, jadiAduan: 1, ditolak: 1, tertunda: 0, gagal: 0 });
    expect(await fotoLaporan(buruk.laporanKode)).toMatchObject({
      statusLaporan: "ditolak",
      alasanTolak: "Foto laporan tidak dapat dibaca.",
    });
    const lbaik = await fotoLaporan(baik.laporanKode);
    expect(lbaik.statusLaporan).toBe("jadi_aduan");
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, lbaik.aduanId!));
    kodeAduan.push(a.kode);

    // Error tak terduga: dihitung gagal, loop lanjut ke item berikutnya.
    const x1 = await kirimMenunggu(sesi, { lat: -8.3, lng: 112.3 });
    const x2 = await kirimMenunggu(sesi, { lat: -8.4, lng: 112.4 });
    if (!x1.ok || !x2.ok) throw new Error();
    let n = 0;
    const r2 = await prosesLaporanMenungguAi(50, {
      analisis: async () => ok(),
      unduhFoto: async (p) => {
        if (n++ === 0) throw new Error("jaringan");
        return unduhFotoLaporan(p);
      },
    });
    expect(r2).toEqual({ diproses: 1, jadiAduan: 1, ditolak: 0, tertunda: 0, gagal: 1 });
    const [l1, l2] = await Promise.all([fotoLaporan(x1.laporanKode), fotoLaporan(x2.laporanKode)]);
    expect(l1.statusLaporan).toBe("menunggu_ai");
    expect(l2.statusLaporan).toBe("jadi_aduan");
    const [a2] = await testDb.select().from(aduan).where(eq(aduan.id, l2.aduanId!));
    kodeAduan.push(a2.kode);
  });

  it("format tidak menghentikan loop; tiga kali gagal menolak laporan", async () => {
    await prosesLaporanMenungguAi(50, { analisis: async () => ok(), unduhFoto: unduhFotoLaporan });
    const x = await kirimMenunggu(sesi, { lat: -8.51, lng: 112.51 });
    const y = await kirimMenunggu(sesi, { lat: -8.52, lng: 112.52 });
    if (!x.ok || !y.ok) throw new Error();
    const analisis = vi.fn(async (): Promise<HasilAnalisis> => ({ status: "tidak_tersedia", alasan: "format" }));
    const r1 = await prosesLaporanMenungguAi(50, { analisis, unduhFoto: unduhFotoLaporan });
    expect(analisis).toHaveBeenCalledTimes(2); // item kedua tetap diproses
    expect(r1).toMatchObject({ gagal: 2, tertunda: 0 });
    expect((await fotoLaporan(x.laporanKode)).statusLaporan).toBe("menunggu_ai");
    await prosesLaporanMenungguAi(50, { analisis, unduhFoto: unduhFotoLaporan });
    const r3 = await prosesLaporanMenungguAi(50, { analisis, unduhFoto: unduhFotoLaporan });
    expect(r3).toMatchObject({ ditolak: 2, gagal: 0 });
    expect(await fotoLaporan(x.laporanKode)).toMatchObject({
      statusLaporan: "ditolak",
      alasanTolak: "Foto tidak dapat dianalisis otomatis. Silakan kirim ulang laporan dengan foto lain.",
    });
  });

  it("jadikanAduanDariLaporan menyimpan alasan bawaan saat alasanTolak null", async () => {
    const r0 = await kirimMenunggu(sesi, { lat: -8.0, lng: 112.0 });
    if (!r0.ok) throw new Error();
    const l = await fotoLaporan(r0.laporanKode);
    await jadikanAduanDariLaporan(l.id, { ...hasilAi, relevan: false, alasanTolak: null });
    expect((await fotoLaporan(r0.laporanKode)).alasanTolak).toBe(
      "Foto tidak menunjukkan kerusakan fasilitas umum.",
    );
  });

  describe("route GET /api/cron/proses-ai", () => {
    const req = (h?: string) =>
      new Request("http://localhost/api/cron/proses-ai", { headers: h ? { authorization: h } : {} });

    it("tanpa CRON_SECRET atau kosong: 503", async () => {
      vi.stubEnv("CRON_SECRET", "");
      expect((await GET(req("Bearer "))).status).toBe(503);
      vi.stubEnv("CRON_SECRET", "   ");
      expect((await GET(req("Bearer    "))).status).toBe(503);
    });

    it("tanpa header atau salah: 401", async () => {
      vi.stubEnv("CRON_SECRET", "rahasia-uji");
      expect((await GET(req())).status).toBe(401);
      expect((await GET(req("Bearer salah"))).status).toBe(401);
    });

    it("header benar: 200 dengan bentuk JSON", async () => {
      vi.stubEnv("CRON_SECRET", "rahasia-uji");
      const res = await GET(req("Bearer rahasia-uji"));
      expect(res.status).toBe(200);
      const j = await res.json();
      expect(Object.keys(j).sort()).toEqual(["bukti", "laporan", "tanggapan"]);
      expect(Object.keys(j.tanggapan).sort()).toEqual(["diproses", "ditutup", "gagal"]);
      expect(Object.keys(j.laporan).sort()).toEqual(["diproses", "ditolak", "gagal", "jadiAduan", "tertunda"]);
      expect(Object.keys(j.bukti).sort()).toEqual(["diproses", "gagal", "perluTinjau", "selesai", "tertunda"]);
    });
  });
});
