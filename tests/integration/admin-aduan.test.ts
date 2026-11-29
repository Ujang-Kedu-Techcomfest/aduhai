import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, kategori, laporan, opd, riwayatStatus } from "@/db/schema";
import { AKUN_DEMO } from "@/lib/akun-demo";
import { createAdminClient } from "@/lib/supabase/admin";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { getDetailAduan, listLaporanMasuk } from "@/server/dal/admin-aduan";
import { simpanFotoLaporan } from "@/server/foto";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const K = {
  tinggi: "ADH-UJA-001",
  sedang: "ADH-UJA-002",
  rendah: "ADH-UJA-003",
  tetanggaSama: "ADH-UJA-004",
  duplikat: "ADH-UJA-005",
  tetanggaBeda: "ADH-UJA-006",
  bukanDuplikat: "ADH-UJA-007",
  detail: "ADH-UJA-008",
};
const SEMUA = Object.values(K);
const id: Record<string, string> = {};
let sesiAdmin: SesiPengguna;
let sesiOperatorDpu: SesiPengguna;
let sesiOperatorDishub: SesiPengguna;
let sesiWarga: SesiPengguna;
let sesiPetugas: SesiPengguna;
let fotoNyata = "";
const kodeLaporan = ["LAP-UJA-001", "LAP-UJA-002"];

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

