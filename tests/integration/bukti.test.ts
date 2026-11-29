import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, bukti, kategori, kecamatan, opd } from "@/db/schema";
import { AKUN_DEMO } from "@/lib/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { cekAwalBukti } from "@/server/bukti/kirim";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const K = { ok: "ADH-UBK-001", cek: "ADH-UBK-002" };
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

afterAll(async () => {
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
