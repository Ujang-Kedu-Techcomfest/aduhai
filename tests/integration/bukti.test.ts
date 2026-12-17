import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { and, eq, gte } from "drizzle-orm";
import { aduan, bukti, kategori, kecamatan, laporan, opd, riwayatStatus, sengketa } from "@/db/schema";
import { createAdminClient } from "@/lib/supabase/admin";
import type { HasilBandingBukti, HasilBukti } from "@/server/ai/bandingkan-bukti";
import { type DepsKirimBukti, prosesKirimBukti } from "@/server/bukti/kirim";
import { putuskanBukti } from "@/server/dal/bukti";
import { FotoTidakDapatDibacaError } from "@/server/foto";
import { type FotoValid, hapusFoto, simpanFoto } from "@/server/foto";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { cekAwalBukti } from "@/server/bukti/kirim";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const K = {
  ok: "ADH-UBK-001",
  cek: "ADH-UBK-002",
  lolos: "ADH-UBK-003",
  ragu: "ADH-UBK-004",
  layar: "ADH-UBK-005",
  mati: "ADH-UBK-006",
  sistem: "ADH-UBK-007",
  serempak: "ADH-UBK-008",
  tanpa: "ADH-UBK-009",
  spam: "ADH-UBK-010",
  ulang: "ADH-UBK-011",
  baca: "ADH-UBK-012",
  galat: "ADH-UBK-013",
  balap: "ADH-UBK-014",
};
const id: Record<string, string> = {};
let petDpu: SesiPengguna;
let petDishub: SesiPengguna;

const LNG = 110.6;
const LAT = -7.6;
// 1 derajat lintang ~ 111.2 km: 0.00005 ~ 5.6 m, 0.00126 ~ 140 m.
const DEKAT = { lat: LAT + 0.00005, lng: LNG };
const JAUH = { lat: LAT + 0.00126, lng: LNG };

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

const fotoTersimpan: string[] = [];

afterAll(async () => {
  if (fotoTersimpan.length) await createAdminClient().storage.from("bukti").remove(fotoTersimpan);
  await hapusAduanUji(Object.values(K));
  await closeTestDb();
});

describe("cekAwalBukti", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    await hapusAduanUji(Object.values(K));
    petDpu = await sesiDari(AKUN_DEMO.petugas.email);
    petDishub = await sesiDari("petugas.dishub@demo.aduhai.id");
    const opdDpu = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!;
    const kat = (await testDb.select().from(kategori))[0];
    const kec = (await testDb.select().from(kecamatan))[0];
    for (const [kode, status] of [[K.ok, "dikerjakan"], [K.cek, "menunggu_cek_bukti"]] as const) {
      const [a] = await testDb
        .insert(aduan)
        .values({
          kode,
          kategoriId: kat.id,
          keparahan: 3,
          skorPrioritas: 10,
          status,
          opdId: opdDpu.id,
          petugasId: petDpu.id,
          kecamatanId: kec.id,
          lokasi: { x: LNG, y: LAT },
        })
        .returning();
      id[kode] = a.id;
    }
  }, 60000);

  const masuk = (aduanId: string, titik: { lat: number; lng: number }, mobile = true, akurasiM = 8) => ({
    aduanId,
    foto: null,
    lat: titik.lat,
    lng: titik.lng,
    akurasiM,
    mobile,
  });

  it("titik ~6 m: semua cek lolos, nilai jarak nyata", async () => {
    const h = await cekAwalBukti(petDpu, masuk(id[K.ok], DEKAT));
    expect(h.ok).toBe(true);
    if (!h.ok) return;
    expect(h.lolos).toBe(true);
    expect(h.cek.map((c) => c.kode)).toEqual(["perangkat", "akurasi", "lokasi", "waktu"]);
    expect(h.cek[2].pesan).toMatch(/^[4-7] m dari titik aduan \(maks\. 30 m\)$/);
  });

  it("titik ~140 m: lokasi gagal, cek lain tetap dievaluasi", async () => {
    const h = await cekAwalBukti(petDpu, masuk(id[K.ok], JAUH, true, 70));
    expect(h.ok).toBe(true);
    if (!h.ok) return;
    expect(h.lolos).toBe(false);
    expect(h.cek.map((c) => c.lolos)).toEqual([true, false, false, true]);
    expect(h.cek[2].pesan).toMatch(/^Lokasi foto 1[34]\d m dari titik aduan \(maksimal 30 m\)\./);
  });

  it("bukan perangkat mobile gagal", async () => {
    const h = await cekAwalBukti(petDpu, masuk(id[K.ok], DEKAT, false));
    expect(h.ok && h.lolos).toBe(false);
  });

  it("tidak menyimpan apa pun", async () => {
    const sebelum = await testDb.select().from(bukti);
    await cekAwalBukti(petDpu, masuk(id[K.ok], DEKAT));
    expect((await testDb.select().from(bukti)).length).toBe(sebelum.length);
  });

  it("bukan petugas pemilik: ok false", async () => {
    expect(await cekAwalBukti(petDishub, masuk(id[K.ok], DEKAT))).toEqual({
      ok: false,
      pesan: "Tugas ini tidak dapat menerima bukti.",
    });
  });

  it("status menunggu_cek_bukti atau id tidak ada: ok false", async () => {
    expect((await cekAwalBukti(petDpu, masuk(id[K.cek], DEKAT))).ok).toBe(false);
    expect((await cekAwalBukti(petDpu, masuk("00000000-0000-4000-8000-000000000000", DEKAT))).ok).toBe(false);
  });

  it("foto diberikan tapi tidak valid: pesan validasiFoto", async () => {
    const png = new File([new Uint8Array([1, 2, 3, 4])], "x.png", { type: "image/png" });
    const h = await cekAwalBukti(petDpu, { ...masuk(id[K.ok], DEKAT), foto: png });
    expect(h).toEqual({ ok: false, pesan: "Foto harus berformat JPEG atau WebP." });
  });
});

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const fotoFile = () => new File([JPEG], "b.jpg", { type: "image/jpeg" });
const FOTO_SEBELUM: FotoValid = { data: JPEG, mimeType: "image/jpeg" };