describe("admin: laporan masuk dan detail aduan", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    await hapusAduanUji(SEMUA);
    sesiAdmin = await sesiDari(AKUN_DEMO.admin.email);
    sesiOperatorDpu = await sesiDari(AKUN_DEMO.operator.email);
    sesiOperatorDishub = await sesiDari("operator.dishub@demo.aduhai.id");
    sesiWarga = await sesiDari(AKUN_DEMO.warga.email);
    sesiPetugas = await sesiDari(AKUN_DEMO.petugas.email);
    const kats = await testDb.select().from(kategori);
    const jalan = kats.find((k) => k.kode === "jalan_jembatan")!;
    const lain = kats.find((k) => k.kode !== "jalan_jembatan")!;
    const dpu = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!;

    const sisip = async (
      kode: string,
      v: Partial<typeof aduan.$inferInsert>,
    ) => {
      const [a] = await testDb
        .insert(aduan)
        .values({
          kode,
          kategoriId: jalan.id,
          keparahan: 3,
          skorPrioritas: 10,
          status: "menunggu_verifikasi",
          lokasi: { x: 110.9, y: -7.9 },
          ...v,
        })
        .returning();
      id[kode] = a.id;
    };
    // Lokasi terpencil supaya tidak bertabrakan dengan data seed.
    await sisip(K.tinggi, { skorPrioritas: 95, lokasi: { x: 110.81, y: -7.81 } });
    await sisip(K.sedang, { skorPrioritas: 60, lokasi: { x: 110.82, y: -7.82 } });
    await sisip(K.rendah, { skorPrioritas: 59, lokasi: { x: 110.83, y: -7.83 } });
    // Pasangan duplikat: sekategori ~10 m, tetangga aktif.
    await sisip(K.duplikat, { skorPrioritas: 5, lokasi: { x: 110.9, y: -7.9 } });
    await sisip(K.tetanggaSama, {
      status: "dikerjakan",
      lokasi: { x: 110.9, y: -7.90009 },
    });
    // Tetangga beda kategori ~10 m: bukan duplikat.
    await sisip(K.bukanDuplikat, { skorPrioritas: 4, lokasi: { x: 110.95, y: -7.95 } });
    await sisip(K.tetanggaBeda, {
      status: "dikerjakan",
      kategoriId: lain.id,
      lokasi: { x: 110.95, y: -7.95009 },
    });
    // Aduan untuk detail: DPU, dengan petugas.
    await sisip(K.detail, {
      lokasi: { x: 110.7, y: -7.7 },
      alamat: "Jl. Uji Detail",
      status: "didisposisikan",
      opdId: dpu.id,
      petugasId: sesiPetugas.id,
    });
    fotoNyata = await simpanFotoLaporan(sesiWarga.id, {
      data: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]),
      mimeType: "image/jpeg",
    });
    const dasar = { aduanId: id[K.detail], lokasi: { x: 110.7, y: -7.7 }, statusLaporan: "jadi_aduan" as const };
    await testDb.insert(laporan).values([
      { ...dasar, kode: kodeLaporan[0], pelaporId: sesiWarga.id, peran: "utama", fotoPath: fotoNyata, deskripsi: "Jalan rusak", hasilAi: { relevan: true } },
      { ...dasar, kode: kodeLaporan[1], pelaporId: sesiPetugas.id, peran: "pendukung", fotoPath: "contoh/tidak-ada.jpg" },
    ]);
    await testDb.insert(riwayatStatus).values({
      aduanId: id[K.detail], dari: null, ke: "menunggu_verifikasi", oleh: null,
    });
  }, 60000);

  afterAll(async () => {
    await hapusAduanUji(SEMUA);
    if (fotoNyata) await createAdminClient().storage.from("laporan").remove([fotoNyata]);
    await closeTestDb();
  });

  it("admin melihat antrean menunggu_verifikasi urut skor desc", async () => {
    const daftar = await listLaporanMasuk(sesiAdmin, { limit: 500 });
    for (const a of daftar) expect(a.status).toBe("menunggu_verifikasi");
    for (let i = 1; i < daftar.length; i++) {
      expect(daftar[i - 1].skorPrioritas).toBeGreaterThanOrEqual(daftar[i].skorPrioritas);
    }
    const kode = daftar.map((a) => a.kode);
    expect(kode.indexOf(K.tinggi)).toBeGreaterThanOrEqual(0);
    expect(kode.indexOf(K.tinggi)).toBeLessThan(kode.indexOf(K.sedang));
    expect(kode.indexOf(K.sedang)).toBeLessThan(kode.indexOf(K.rendah));
    const t = daftar.find((a) => a.kode === K.tinggi)!;
    expect(t.jumlahPelapor).toBe(0);
    expect(t.keparahan).toBe(3);
    expect(typeof t.kemungkinanDuplikat).toBe("boolean");
  });

  it("tab prioritas_tinggi hanya skor >= 60", async () => {
    const daftar = await listLaporanMasuk(sesiAdmin, { tab: "prioritas_tinggi", limit: 500 });
    expect(daftar.length).toBeGreaterThan(0);
    for (const a of daftar) expect(a.skorPrioritas).toBeGreaterThanOrEqual(60);
    const kode = daftar.map((a) => a.kode);
    expect(kode).toContain(K.sedang);
    expect(kode).not.toContain(K.rendah);
  });

  it("kemungkinanDuplikat: sekategori dalam radius true, beda kategori false", async () => {
    const daftar = await listLaporanMasuk(sesiAdmin, { limit: 500 });
    expect(daftar.find((a) => a.kode === K.duplikat)!.kemungkinanDuplikat).toBe(true);
    expect(daftar.find((a) => a.kode === K.bukanDuplikat)!.kemungkinanDuplikat).toBe(false);
    expect(daftar.find((a) => a.kode === K.tinggi)!.kemungkinanDuplikat).toBe(false);
    const tab = await listLaporanMasuk(sesiAdmin, { tab: "kemungkinan_duplikat", limit: 500 });
    const kode = tab.map((a) => a.kode);
    expect(kode).toContain(K.duplikat);
    expect(kode).not.toContain(K.bukanDuplikat);
    for (const a of tab) expect(a.kemungkinanDuplikat).toBe(true);
  });

  it("operator memanggil listLaporanMasuk -> []", async () => {
    expect(await listLaporanMasuk(sesiOperatorDpu)).toEqual([]);
    expect(await listLaporanMasuk(sesiWarga)).toEqual([]);
  });

  it("detail: foto bertoken, path contoh null, saranOpd DPU, tanpa data pelapor", async () => {
    const d = await getDetailAduan(sesiAdmin, id[K.detail]);
    expect(d).not.toBeNull();
    expect(d!.kode).toBe(K.detail);
    expect(d!.kategori.kode).toBe("jalan_jembatan");
    expect(d!.titik).toEqual({ lat: -7.7, lng: 110.7 });
    expect(d!.opd?.singkatan).toBe("DPU");
    expect(d!.petugas?.id).toBe(sesiPetugas.id);
    expect(d!.laporan).toHaveLength(2);
    const utama = d!.laporan.find((l) => l.kode === kodeLaporan[0])!;
    const contoh = d!.laporan.find((l) => l.kode === kodeLaporan[1])!;
    expect(utama.fotoUrl).toContain("token=");
    expect(utama.hasilAi).toEqual({ relevan: true });
    expect(contoh.fotoUrl).toBeNull();
    expect(d!.saranOpd.map((o) => o.singkatan)).toContain("DPU");
    expect(d!.riwayat).toHaveLength(1);
    // Path storage memuat id pemilik foto; URL bertoken memang tidak dianggap field pelapor.
    const json = JSON.stringify({ ...d, laporan: d!.laporan.map((l) => ({ ...l, fotoUrl: null })) });
    expect(json).not.toContain(sesiWarga.id);
    expect(json).not.toContain(sesiWarga.nama);
    expect(json).not.toContain("pelaporId");
  });

  it("cakupan detail: operator DPU boleh, Dishub null, petugas tugasnya, warga null", async () => {
    expect(await getDetailAduan(sesiOperatorDpu, id[K.detail])).not.toBeNull();
    expect(await getDetailAduan(sesiOperatorDishub, id[K.detail])).toBeNull();
    expect(await getDetailAduan(sesiPetugas, id[K.detail])).not.toBeNull();
    expect(await getDetailAduan(sesiPetugas, id[K.tinggi])).toBeNull();
    expect(await getDetailAduan(sesiWarga, id[K.detail])).toBeNull();
    expect(await getDetailAduan(sesiAdmin, crypto.randomUUID())).toBeNull();
  });
});
