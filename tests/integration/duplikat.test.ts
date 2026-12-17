import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { aduan, cekKemiripan, kandidatDuplikat, laporan, profil, riwayatStatus } from "@/db/schema";
import { createAdminClient } from "@/lib/supabase/admin";
import type { HasilAnalisis } from "@/server/ai/analisis-laporan";
import type { bandingkanFotoLaporan } from "@/server/ai/bandingkan-foto";
import type { SesiPengguna } from "@/server/auth";
import { getDetailAduan, listLaporanMasuk } from "@/server/dal/admin-aduan";
import { AksesDitolakError } from "@/server/dal/aduan";
import { getSesiDariUserId } from "@/server/auth";
import { hitungSkorPrioritas } from "@/domain/prioritas";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import {
  MAKS_PANGGILAN_AI_PER_JAM,
  abaikanKandidatDuplikat,
  catatKandidatDuplikat,
  gabungkanAduan,
  hitungPanggilanAi,
  listKandidatSerupa,
} from "@/server/dal/duplikat";
import { buatProfilWarga } from "@/server/dal/profil";
import { hapusFotoLaporan, simpanFotoLaporan, unduhFotoLaporan, urlFotoLaporan } from "@/server/foto";
import { prosesCekDuplikat, sha256Foto } from "@/server/lapor/cek-duplikat";
import { prosesKirimLaporan } from "@/server/lapor/kirim";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const P = { lat: -7.61, lng: 111.61 };
// ~5,5 m ke utara P (0,00005 derajat) dan ~550 m.
const DEKAT = { lat: P.lat + 0.00005, lng: P.lng };
const JAUH = { lat: P.lat + 0.005, lng: P.lng };

const jpeg = (n: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, n, 0x46, 0x49, 0x46]);
const foto = (n: number) => new File([jpeg(n)], "f.jpg", { type: "image/jpeg" });

const kodeAduan: string[] = [];
const kodeLaporan: string[] = [];
const userSementara: string[] = [];
let warga1: SesiPengguna;
let warga2: SesiPengguna;
let sesiAdmin: SesiPengguna;

const aiOk: HasilAnalisis = {
  status: "ok",
  hasil: { relevan: true, alasanTolak: null, kategoriKode: "jalan_jembatan", jenisKerusakan: "lubang", keparahan: 3, deskripsi: "Lubang di jalan" },
};
const depsKirim = {
  analisis: async () => aiOk,
  simpanFoto: simpanFotoLaporan,
  hapusFoto: hapusFotoLaporan,
};

async function userBaru(nama: string): Promise<SesiPengguna> {
  const { data, error } = await auth.createUser({
    email: `dup-${crypto.randomUUID()}@aduhai.test`,
    password: "rahasia-123456",
    email_confirm: true,
  });
  if (error) throw error;
  userSementara.push(data.user.id);
  await buatProfilWarga(data.user.id, nama);
  return { id: data.user.id, role: "warga", opdId: null, nama };
}

async function kirim(s: SesiPengguna, f: File, titik = P, kategoriKode = "jalan_jembatan") {
  const r = await prosesKirimLaporan(
    s,
    { foto: f, ...titik, alamat: "Jl. Uji Duplikat", deskripsi: "Lubang besar di jalan", kategoriKode, keparahan: 3, dukungAduanId: null, dariAi: true } as Parameters<typeof prosesKirimLaporan>[1],
    depsKirim,
  );
  if (!r.ok) throw new Error(r.pesan);
  kodeLaporan.push(r.laporanKode);
  if (r.aduanKode) kodeAduan.push(r.aduanKode);
  return r;
}

const idAduan = async (kode: string) => (await testDb.select({ id: aduan.id }).from(aduan).where(eq(aduan.kode, kode)))[0].id;

type Banding = typeof bandingkanFotoLaporan;
const bandingPalsu = (sama: boolean, keyakinan: number): Banding =>
  vi.fn(async (_baru: unknown, kandidat: Array<{ aduanId: string }>) => ({
    status: "ok" as const,
    hasil: kandidat.map((k) => ({ aduanId: k.aduanId, sama, keyakinan, alasan: "Penilaian uji." })),
  }));