const hasilAi = (h: Partial<HasilBukti> = {}): HasilBukti => ({
  perbaikanTerlihat: true,
  keyakinan: 0.9,
  indikasiEditan: false,
  jenisIndikasi: "tidak_ada",
  catatan: "Lubang sudah ditambal rapi.",
  ...h,
});
const ok = (h?: Partial<HasilBukti>) => async (): Promise<HasilBandingBukti> => ({ status: "ok", hasil: hasilAi(h) });
const mati = async (): Promise<HasilBandingBukti> => ({ status: "tidak_tersedia", alasan: "kuota" });

function deps(bandingkan: DepsKirimBukti["bandingkan"], ekstra: Partial<DepsKirimBukti> = {}): DepsKirimBukti {
  return {
    bandingkan: vi.fn(bandingkan),
    simpanFoto: vi.fn(async (f: FotoValid) => {
      const path = await simpanFoto("bukti", f);
      fotoTersimpan.push(path);
      return path;
    }),
    hapusFoto: vi.fn((path: string) => hapusFoto("bukti", path)),
    unduhFotoSebelum: vi.fn(async () => FOTO_SEBELUM),
    ...ekstra,
  };
}

describe("prosesKirimBukti dan putuskanBukti", () => {
  const KIRIM = [K.lolos, K.ragu, K.layar, K.mati, K.sistem, K.serempak, K.tanpa, K.spam, K.ulang, K.baca, K.galat, K.balap];
  let wargaId: string;

  beforeAll(async () => {
    await hapusAduanUji(KIRIM);
    petDpu ??= await sesiDari(AKUN_DEMO.petugas.email);
    petDishub ??= await sesiDari("petugas.dishub@demo.aduhai.id");
    wargaId = (await sesiDari(AKUN_DEMO.warga.email)).id;
    const opdDpu = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!;
    const kat = (await testDb.select().from(kategori))[0];
    const kec = (await testDb.select().from(kecamatan))[0];
    for (const kode of KIRIM) {
      const [a] = await testDb
        .insert(aduan)
        .values({
          kode,
          kategoriId: kat.id,
          keparahan: 3,
          skorPrioritas: 10,
          status: kode === K.ulang ? "foto_ulang" : "dikerjakan",
          opdId: opdDpu.id,
          petugasId: petDpu.id,
          kecamatanId: kec.id,
          lokasi: { x: LNG, y: LAT },
        })
        .returning();
      id[kode] = a.id;
      if (kode !== K.tanpa) {
        await testDb.insert(laporan).values({
          kode: kode.replace("ADH", "LPR"),
          aduanId: a.id,
          pelaporId: wargaId,
          peran: "utama",
          fotoPath: `uji/${kode}.jpg`,
          lokasi: { x: LNG, y: LAT },
          statusLaporan: "jadi_aduan",
        });
      }
    }
  }, 60000);

  const masuk = (aduanId: string, lain: Record<string, unknown> = {}) => ({
    aduanId,
    foto: fotoFile(),
    lat: DEKAT.lat,
    lng: DEKAT.lng,
    akurasiM: 8,
    mobile: true,
    ...lain,
  });
  const statusAduan = async (kode: string) =>
    (await testDb.select({ s: aduan.status }).from(aduan).where(eq(aduan.id, id[kode])))[0].s;
  const buktiAduan = (kode: string) => testDb.select().from(bukti).where(eq(bukti.aduanId, id[kode]));
  const sengketaAduan = (kode: string) => testDb.select().from(sengketa).where(eq(sengketa.aduanId, id[kode]));

  it("lolos: bukti tersimpan, aduan selesai oleh sistem (riwayat oleh null)", async () => {
    const d = deps(ok());
    const h = await prosesKirimBukti(petDpu, masuk(id[K.lolos], { catatan: "  Sudah ditambal  " }), d);
    expect(h.ok).toBe(true);
    if (!h.ok) return;
    expect(h.keputusan).toBe("lolos");
    expect(h.ai).toEqual(hasilAi());
    expect(h.cek.map((c) => c.lolos)).toEqual([true, true, true, true]);
    expect(d.unduhFotoSebelum).toHaveBeenCalledWith(`uji/${K.lolos}.jpg`);
    expect(await statusAduan(K.lolos)).toBe("selesai");
    const [b] = await buktiAduan(K.lolos);
    expect(b.keputusan).toBe("lolos");
    expect(b.catatan).toBe("Sudah ditambal");
    expect(b.petugasId).toBe(petDpu.id);
    expect(b.akurasiM).toBe(8);
    expect(b.jarakM).toBeGreaterThan(3);
    expect(b.jarakM).toBeLessThan(8);
    expect(b.hasilCek).toEqual({ cek: h.cek, ai: hasilAi() });
    const riwayat = await testDb
      .select()
      .from(riwayatStatus)
      .where(eq(riwayatStatus.aduanId, id[K.lolos]))
      .orderBy(riwayatStatus.dibuatPada);
    expect(riwayat.map((r) => [r.dari, r.ke, r.oleh])).toEqual([
      ["dikerjakan", "menunggu_cek_bukti", petDpu.id],
      ["menunggu_cek_bukti", "selesai", null],
    ]);
    expect(await sengketaAduan(K.lolos)).toEqual([]);
  });

  it("ragu (keyakinan 0,5): perlu_tinjau_bukti + sengketa bukti_ragu dengan catatan AI", async () => {
    const h = await prosesKirimBukti(
      petDpu,
      masuk(id[K.ragu]),
      deps(ok({ keyakinan: 0.5, catatan: "Tambalan kurang terlihat jelas." })),
    );
    expect(h.ok && h.keputusan).toBe("perlu_tinjau");
    expect(await statusAduan(K.ragu)).toBe("perlu_tinjau_bukti");
    expect((await buktiAduan(K.ragu))[0].keputusan).toBe("perlu_tinjau");
    const s = await sengketaAduan(K.ragu);
    expect(s.map((x) => [x.jenis, x.status, x.alasan])).toEqual([
      ["bukti_ragu", "terbuka", "Tambalan kurang terlihat jelas."],
    ]);
  });

  it("indikasi foto_layar keyakinan 0,99: perlu_tinjau_bukti, alasan indikasi", async () => {
    const h = await prosesKirimBukti(
      petDpu,
      masuk(id[K.layar]),
      deps(ok({ keyakinan: 0.99, indikasiEditan: true, jenisIndikasi: "foto_layar" })),
    );
    expect(h.ok && h.keputusan).toBe("perlu_tinjau");
    expect(await statusAduan(K.layar)).toBe("perlu_tinjau_bukti");
    expect((await sengketaAduan(K.layar)).map((x) => x.alasan)).toEqual(["Indikasi foto layar pada foto bukti."]);
  });

  it("AI tidak tersedia: tetap menunggu_cek_bukti, keputusan bukti null", async () => {
    const h = await prosesKirimBukti(petDpu, masuk(id[K.mati]), deps(mati));
    expect(h).toMatchObject({ ok: true, keputusan: "menunggu_ai", ai: null });
    expect(await statusAduan(K.mati)).toBe("menunggu_cek_bukti");
    const [b] = await buktiAduan(K.mati);
    expect(b.keputusan).toBeNull();
    expect(await sengketaAduan(K.mati)).toEqual([]);
  });

  it("foto sebelum tidak ada: AI tidak dipanggil, perlu tinjau", async () => {
    const d = deps(ok());
    const h = await prosesKirimBukti(petDpu, masuk(id[K.tanpa]), d);
    expect(h).toMatchObject({ ok: true, keputusan: "perlu_tinjau", ai: null });
    expect(d.bandingkan).not.toHaveBeenCalled();
    expect(d.unduhFotoSebelum).not.toHaveBeenCalled();
    expect(await statusAduan(K.tanpa)).toBe("perlu_tinjau_bukti");
    expect((await sengketaAduan(K.tanpa)).map((x) => x.alasan)).toEqual([
      "Foto sebelum tidak tersedia untuk dibandingkan.",
    ]);
  });

  it("foto sebelum ada tapi tidak terbaca: tanpaFotoSebelum, perlu tinjau", async () => {
    const d = deps(ok(), {
      unduhFotoSebelum: vi.fn(async () => {
        throw new FotoTidakDapatDibacaError("rusak");
      }),
    });
    const h = await prosesKirimBukti(petDpu, masuk(id[K.baca]), d);
    expect(h).toMatchObject({ ok: true, keputusan: "perlu_tinjau", ai: null });
    expect(d.bandingkan).not.toHaveBeenCalled();
    expect(await statusAduan(K.baca)).toBe("perlu_tinjau_bukti");
    expect((await sengketaAduan(K.baca)).map((x) => x.alasan)).toEqual([
      "Foto sebelum tidak tersedia untuk dibandingkan.",
    ]);
  });

  it("error tak terduga setelah bukti tercatat: menunggu_ai, keputusan bukti null", async () => {
    // Status aduan diubah di tengah AI, sehingga putuskanBukti melempar TransisiTidakSahError.
    const d = deps(async () => {
      await testDb.update(aduan).set({ status: "dikerjakan" }).where(eq(aduan.id, id[K.galat]));
      return { status: "ok", hasil: hasilAi() };
    });
    const h = await prosesKirimBukti(petDpu, masuk(id[K.galat]), d);
    expect(h).toMatchObject({ ok: true, keputusan: "menunggu_ai", ai: null });
    const [b] = await buktiAduan(K.galat);
    expect(b.keputusan).toBeNull();
  });

  it("keputusan sudah diambil pihak lain saat AI berjalan: kembalikan keputusan dan AI tersimpan", async () => {
    const d = deps(async () => {
      const [b] = await buktiAduan(K.balap);
      await putuskanBukti(b.id, { hasil: hasilAi({ keyakinan: 0.2, catatan: "Pihak lain." }) });
      return { status: "ok", hasil: hasilAi() }; // hasil ini tidak boleh bocor ke jawaban
    });
    const h = await prosesKirimBukti(petDpu, masuk(id[K.balap]), d);
    expect(h).toMatchObject({ ok: true, keputusan: "perlu_tinjau", ai: hasilAi({ keyakinan: 0.2, catatan: "Pihak lain." }) });
    expect(await statusAduan(K.balap)).toBe("perlu_tinjau_bukti");
  });

  it("putuskanBukti: bukti tidak ada memberi error jelas", async () => {
    await expect(putuskanBukti("00000000-0000-4000-8000-000000000000", { hasil: hasilAi() })).rejects.toThrow(
      /Bukti tidak ditemukan/,
    );
  });

  it("status foto_ulang juga boleh kirim bukti", async () => {
    const h = await prosesKirimBukti(petDpu, masuk(id[K.ulang]), deps(ok()));
    expect(h.ok && h.keputusan).toBe("lolos");
    expect(await statusAduan(K.ulang)).toBe("selesai");
  });

  it("putuskanBukti idempoten: keputusan yang sudah ada tidak berubah", async () => {
    const [b] = await buktiAduan(K.lolos);
    const r = await putuskanBukti(b.id, { hasil: hasilAi({ keyakinan: 0.1 }) });
    expect(r).toEqual({ diputuskan: false, keputusan: "lolos", ai: hasilAi() });
    expect(await putuskanBukti(b.id, { tanpaFotoSebelum: true })).toEqual({ diputuskan: false, keputusan: "lolos", ai: hasilAi() });
    expect(await statusAduan(K.lolos)).toBe("selesai");
    expect(await sengketaAduan(K.lolos)).toEqual([]);
    expect(
      (await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, id[K.lolos]))).length,
    ).toBe(2);
  });

  it("putuskanBukti tidak tersedia: tidak mengubah apa pun; lalu hasil AI memutuskan", async () => {
    const [b] = await buktiAduan(K.mati);
    expect(await putuskanBukti(b.id, { tidakTersedia: true })).toEqual({ diputuskan: false, keputusan: null, ai: null });
    expect(await statusAduan(K.mati)).toBe("menunggu_cek_bukti");
    expect(await putuskanBukti(b.id, { hasil: hasilAi() })).toEqual({ diputuskan: true, keputusan: "lolos", ai: hasilAi() });
    expect(await statusAduan(K.mati)).toBe("selesai");
  });

  it("putuskanBukti serempak: hanya satu yang memutuskan", async () => {
    const [a] = await testDb
      .insert(bukti)
      .values({ aduanId: id[K.sistem], petugasId: petDpu.id, fotoPath: "uji/x.jpg", lokasi: { x: LNG, y: LAT } })
      .returning();
    await testDb.update(aduan).set({ status: "menunggu_cek_bukti" }).where(eq(aduan.id, id[K.sistem]));
    const r = await Promise.all([
      putuskanBukti(a.id, { hasil: hasilAi({ keyakinan: 0.2 }) }),
      putuskanBukti(a.id, { hasil: hasilAi({ keyakinan: 0.2 }) }),
    ]);
    expect(r.filter((x) => x.diputuskan)).toHaveLength(1);
    expect(r.every((x) => x.keputusan === "perlu_tinjau")).toBe(true);
    expect(await sengketaAduan(K.sistem)).toHaveLength(1);
    // Kembalikan untuk tes cek sistem.
    await testDb.delete(sengketa).where(eq(sengketa.aduanId, id[K.sistem]));
    await testDb.delete(bukti).where(eq(bukti.aduanId, id[K.sistem]));
    await testDb.update(aduan).set({ status: "dikerjakan" }).where(eq(aduan.id, id[K.sistem]));
  });

  describe("cek sistem gagal: tidak ada foto, bukti, atau perubahan status", () => {
    it.each([
      ["bukan mobile", { mobile: false }, "Kirim bukti hanya bisa lewat HP."],
      [
        "akurasi 72 m",
        { akurasiM: 72.4 },
        "Akurasi GPS terlalu rendah (72 m, maksimal 50 m). Tunggu sinyal GPS lebih baik lalu foto ulang.",
      ],
      ["jarak ~140 m", { lat: JAUH.lat, lng: JAUH.lng }, /^Lokasi foto 1[34]\d m dari titik aduan \(maksimal 30 m\)\./],
    ] as const)("%s", async (_n, lain, pesan) => {
      const d = deps(ok());
      const h = await prosesKirimBukti(petDpu, masuk(id[K.sistem], lain), d);
      expect(h.ok).toBe(false);
      if (h.ok) return;
      if (typeof pesan === "string") expect(h.pesan).toBe(pesan);
      else expect(h.pesan).toMatch(pesan);
      expect(h.cek).toHaveLength(4);
      expect(d.simpanFoto).not.toHaveBeenCalled();
      expect(d.bandingkan).not.toHaveBeenCalled();
      expect(await buktiAduan(K.sistem)).toEqual([]);
      expect(await statusAduan(K.sistem)).toBe("dikerjakan");
    });

    it("beberapa cek gagal: pesan cek gagal pertama", async () => {
      const h = await prosesKirimBukti(petDpu, masuk(id[K.sistem], { mobile: false, akurasiM: 90 }), deps(ok()));
      expect(h).toMatchObject({ ok: false, pesan: "Kirim bukti hanya bisa lewat HP." });
    });
  });

  it("petugas lain (OPD lain) ditolak, tanpa menyimpan", async () => {
    const d = deps(ok());
    expect(await prosesKirimBukti(petDishub, masuk(id[K.sistem]), d)).toEqual({
      ok: false,
      pesan: "Aduan tidak ditemukan atau bukan wewenang Anda.",
    });
    expect(await prosesKirimBukti(petDpu, masuk("00000000-0000-4000-8000-000000000000"), d)).toEqual({
      ok: false,
      pesan: "Aduan tidak ditemukan atau bukan wewenang Anda.",
    });
    expect(d.simpanFoto).not.toHaveBeenCalled();
    expect(await buktiAduan(K.sistem)).toEqual([]);
  });

  it("status tidak boleh (sudah selesai): pesan transisi", async () => {
    const d = deps(ok());
    expect(await prosesKirimBukti(petDpu, masuk(id[K.lolos]), d)).toEqual({
      ok: false,
      pesan: "Aksi ini tidak dapat dilakukan pada status aduan saat ini.",
    });
    expect(d.simpanFoto).not.toHaveBeenCalled();
  });

  it("validasi: catatan > 500 dan foto tidak valid ditolak tanpa menyimpan", async () => {
    const d = deps(ok());
    expect(await prosesKirimBukti(petDpu, masuk(id[K.sistem], { catatan: "a".repeat(501) }), d)).toEqual({
      ok: false,
      pesan: "Catatan maksimal 500 karakter.",
    });
    expect(
      await prosesKirimBukti(
        petDpu,
        masuk(id[K.sistem], { foto: new File([new Uint8Array([1, 2, 3, 4])], "x.png") }),
        d,
      ),
    ).toEqual({ ok: false, pesan: "Foto harus berformat JPEG atau WebP." });
    expect(d.simpanFoto).not.toHaveBeenCalled();
  });

  it("dua kiriman serempak: satu sukses, satu ditolak dan fotonya dihapus", async () => {
    let tiba = 0;
    let lepas!: () => void;
    const keduanya = new Promise<void>((r) => (lepas = r));
    const d = deps(mati, {
      simpanFoto: vi.fn(async (f: FotoValid) => {
        // Tahan sampai kedua kiriman lolos semua cek sebelum menyimpan.
        if (++tiba === 2) lepas();
        await keduanya;
        const path = await simpanFoto("bukti", f);
        fotoTersimpan.push(path);
        return path;
      }),
    });
    const [a, b] = await Promise.all([
      prosesKirimBukti(petDpu, masuk(id[K.serempak]), d),
      prosesKirimBukti(petDpu, masuk(id[K.serempak]), d),
    ]);
    const hasil = [a, b];
    expect(hasil.filter((h) => h.ok)).toHaveLength(1);
    expect(hasil.find((h) => !h.ok)).toEqual({
      ok: false,
      pesan: "Aksi ini tidak dapat dilakukan pada status aduan saat ini.",
    });
    expect(d.simpanFoto).toHaveBeenCalledTimes(2);
    const rows = await buktiAduan(K.serempak);
    expect(rows).toHaveLength(1);
    const pathDisimpan = await Promise.all((d.simpanFoto as ReturnType<typeof vi.fn>).mock.results.map((r) => r.value));
    const kalah = pathDisimpan.find((p) => p !== rows[0].fotoPath)!;
    expect(d.hapusFoto).toHaveBeenCalledExactlyOnceWith(kalah);
    const { data } = await createAdminClient().storage.from("bukti").download(kalah);
    expect(data).toBeNull();
    expect(await statusAduan(K.serempak)).toBe("menunggu_cek_bukti");
  });

  it("anti-spam: kiriman ke-11 dalam 60 menit ditolak sebelum apa pun", async () => {
    const sejak = new Date(Date.now() - 60 * 60 * 1000);
    const ada = await testDb
      .select({ id: bukti.id })
      .from(bukti)
      .where(and(eq(bukti.petugasId, petDpu.id), gte(bukti.diambilPada, sejak)));
    const sisa = 10 - ada.length;
    expect(sisa).toBeGreaterThanOrEqual(0);
    if (sisa > 0) await testDb.insert(bukti).values(
      Array.from({ length: sisa }, () => ({
        aduanId: id[K.spam],
        petugasId: petDpu.id,
        fotoPath: "uji/spam.jpg",
        lokasi: { x: LNG, y: LAT },
        keputusan: "gagal" as const,
      })),
    );
    const d = deps(ok());
    expect(await prosesKirimBukti(petDpu, masuk(id[K.spam], { mobile: false, catatan: "a".repeat(600) }), d)).toEqual({
      ok: false,
      pesan: "Batas 10 kiriman bukti per jam tercapai. Coba lagi nanti.",
    });
    expect(d.simpanFoto).not.toHaveBeenCalled();
    expect(await statusAduan(K.spam)).toBe("dikerjakan");
    await testDb.delete(bukti).where(eq(bukti.aduanId, id[K.spam]));
  });
});
