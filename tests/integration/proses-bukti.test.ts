import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { aduan, bukti, kategori, kecamatan, laporan, opd, sengketa } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import type { HasilBandingBukti, HasilBukti } from "@/server/ai/bandingkan-bukti";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { denganKunciCronBukti, listBuktiMenungguAi } from "@/server/dal/bukti";
import { FotoTidakDapatDibacaError, type FotoValid } from "@/server/foto";
import { type DepsProsesBukti, prosesBuktiMenungguAi } from "@/server/bukti/proses-ai";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const KODE = ["ADH-PBK-001", "ADH-PBK-002", "ADH-PBK-003", "ADH-PBK-004"];
let petugasId: string;
let wargaId: string;
let opdId: string;
let kategoriId: string;
let kecamatanId: string;

const FOTO: FotoValid = { data: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]), mimeType: "image/jpeg" };
const hasilAi = (h: Partial<HasilBukti> = {}): HasilBukti => ({
  perbaikanTerlihat: true,
  keyakinan: 0.9,
  indikasiEditan: false,
  jenisIndikasi: "tidak_ada",
  catatan: "Sudah ditambal.",
  ...h,
});
const ok = async (): Promise<HasilBandingBukti> => ({ status: "ok", hasil: hasilAi() });
const kuota = async (): Promise<HasilBandingBukti> => ({ status: "tidak_tersedia", alasan: "kuota" });
const format = async (): Promise<HasilBandingBukti> => ({ status: "tidak_tersedia", alasan: "format" });

function deps(bandingkan: DepsProsesBukti["bandingkan"], ekstra: Partial<DepsProsesBukti> = {}): DepsProsesBukti {
  return {
    bandingkan: vi.fn(bandingkan),
    unduhFotoBukti: vi.fn(async () => FOTO),
    unduhFotoSebelum: vi.fn(async () => FOTO),
    ...ekstra,
  };
}

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

const id: Record<string, string> = {};
const buktiId: Record<string, string> = {};

/** Aduan `menunggu_cek_bukti` dengan satu bukti tertunda; `umurMenit` memundurkan diambil_pada. */
async function buat(kode: string, o: { umurMenit?: number; laporanUtama?: boolean; percobaan?: number } = {}) {
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode,
      kategoriId,
      keparahan: 3,
      skorPrioritas: 10,
      status: "menunggu_cek_bukti",
      opdId,
      petugasId,
      kecamatanId,
      lokasi: { x: 110.6, y: -7.6 },
    })
    .returning();
  id[kode] = a.id;
  if (o.laporanUtama !== false) {
    await testDb.insert(laporan).values({
      kode: kode.replace("ADH", "LPR"),
      aduanId: a.id,
      pelaporId: wargaId,
      peran: "utama",
      fotoPath: `uji/${kode}.jpg`,
      lokasi: { x: 110.6, y: -7.6 },
      statusLaporan: "jadi_aduan",
    });
  }
  const [b] = await testDb
    .insert(bukti)
    .values({
      aduanId: a.id,
      petugasId,
      fotoPath: `uji/${kode}-bukti.jpg`,
      lokasi: { x: 110.6, y: -7.6 },
      hasilCek: { cek: [], ai: null },
      percobaanAi: o.percobaan ?? 0,
      diambilPada: sql`now() - make_interval(mins => ${o.umurMenit ?? 10})`,
    })
    .returning();
  buktiId[kode] = b.id;
}
const bukt = async (kode: string) => (await testDb.select().from(bukti).where(eq(bukti.id, buktiId[kode])))[0];
const statusAduan = async (kode: string) =>
  (await testDb.select({ s: aduan.status }).from(aduan).where(eq(aduan.id, id[kode])))[0].s;
const sengketaAduan = (kode: string) => testDb.select().from(sengketa).where(eq(sengketa.aduanId, id[kode]));

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusAduanUji(KODE);
  petugasId = (await sesiDari(AKUN_DEMO.petugas.email)).id;
  wargaId = (await sesiDari(AKUN_DEMO.warga.email)).id;
  opdId = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!.id;
  kategoriId = (await testDb.select().from(kategori))[0].id;
  kecamatanId = (await testDb.select().from(kecamatan))[0].id;
}, 60000);
afterEach(async () => {
  await hapusAduanUji(KODE);
});
afterAll(async () => {
  await hapusAduanUji(KODE);
  await closeTestDb();
});