const depsCek = (bandingkan: Banding) => ({ bandingkan, unduhFoto: unduhFotoLaporan, urlFoto: urlFotoLaporan });
const cek = (s: SesiPengguna, f: File, bandingkan: Banding, titik = P, kategoriKode = "jalan_jembatan") =>
  prosesCekDuplikat(s, { foto: f, ...titik, kategoriKode }, depsCek(bandingkan));

async function bersihkan() {
  const l = kodeLaporan.length
    ? await testDb.select({ p: laporan.fotoPath }).from(laporan).where(inArray(laporan.kode, kodeLaporan))
    : [];
  await hapusAduanUji(kodeAduan);
  if (l.length) await createAdminClient().storage.from("laporan").remove(l.flatMap((x) => (x.p ? [x.p] : [])));
  kodeAduan.length = 0;
  kodeLaporan.length = 0;
}

describe("deteksi laporan serupa", () => {
  let aduanA: string; // jalan_jembatan di P
  beforeAll(async () => {
    await seed(testDb, auth);
    const { data } = await auth.listUsers({ perPage: 1000 });
    sesiAdmin = (await getSesiDariUserId(data.users.find((x) => x.email === AKUN_DEMO.admin.email)!.id))!;
    warga1 = await userBaru("Warga Satu");
    warga2 = await userBaru("Warga Dua");
    const a = await kirim(warga1, foto(1));
    aduanA = await idAduan(a.aduanKode!);
  });

  afterAll(async () => {
    await bersihkan();
    for (const id of userSementara) {
      await testDb.delete(cekKemiripan).where(eq(cekKemiripan.pelaporId, id));
      await testDb.delete(laporan).where(eq(laporan.pelaporId, id));
      await testDb.delete(profil).where(eq(profil.id, id));
      await auth.deleteUser(id).catch(() => {});
    }
    await closeTestDb();
  });

  it("listKandidatSerupa: hanya sekategori, aktif, dalam radius, urut jarak, dengan foto utama", async () => {
    const beda = await kirim(warga1, foto(2), DEKAT, "drainase");
    const jauh = await kirim(warga1, foto(3), JAUH);
    const dekat = await kirim(warga1, foto(4), DEKAT);
    const ditolak = await kirim(warga1, foto(5), DEKAT);
    await testDb.update(aduan).set({ status: "ditolak" }).where(eq(aduan.kode, ditolak.aduanKode!));
    const hasil = await listKandidatSerupa(P, "jalan_jembatan", 20);
    const kode = hasil.map((h) => h.kode);
    expect(kode).toContain(dekat.aduanKode);
    expect(kode).not.toContain(beda.aduanKode);
    expect(kode).not.toContain(jauh.aduanKode);
    expect(kode).not.toContain(ditolak.aduanKode);
    expect(hasil[0].aduanId).toBe(aduanA); // tepat di P, terdekat
    expect(hasil[0].jarakM).toBeLessThan(1);
    expect(hasil[0].jumlahPelapor).toBe(1);
    expect(hasil[0].fotoPath).toMatch(/\.jpg$/);
    expect(await listKandidatSerupa(P, "jalan_jembatan", 20, 1)).toHaveLength(1);
  });

  it("jumlahPelapor menghitung pelapor berbeda, bukan jumlah laporan", async () => {
    const [utama] = await testDb.select().from(laporan).where(eq(laporan.aduanId, aduanA));
    const kode = `ADH-L-DUP-${Date.now()}`;
    const salin: Partial<typeof utama> = { ...utama };
    delete salin.id;
    await testDb.insert(laporan).values({ ...salin, kode, peran: "pendukung" } as typeof laporan.$inferInsert);
    kodeLaporan.push(kode);
    try {
      const k = (await listKandidatSerupa(P, "jalan_jembatan", 20, 50)).find((x) => x.aduanId === aduanA)!;
      expect(k.jumlahPelapor).toBe(1);
    } finally {
      await testDb.delete(laporan).where(eq(laporan.kode, kode));
    }
  });

  it("prosesCekDuplikat: tanpa kandidat tidak memanggil AI", async () => {
    const b = bandingPalsu(true, 0.9);
    const r = await cek(warga2, foto(9), b, { lat: -7.9, lng: 111.9 });
    expect(r).toEqual({ ok: true, kandidat: [], pesanAi: null });
    expect(b).not.toHaveBeenCalled();
  });

  it("prosesCekDuplikat: validasi input", async () => {
    const b = bandingPalsu(true, 0.9);
    expect(await cek(warga2, foto(9), b, { lat: 200, lng: 0 })).toEqual({ ok: false, pesan: "Lokasi tidak valid." });
    expect(await cek(warga2, foto(9), b, P, "tidak_ada")).toEqual({ ok: false, pesan: "Kategori tidak dikenal." });
    expect(await prosesCekDuplikat(warga2, { foto: null, ...P, kategoriKode: "jalan_jembatan" }, depsCek(b))).toEqual({ ok: false, pesan: "Foto wajib diunggah." });
    expect(b).not.toHaveBeenCalled();
  });

  it("prosesCekDuplikat: AI palsu menyimpan cek_kemiripan dan menggabungkan hasil", async () => {
    const b = bandingPalsu(true, 0.9);
    const r = await cek(warga2, foto(20), b);
    if (!r.ok) throw new Error(r.pesan);
    const k = r.kandidat.find((x) => x.aduanId === aduanA)!;
    expect(k.ai).toEqual({ sama: true, keyakinan: 0.9, alasan: "Penilaian uji." });
    expect(k.fotoUrl).toMatch(/^http/);
    expect(r.pesanAi).toBeNull();
    const baris = await testDb.select().from(cekKemiripan).where(eq(cekKemiripan.pelaporId, warga2.id));
    const sha = sha256Foto({ data: jpeg(20), mimeType: "image/jpeg" });
    expect(baris.find((x) => x.aduanId === aduanA)).toMatchObject({ sama: true, keyakinan: 0.9, fotoSha256: sha });
    await testDb.delete(cekKemiripan).where(eq(cekKemiripan.pelaporId, warga2.id));
  });

  it("prosesCekDuplikat: AI tidak tersedia -> ai null dan pesanAi", async () => {
    const mati: Banding = async () => ({ status: "tidak_tersedia", alasan: "kuota" });
    const r = await cek(warga2, foto(21), mati);
    if (!r.ok) throw new Error(r.pesan);
    expect(r.kandidat.length).toBeGreaterThan(0);
    expect(r.kandidat.every((x) => x.ai === null)).toBe(true);
    expect(r.pesanAi).toBe("Perbandingan foto otomatis sedang tidak tersedia.");
    expect(await testDb.select().from(cekKemiripan).where(eq(cekKemiripan.pelaporId, warga2.id))).toHaveLength(0);
  });

  it("prosesCekDuplikat: foto kandidat gagal diunduh dilewati", async () => {
    const b = bandingPalsu(false, 0.1);
    const r = await prosesCekDuplikat(warga2, { foto: foto(22), ...P, kategoriKode: "jalan_jembatan" }, {
      ...depsCek(b),
      unduhFoto: async () => {
        throw new Error("hilang");
      },
    });
    if (!r.ok) throw new Error(r.pesan);
    expect(r.kandidat.length).toBeGreaterThan(0);
    expect(r.kandidat.every((x) => x.ai === null)).toBe(true);
    expect(r.pesanAi).toBe("Perbandingan foto otomatis sedang tidak tersedia.");
    expect(b).not.toHaveBeenCalled();
  });

  it("prosesCekDuplikat: penilaian tersimpan dipakai ulang, AI tidak dipanggil lagi", async () => {
    const u = await userBaru("Warga Reuse");
    const b = bandingPalsu(true, 0.9);
    const r1 = await cek(u, foto(60), b);
    if (!r1.ok) throw new Error(r1.pesan);
    expect(b).toHaveBeenCalledTimes(1);
    const r2 = await cek(u, foto(60), b);
    expect(b).toHaveBeenCalledTimes(1);
    if (!r2.ok) throw new Error(r2.pesan);
    expect(r2.pesanAi).toBeNull();
    expect(r2.kandidat.map((k) => [k.aduanId, k.ai])).toEqual(r1.kandidat.map((k) => [k.aduanId, k.ai]));
    expect(r2.kandidat.every((k) => k.ai?.keyakinan === 0.9)).toBe(true);
    // Foto lain: tidak ada pemakaian ulang.
    await cek(u, foto(61), b);
    expect(b).toHaveBeenCalledTimes(2);
    // Sebagian tertutup: hanya kandidat yang belum dinilai yang dikirim ke AI.
    const sha = sha256Foto({ data: jpeg(60), mimeType: "image/jpeg" });
    const [hapus] = r1.kandidat;
    await testDb.delete(cekKemiripan).where(eq(cekKemiripan.pelaporId, u.id));
    const baru = await testDb
      .insert(cekKemiripan)
      .values(
        r1.kandidat
          .filter((k) => k.aduanId !== hapus.aduanId)
          .map((k) => ({ pelaporId: u.id, fotoSha256: sha, batchId: crypto.randomUUID(), aduanId: k.aduanId, sama: false, keyakinan: 0.2, alasan: "Cache." })),
      )
      .returning();
    expect(baru.length).toBe(r1.kandidat.length - 1);
    const b2 = bandingPalsu(true, 0.8);
    const r3 = await cek(u, foto(60), b2);
    if (!r3.ok) throw new Error(r3.pesan);
    expect(b2).toHaveBeenCalledTimes(1);
    expect((b2 as ReturnType<typeof vi.fn>).mock.calls[0][1].map((k: { aduanId: string }) => k.aduanId)).toEqual([hapus.aduanId]);
    expect(r3.kandidat.find((k) => k.aduanId === hapus.aduanId)!.ai?.keyakinan).toBe(0.8);
    expect(r3.kandidat.filter((k) => k.aduanId !== hapus.aduanId).every((k) => k.ai?.keyakinan === 0.2)).toBe(true);
  });

  it("prosesCekDuplikat: batas panggilan AI per pelapor per 60 menit", async () => {
    const u = await userBaru("Warga Batas");
    const [k] = await listKandidatSerupa(P, "jalan_jembatan", 20, 1);
    const isi = (n: number, dibuatPada?: Date) =>
      Array.from({ length: n }, () => ({
        pelaporId: u.id, fotoSha256: "x", batchId: crypto.randomUUID(), aduanId: k.aduanId, sama: false, keyakinan: 0.1, alasan: "x", ...(dibuatPada ? { dibuatPada } : {}),
      }));
    // Batch lama (> 60 menit) tidak dihitung; satu batch dengan banyak baris dihitung sekali.
    await testDb.insert(cekKemiripan).values(isi(5, new Date(Date.now() - 61 * 60 * 1000)));
    const satuBatch = crypto.randomUUID();
    await testDb.insert(cekKemiripan).values(isi(3).map((x) => ({ ...x, batchId: satuBatch })));
    expect(await hitungPanggilanAi(u.id)).toBe(1);
    await testDb.insert(cekKemiripan).values(isi(MAKS_PANGGILAN_AI_PER_JAM - 2));
    const b = bandingPalsu(true, 0.9);
    expect(await hitungPanggilanAi(u.id)).toBe(MAKS_PANGGILAN_AI_PER_JAM - 1);
    const r1 = await cek(u, foto(62), b); // panggilan ke-20: masih boleh
    if (!r1.ok) throw new Error(r1.pesan);
    expect(b).toHaveBeenCalledTimes(1);
    expect(r1.kandidat.some((x) => x.ai)).toBe(true);
    const r2 = await cek(u, foto(63), b); // melewati batas
    if (!r2.ok) throw new Error(r2.pesan);
    expect(b).toHaveBeenCalledTimes(1);
    expect(r2.kandidat.length).toBeGreaterThan(0);
    expect(r2.kandidat.every((x) => x.ai === null)).toBe(true);
    expect(r2.pesanAi).toBe("Batas perbandingan foto otomatis tercapai. Coba lagi nanti.");
    // Foto yang sudah dinilai tetap dilayani dari penilaian tersimpan (tanpa panggilan AI).
    const r3 = await cek(u, foto(62), b);
    if (!r3.ok) throw new Error(r3.pesan);
    expect(b).toHaveBeenCalledTimes(1);
    expect(r3.kandidat.some((x) => x.ai)).toBe(true);
  });

  it("prosesCekDuplikat: gagal membuat URL foto tidak menggagalkan, fotoUrl null", async () => {
    const r = await prosesCekDuplikat(warga2, { foto: foto(64), ...P, kategoriKode: "jalan_jembatan" }, {
      ...depsCek(bandingPalsu(false, 0.1)),
      urlFoto: async () => {
        throw new Error("storage mati");
      },
    });
    if (!r.ok) throw new Error(r.pesan);
    expect(r.kandidat.length).toBeGreaterThan(0);
    expect(r.kandidat.every((x) => x.fotoUrl === null)).toBe(true);
    await testDb.delete(cekKemiripan).where(eq(cekKemiripan.pelaporId, warga2.id));
  });

  it("getDetailAduan: gagal membuat URL foto -> fotoUrl null, halaman tetap jalan", async () => {
    const d = await getDetailAduan(sesiAdmin, aduanA, {
      urlFoto: async () => {
        throw new Error("storage mati");
      },
    });
    expect(d).not.toBeNull();
    expect(d!.laporan.length).toBeGreaterThan(0);
    expect(d!.laporan.every((l) => l.fotoUrl === null)).toBe(true);
  });

  it("getDetailAduan: kandidat duplikat hanya saat menunggu_verifikasi", async () => {
    const a = await kirim(warga1, foto(65), { lat: -7.72, lng: 111.72 });
    const id = await idAduan(a.aduanKode!);
    await testDb.insert(kandidatDuplikat).values({ aduanId: id, aduanMiripId: aduanA, keyakinan: 0.8, alasan: "x" });
    expect((await getDetailAduan(sesiAdmin, id))!.kandidatDuplikat).toHaveLength(1);
    await testDb.update(aduan).set({ status: "didisposisikan" }).where(eq(aduan.id, id));
    expect((await getDetailAduan(sesiAdmin, id))!.kandidatDuplikat).toEqual([]);
  });

  it("kirim aduan baru setelah AI 'sama 0,9' mencatat kandidat_duplikat; admin melihat", async () => {
    await cek(warga2, foto(30), bandingPalsu(true, 0.9));
    const baru = await kirim(warga2, foto(30));
    const idBaru = await idAduan(baru.aduanKode!);
    const semua = await testDb.select().from(kandidatDuplikat).where(eq(kandidatDuplikat.aduanId, idBaru));
    const kd = semua.find((x) => x.aduanMiripId === aduanA)!;
    expect(kd).toBeDefined();
    expect(kd).toMatchObject({ aduanMiripId: aduanA, status: "terbuka", keyakinan: 0.9, alasan: "Penilaian uji." });

    const masuk = await listLaporanMasuk(sesiAdmin, { limit: 500 });
    expect(masuk.find((m) => m.id === idBaru)?.kemungkinanDuplikat).toBe(true);
    const d = await getDetailAduan(sesiAdmin, idBaru);
    expect(d!.kandidatDuplikat).toHaveLength(semua.length);
    const dA = d!.kandidatDuplikat.find((x) => x.id === kd.id)!;
    expect(dA).toMatchObject({ keyakinan: 0.9, aduanMirip: { id: aduanA, status: "menunggu_verifikasi" } });
    expect(dA.aduanMirip.fotoUrl).toMatch(/^http/);

    await testDb.update(kandidatDuplikat).set({ status: "diabaikan" }).where(eq(kandidatDuplikat.aduanId, idBaru));
    expect((await getDetailAduan(sesiAdmin, idBaru))!.kandidatDuplikat).toEqual([]);
    expect((await listLaporanMasuk(sesiAdmin, { limit: 500 })).find((m) => m.id === idBaru)?.kemungkinanDuplikat).toBe(true); // tetangga sekategori tetap menandai
  });

  it("kemungkinanDuplikat: kandidat terbuka menandai aduan tanpa tetangga; diabaikan tidak", async () => {
    const sendiri = await kirim(warga1, foto(40), { lat: -7.7, lng: 111.7 });
    const id = await idAduan(sendiri.aduanKode!);
    const tandai = async () => (await listLaporanMasuk(sesiAdmin, { limit: 500 })).find((m) => m.id === id)?.kemungkinanDuplikat;
    expect(await tandai()).toBe(false);
    await testDb.insert(kandidatDuplikat).values({ aduanId: id, aduanMiripId: aduanA, keyakinan: 0.8, alasan: "x" });
    expect(await tandai()).toBe(true);
    await testDb.update(kandidatDuplikat).set({ status: "diabaikan" }).where(eq(kandidatDuplikat.aduanId, id));
    expect(await tandai()).toBe(false);
  });

  it("kirim setelah AI 'sama 0,5' tidak mencatat kandidat", async () => {
    await cek(warga2, foto(31), bandingPalsu(true, 0.5));
    const baru = await kirim(warga2, foto(31));
    const idBaru = await idAduan(baru.aduanKode!);
    expect(await testDb.select().from(kandidatDuplikat).where(eq(kandidatDuplikat.aduanId, idBaru))).toHaveLength(0);
  });

  it("kirim setelah AI 'tidak sama 0,95' tidak mencatat kandidat", async () => {
    await cek(warga2, foto(32), bandingPalsu(false, 0.95));
    const baru = await kirim(warga2, foto(32));
    const idBaru = await idAduan(baru.aduanKode!);
    expect(await testDb.select().from(kandidatDuplikat).where(eq(kandidatDuplikat.aduanId, idBaru))).toHaveLength(0);
  });

  it("hash foto berbeda -> tidak ada kandidat (klien tak bisa memalsukan penilaian)", async () => {
    await cek(warga2, foto(33), bandingPalsu(true, 0.99));
    const baru = await kirim(warga2, foto(34)); // foto lain dari yang dicek
    const idBaru = await idAduan(baru.aduanKode!);
    expect(await testDb.select().from(kandidatDuplikat).where(eq(kandidatDuplikat.aduanId, idBaru))).toHaveLength(0);
  });

  it("pelapor berbeda -> tidak ada kandidat", async () => {
    await cek(warga2, foto(35), bandingPalsu(true, 0.99));
    const baru = await kirim(warga1, foto(35));
    const idBaru = await idAduan(baru.aduanKode!);
    expect(await testDb.select().from(kandidatDuplikat).where(eq(kandidatDuplikat.aduanId, idBaru))).toHaveLength(0);
  });

  it("catatKandidatDuplikat: cek lebih dari 60 menit lalu diabaikan; ulang tidak menggandakan", async () => {
    await cek(warga2, foto(36), bandingPalsu(true, 0.8));
    const baru = await kirim(warga2, foto(36));
    const idBaru = await idAduan(baru.aduanKode!);
    const sha = sha256Foto({ data: jpeg(36), mimeType: "image/jpeg" });
    expect(await catatKandidatDuplikat(warga2.id, sha, idBaru)).toBe(0); // sudah tercatat saat kirim
    const nanti = new Date(Date.now() + 61 * 60 * 1000);
    const idLain = await idAduan((await kirim(warga1, foto(37))).aduanKode!);
    expect(await catatKandidatDuplikat(warga2.id, sha, idLain, nanti)).toBe(0);
    expect(await catatKandidatDuplikat(warga2.id, sha, idLain)).toBeGreaterThan(0);
  });

  it("jalur dukung tidak mencatat kandidat", async () => {
    await cek(warga2, foto(38), bandingPalsu(true, 0.99));
    const r = await prosesKirimLaporan(
      warga2,
      { foto: foto(38), ...P, alamat: "x", deskripsi: "Saya juga mengalami ini", kategoriKode: "jalan_jembatan", keparahan: 3, dukungAduanId: aduanA, dariAi: false } as Parameters<typeof prosesKirimLaporan>[1],
      depsKirim,
    );
    if (!r.ok) throw new Error(r.pesan);
    kodeLaporan.push(r.laporanKode);
    expect(await testDb.select().from(kandidatDuplikat).where(eq(kandidatDuplikat.aduanId, aduanA))).toHaveLength(0);
  });

  describe("gabungkan dan abaikan", () => {
    const P2 = { lat: -7.62, lng: 111.62 };
    let u1: SesiPengguna;
    let u2: SesiPengguna;
    beforeAll(async () => {
      u1 = await userBaru("Warga Tiga");
      u2 = await userBaru("Warga Empat");
    });
    const dukung = async (s: SesiPengguna, f: File, aduanId: string) => {
      const r = await prosesKirimLaporan(
        s,
        { foto: f, ...P2, alamat: "x", deskripsi: "Saya juga mengalami ini", kategoriKode: "jalan_jembatan", keparahan: 3, dukungAduanId: aduanId, dariAi: false } as Parameters<typeof prosesKirimLaporan>[1],
        depsKirim,
      );
      if (!r.ok) throw new Error(r.pesan);
      kodeLaporan.push(r.laporanKode);
    };
    const skor = async (id: string) => (await testDb.select({ s: aduan.skorPrioritas }).from(aduan).where(eq(aduan.id, id)))[0].s;

    it("gabung sah: semua laporan pindah, sumber ditolak dengan catatan, skor tujuan naik, kandidat digabung", async () => {
      const tujuan = await kirim(u1, foto(50), P2);
      const sumber = await kirim(u2, foto(51), P2);
      const idT = await idAduan(tujuan.aduanKode!);
      const idS = await idAduan(sumber.aduanKode!);
      await dukung(u1, foto(52), idS); // sumber punya 2 laporan
      await testDb.insert(kandidatDuplikat).values({ aduanId: idS, aduanMiripId: idT, keyakinan: 0.8, alasan: "x" }).onConflictDoNothing();
      const kandC = await kirim(u1, foto(58), { lat: -7.83, lng: 111.83 });
      const idC = await idAduan(kandC.aduanKode!);
      await testDb.insert(kandidatDuplikat).values({ aduanId: idC, aduanMiripId: idS, keyakinan: 0.7, alasan: "c" });
      const sebelum = await skor(idT);
      const h = await gabungkanAduan(sesiAdmin, idS, idT, "Foto sama");
      expect(h).toEqual({ ok: true, kodeTujuan: tujuan.aduanKode, jumlahLaporanDipindah: 2 });
      const lap = await testDb.select().from(laporan).where(eq(laporan.aduanId, idT));
      expect(lap).toHaveLength(3);
      expect(lap.filter((l) => l.statusLaporan === "digabung" && l.peran === "pendukung")).toHaveLength(2);
      expect(await testDb.select().from(laporan).where(eq(laporan.aduanId, idS))).toHaveLength(0);
      const [s] = await testDb.select().from(aduan).where(eq(aduan.id, idS));
      expect(s.status).toBe("ditolak");
      const r = (await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, idS))).find((x) => x.ke === "ditolak")!;
      expect(r.catatan).toContain(`Digabung ke ${tujuan.aduanKode}`);
      expect(r.catatan).toContain("Foto sama");
      expect(await skor(idT)).toBeGreaterThan(sebelum);
      // u1 punya laporan di tujuan dan di sumber: dihitung satu pelapor (distinct), bukan tiga laporan.
      const [tj] = await testDb.select().from(aduan).where(eq(aduan.id, idT));
      const { bobot } = await bacaPengaturan();
      const umurHari = Math.max(Math.floor((Date.now() - tj.dibuatPada.getTime()) / 86400000), 0);
      const dasar = { keparahan: tj.keparahan as 1 | 2 | 3 | 4 | 5, dekatLokasiPenting: false, umurHari };
      expect(await skor(idT)).toBe(hitungSkorPrioritas({ ...dasar, jumlahPelapor: 2 }, bobot));
      // kandidat C -> sumber dialihkan ke tujuan dan tetap terbuka
      const [kc] = await testDb.select().from(kandidatDuplikat).where(eq(kandidatDuplikat.aduanId, idC));
      expect(kc).toMatchObject({ aduanMiripId: idT, status: "terbuka" });
      const [kd] = await testDb.select().from(kandidatDuplikat).where(eq(kandidatDuplikat.aduanId, idS));
      expect(kd).toMatchObject({ status: "digabung", diputuskanOleh: sesiAdmin.id });
      expect(kd.diputuskanPada).not.toBeNull();

      // panggilan kedua: tanpa perubahan
      const n = (await testDb.select().from(laporan).where(eq(laporan.aduanId, idT))).length;
      expect(await gabungkanAduan(sesiAdmin, idS, idT)).toEqual({ ok: false, pesan: "Hanya aduan yang menunggu verifikasi yang dapat digabung." });
      expect(await testDb.select().from(laporan).where(eq(laporan.aduanId, idT))).toHaveLength(n);
      expect(await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, idS))).toHaveLength(2);
    });

    it("penolakan: diri sendiri, tujuan ditutup, sumber bukan menunggu_verifikasi", async () => {
      const a = await kirim(u1, foto(53), P2);
      const b = await kirim(u2, foto(54), P2);
      const idA = await idAduan(a.aduanKode!);
      const idB = await idAduan(b.aduanKode!);
      expect(await gabungkanAduan(sesiAdmin, idA, idA)).toEqual({ ok: false, pesan: "Aduan tidak dapat digabung dengan dirinya sendiri." });
      for (const st of ["ditolak", "selesai", "selesai_terverifikasi"] as const) {
        await testDb.update(aduan).set({ status: st }).where(eq(aduan.id, idB));
        expect(await gabungkanAduan(sesiAdmin, idA, idB)).toEqual({ ok: false, pesan: "Aduan tujuan sudah ditutup." });
      }
      await testDb.update(aduan).set({ status: "menunggu_verifikasi" }).where(eq(aduan.id, idB));
      await testDb.update(aduan).set({ status: "didisposisikan" }).where(eq(aduan.id, idA));
      expect(await gabungkanAduan(sesiAdmin, idA, idB)).toEqual({ ok: false, pesan: "Hanya aduan yang menunggu verifikasi yang dapat digabung." });
      expect(await testDb.select().from(laporan).where(eq(laporan.aduanId, idA))).toHaveLength(1);
      expect(await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, idA))).toHaveLength(1);
    });

    it("non-admin ditolak: AksesDitolakError", async () => {
      const op = { ...u1, role: "operator" } as SesiPengguna;
      await expect(gabungkanAduan(op, aduanA, aduanA)).rejects.toBeInstanceOf(AksesDitolakError);
      await expect(abaikanKandidatDuplikat(op, crypto.randomUUID())).rejects.toBeInstanceOf(AksesDitolakError);
    });

    it("abaikan: status kandidat berubah dan penanda duplikat hilang", async () => {
      const a = await kirim(u1, foto(55), { lat: -7.8, lng: 111.8 });
      const id = await idAduan(a.aduanKode!);
      const [kd] = await testDb.insert(kandidatDuplikat).values({ aduanId: id, aduanMiripId: aduanA, keyakinan: 0.8, alasan: "x" }).returning();
      const tandai = async () => (await listLaporanMasuk(sesiAdmin, { limit: 500 })).find((m) => m.id === id)?.kemungkinanDuplikat;
      expect(await tandai()).toBe(true);
      expect(await abaikanKandidatDuplikat(sesiAdmin, kd.id)).toEqual({ ok: true });
      const [baru] = await testDb.select().from(kandidatDuplikat).where(eq(kandidatDuplikat.id, kd.id));
      expect(baru).toMatchObject({ status: "diabaikan", diputuskanOleh: sesiAdmin.id });
      expect(baru.diputuskanPada).not.toBeNull();
      expect(await tandai()).toBe(false);
      expect(await abaikanKandidatDuplikat(sesiAdmin, kd.id)).toEqual({ ok: false, pesan: "Kandidat duplikat tidak ditemukan atau sudah diputuskan." });
      expect(await abaikanKandidatDuplikat(sesiAdmin, crypto.randomUUID())).toEqual({ ok: false, pesan: "Kandidat duplikat tidak ditemukan atau sudah diputuskan." });
    });

    it("aduan sendiri tertutup: kandidat terbuka tidak tampil di detail", async () => {
      const a = await kirim(u1, foto(59), { lat: -7.84, lng: 111.84 });
      const id = await idAduan(a.aduanKode!);
      await testDb.insert(kandidatDuplikat).values({ aduanId: id, aduanMiripId: aduanA, keyakinan: 0.8, alasan: "x" });
      expect((await getDetailAduan(sesiAdmin, id))!.kandidatDuplikat).toHaveLength(1);
      await testDb.update(aduan).set({ status: "ditolak" }).where(eq(aduan.id, id));
      expect((await getDetailAduan(sesiAdmin, id))!.kandidatDuplikat).toEqual([]);
    });

    it("kandidat ke aduan tertutup tidak menandai dan tidak tampil di detail", async () => {
      const a = await kirim(u1, foto(56), { lat: -7.81, lng: 111.81 });
      const m = await kirim(u2, foto(57), { lat: -7.9, lng: 111.9 });
      const id = await idAduan(a.aduanKode!);
      const idM = await idAduan(m.aduanKode!);
      await testDb.insert(kandidatDuplikat).values({ aduanId: id, aduanMiripId: idM, keyakinan: 0.8, alasan: "x" });
      const tandai = async () => (await listLaporanMasuk(sesiAdmin, { limit: 500 })).find((x) => x.id === id)?.kemungkinanDuplikat;
      expect(await tandai()).toBe(true);
      await testDb.update(aduan).set({ status: "ditolak" }).where(eq(aduan.id, idM));
      expect(await tandai()).toBe(false);
      expect((await getDetailAduan(sesiAdmin, id))!.kandidatDuplikat).toEqual([]);
    });
  });
});