describe("prosesBuktiMenungguAi", () => {
  it("bukti tertunda lolos: selesai", async () => {
    await buat(KODE[0]);
    const d = deps(ok);
    const r = await prosesBuktiMenungguAi(50, d);
    expect(r).toEqual({ diproses: 1, selesai: 1, perluTinjau: 0, tertunda: 0, gagal: 0 });
    expect(d.unduhFotoBukti).toHaveBeenCalledWith(`uji/${KODE[0]}-bukti.jpg`);
    expect(d.unduhFotoSebelum).toHaveBeenCalledWith(`uji/${KODE[0]}.jpg`);
    expect((await bukt(KODE[0])).keputusan).toBe("lolos");
    expect(await statusAduan(KODE[0])).toBe("selesai");
  });

  it("AI ragu: perlu tinjau + sengketa", async () => {
    await buat(KODE[0]);
    const r = await prosesBuktiMenungguAi(50, deps(async () => ({ status: "ok", hasil: hasilAi({ keyakinan: 0.3 }) })));
    expect(r).toEqual({ diproses: 1, selesai: 0, perluTinjau: 1, tertunda: 0, gagal: 0 });
    expect(await statusAduan(KODE[0])).toBe("perlu_tinjau_bukti");
    expect(await sengketaAduan(KODE[0])).toHaveLength(1);
  });

  it("kuota: tertunda, berhenti di item pertama, percobaan tidak naik", async () => {
    await buat(KODE[0]);
    await buat(KODE[1]);
    const d = deps(kuota);
    const r = await prosesBuktiMenungguAi(50, d);
    expect(r).toEqual({ diproses: 0, selesai: 0, perluTinjau: 0, tertunda: 1, gagal: 0 });
    expect(d.bandingkan).toHaveBeenCalledTimes(1);
    expect((await bukt(KODE[0])).percobaanAi + (await bukt(KODE[1])).percobaanAi).toBe(0);
    expect(await statusAduan(KODE[0])).toBe("menunggu_cek_bukti");
  });

  it("percobaan_ai >= 3: langsung gagalAi tanpa AI, tetap diproses walau item awal kena kuota", async () => {
    await buat(KODE[0]);
    await buat(KODE[1], { percobaan: 3 });
    const d = deps(kuota);
    const r = await prosesBuktiMenungguAi(50, d);
    expect(r).toEqual({ diproses: 1, selesai: 0, perluTinjau: 1, tertunda: 1, gagal: 0 });
    expect(d.bandingkan).toHaveBeenCalledTimes(1);
    expect((await bukt(KODE[1])).keputusan).toBe("perlu_tinjau");
    expect(await statusAduan(KODE[1])).toBe("perlu_tinjau_bukti");
    expect((await bukt(KODE[0])).keputusan).toBeNull();
  });

  it("percobaan_ai >= 3 tetap terjangkau saat limit habis oleh item lain", async () => {
    await buat(KODE[0]);
    await buat(KODE[1], { percobaan: 3 });
    const d = deps(kuota);
    await prosesBuktiMenungguAi(1, d);
    expect((await bukt(KODE[1])).keputusan).toBe("perlu_tinjau");
  });

  it("menunggu AI lebih dari 30 menit: langsung ke admin walau AI terus kena kuota", async () => {
    await buat(KODE[0], { umurMenit: 31 });
    await buat(KODE[1], { umurMenit: 10 });
    const d = deps(kuota);
    const r = await prosesBuktiMenungguAi(50, d);
    expect(r).toEqual({ diproses: 1, selesai: 0, perluTinjau: 1, tertunda: 1, gagal: 0 });
    expect((await bukt(KODE[0])).keputusan).toBe("perlu_tinjau");
    expect(await statusAduan(KODE[0])).toBe("perlu_tinjau_bukti");
    expect((await sengketaAduan(KODE[0])).map((s) => [s.jenis, s.alasan])).toEqual([
      ["bukti_ragu", "Analisis AI belum tersedia setelah 30 menit; perlu ditinjau admin."],
    ]);
    expect((await bukt(KODE[1])).keputusan).toBeNull();
  });

  it("waktu_habis terus-menerus: setelah 30 menit tetap sampai ke admin", async () => {
    await buat(KODE[0], { umurMenit: 45 });
    const d = deps(async () => ({ status: "tidak_tersedia", alasan: "waktu_habis" }));
    await prosesBuktiMenungguAi(50, d);
    expect(d.bandingkan).not.toHaveBeenCalled();
    expect(await statusAduan(KODE[0])).toBe("perlu_tinjau_bukti");
  });

  it("tanpa_kunci juga berhenti tanpa menaikkan percobaan", async () => {
    await buat(KODE[0]);
    const r = await prosesBuktiMenungguAi(50, deps(async () => ({ status: "tidak_tersedia", alasan: "tanpa_kunci" })));
    expect(r.tertunda).toBe(1);
    expect((await bukt(KODE[0])).percobaanAi).toBe(0);
  });

  it("format 3 kali: percobaan naik, ke-3 perlu tinjau + sengketa dengan alasan persis", async () => {
    await buat(KODE[0]);
    for (const n of [1, 2]) {
      const r = await prosesBuktiMenungguAi(50, deps(format));
      expect(r).toEqual({ diproses: 0, selesai: 0, perluTinjau: 0, tertunda: 0, gagal: 1 });
      expect((await bukt(KODE[0])).percobaanAi).toBe(n);
      expect(await statusAduan(KODE[0])).toBe("menunggu_cek_bukti");
    }
    const r = await prosesBuktiMenungguAi(50, deps(format));
    expect(r).toEqual({ diproses: 1, selesai: 0, perluTinjau: 1, tertunda: 0, gagal: 0 });
    expect((await bukt(KODE[0])).keputusan).toBe("perlu_tinjau");
    expect(await statusAduan(KODE[0])).toBe("perlu_tinjau_bukti");
    expect((await sengketaAduan(KODE[0])).map((s) => [s.jenis, s.alasan])).toEqual([
      ["bukti_ragu", "Analisis AI gagal 3 kali; perlu ditinjau admin."],
    ]);
  });

  it("bukti yang lebih muda dari 2 menit dilewati (race dengan kirim inline)", async () => {
    await buat(KODE[0], { umurMenit: 1 });
    const d = deps(ok);
    expect(await prosesBuktiMenungguAi(50, d)).toEqual({ diproses: 0, selesai: 0, perluTinjau: 0, tertunda: 0, gagal: 0 });
    expect(d.bandingkan).not.toHaveBeenCalled();
    expect(await listBuktiMenungguAi(50)).toEqual([]);
  });

  it("urutan: percobaan_ai terkecil dulu, lalu diambil_pada terlama", async () => {
    await buat(KODE[0], { umurMenit: 30, percobaan: 1 });
    await buat(KODE[1], { umurMenit: 5 });
    await buat(KODE[2], { umurMenit: 20 });
    const l = await listBuktiMenungguAi(50);
    expect(l.map((x) => x.id)).toEqual([buktiId[KODE[2]], buktiId[KODE[1]], buktiId[KODE[0]]]);
  });

  it("foto bukti hilang: dihitung gagal, item lain tetap diproses", async () => {
    await buat(KODE[0], { umurMenit: 25 });
    await buat(KODE[1], { umurMenit: 20 });
    const d = deps(ok, {
      unduhFotoBukti: vi.fn(async (p: string) => {
        if (p.includes(KODE[0])) throw new FotoTidakDapatDibacaError("hilang");
        return FOTO;
      }),
    });
    const r = await prosesBuktiMenungguAi(50, d);
    expect(r).toEqual({ diproses: 1, selesai: 1, perluTinjau: 0, tertunda: 0, gagal: 1 });
    expect((await bukt(KODE[0])).percobaanAi).toBe(1);
    expect(await statusAduan(KODE[1])).toBe("selesai");
  });

  it("error tak terduga pada satu item tidak menahan item lain", async () => {
    await buat(KODE[0], { umurMenit: 25 });
    await buat(KODE[1], { umurMenit: 20 });
    const d = deps(ok, {
      unduhFotoSebelum: vi.fn(async (p: string) => {
        if (p.includes(KODE[0])) throw new Error("storage mati");
        return FOTO;
      }),
    });
    const r = await prosesBuktiMenungguAi(50, d);
    expect(r).toMatchObject({ selesai: 1, gagal: 1 });
    expect((await bukt(KODE[0])).percobaanAi).toBe(1);
  });

  it("foto sebelum hilang atau tidak ada laporan: tanpaFotoSebelum, perlu tinjau", async () => {
    await buat(KODE[0], { umurMenit: 30 });
    await buat(KODE[1], { umurMenit: 20, laporanUtama: false });
    const d = deps(ok, {
      unduhFotoSebelum: vi.fn(async () => {
        throw new FotoTidakDapatDibacaError("hilang");
      }),
    });
    const r = await prosesBuktiMenungguAi(50, d);
    expect(r).toEqual({ diproses: 2, selesai: 0, perluTinjau: 2, tertunda: 0, gagal: 0 });
    expect(d.bandingkan).not.toHaveBeenCalled();
    expect((await sengketaAduan(KODE[1])).map((s) => s.alasan)).toEqual([
      "Foto sebelum tidak tersedia untuk dibandingkan.",
    ]);
  });

  it("run yang tumpang tindih dilewati tanpa memanggil AI", async () => {
    await buat(KODE[0]);
    const d = deps(ok);
    let r: Awaited<ReturnType<typeof prosesBuktiMenungguAi>> | undefined;
    await denganKunciCronBukti(async () => {
      r = await prosesBuktiMenungguAi(50, d);
    });
    expect(r).toEqual({ diproses: 0, selesai: 0, perluTinjau: 0, tertunda: 0, gagal: 0 });
    expect(d.bandingkan).not.toHaveBeenCalled();
  });
});
