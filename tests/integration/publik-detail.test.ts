import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { aduan, bukti, kategori, kecamatan, laporan, profil, riwayatStatus, tanggapan } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import {
  cariAduanPublik,
  cariAduanPublikTanpaCache,
  getAduanPublikTanpaCache,
  listAduanPublikTanpaCache,
  listPetaPublik,
  listPetaPublikTanpaCache,
} from "@/server/dal/publik";
import { pathFotoSebelumAduan } from "@/server/dal/bukti";
import { hapusFoto, simpanFoto } from "@/server/foto";
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn(), revalidateTag: vi.fn() }));

import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, hapusLaporanUji, testDb } from "./helpers";

// Kode berformat asli (ADH-nnnnnn / ADU-tttt-nnnn) di rentang yang tidak dipakai data lain.
const KODE = Array.from({ length: 13 }, (_, i) => `ADH-88${String(i + 1).padStart(4, "0")}`);
const [A1, A2, A3, A4, A5, A6, A7, A8, A9, A10, A11, A12] = KODE;
const LAP = Array.from({ length: 6 }, (_, i) => `ADU-2030-88${String(i + 1).padStart(2, "0")}`);
const CATATAN_RAHASIA = "CATATAN-RAHASIA-ADMIN-XYZ";

let katA: { id: string; nama: string };
let katB: { id: string; nama: string };
let kecA: { id: string; nama: string };
let pel1: { id: string; nama: string; noHp: string | null; nik: string | null };
let pel2: { id: string };
const id: Record<string, string> = {};
const fotoDisimpan: { bucket: "laporan" | "bukti"; path: string }[] = [];

async function jpeg() {
  const sharp = (await import("sharp")).default;
  return sharp({ create: { width: 64, height: 32, channels: 3, background: "#808080" } }).jpeg().toBuffer();
}
async function simpan(bucket: "laporan" | "bukti") {
  const path = await simpanFoto(bucket, { data: new Uint8Array(await jpeg()), mimeType: "image/jpeg" });
  fotoDisimpan.push({ bucket, path });
  return path;
}

async function buatAduan(kode: string, status: StatusAduan, o: Partial<typeof aduan.$inferInsert> = {}) {
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode,
      kategoriId: katA.id,
      status,
      keparahan: 3,
      skorPrioritas: 65,
      lokasi: { x: 110.5, y: -7.5 },
      dibuatPada: new Date("2030-02-01T00:00:00Z"),
      ...o,
    })
    .returning();
  id[kode] = a.id;
  return a;
}
async function buatLaporan(
  kode: string,
  aduanId: string | null,
  peran: "utama" | "pendukung",
  pelaporId: string,
  o: Partial<typeof laporan.$inferInsert> = {},
) {
  await testDb.insert(laporan).values({
    kode,
    aduanId,
    pelaporId,
    peran,
    lokasi: { x: 110.5, y: -7.5 },
    statusLaporan: aduanId ? "jadi_aduan" : "menunggu_ai",
    ...o,
  });
}

beforeAll(async () => {
  await seed(testDb, adminAuthClient());
  await hapusAduanUji(KODE);
  await hapusLaporanUji(LAP);
  [katA, katB] = await testDb.select().from(kategori).limit(2);
  [kecA] = await testDb.select().from(kecamatan).limit(1);
  const warga = await testDb
    .select({ id: profil.id, nama: profil.nama, noHp: profil.noHp, nik: profil.nik })
    .from(profil)
    .where(eq(profil.role, "warga"))
    .limit(2);
  [pel1] = warga;
  pel2 = warga[1] ?? warga[0];

  const foto1 = await simpan("laporan");
  const foto2 = await simpan("laporan");
  const fotoBukti = await simpan("bukti");

  // A1: dikerjakan, 2 pelapor, alamat dengan wildcard, kecamatan.
  await buatAduan(A1, "dikerjakan", { alamat: "Jl. Mawar 100% Uji_Satu", kecamatanId: kecA.id, skorPrioritas: 85 });
  // A2: menunggu verifikasi, ada foto.
  await buatAduan(A2, "menunggu_verifikasi", { alamat: "Jl. Melati Dua", kategoriId: katB.id, dibuatPada: new Date("2030-02-02T00:00:00Z") });
  // A3: ditolak.
  await buatAduan(A3, "ditolak", { alamat: "Jl. Ditolak Tiga" });
  // A4: selesai dengan bukti lolos; asal bagi A5 (otomatis), A6 (ditolak).
  await buatAduan(A4, "selesai", { alamat: "Jl. Selesai Empat" });
  await buatAduan(A5, "dikerjakan", { alamat: "Jl. Ulang Lima", aduanAsalId: id[A4], jenisUlang: "otomatis" });
  await buatAduan(A6, "ditolak", { alamat: "Jl. Ulang Enam", aduanAsalId: id[A4], jenisUlang: "belum_beres" });
  // A7: asal ditolak (A3). A8: foto di storage tidak ada. A9: foto rusak. A10: tanpa laporan foto.
  await buatAduan(A7, "dikerjakan", { alamat: "Jl. Asal Ditolak", aduanAsalId: id[A3], jenisUlang: "otomatis" });
  await buatAduan(A8, "dikerjakan", { alamat: "Jl. Foto Contoh Delapan" });
  await buatAduan(A9, "dikerjakan", { alamat: "Jl. Foto Rusak Sembilan" });
  await buatAduan(A10, "dikerjakan", { alamat: null });

  await buatLaporan(LAP[0], id[A1], "utama", pel1.id, { fotoPath: foto1, deskripsi: "Lubang besar di jalan", dibuatPada: new Date("2030-02-01T00:00:00Z") });
  await buatLaporan(LAP[1], id[A1], "pendukung", pel2.id, { dibuatPada: new Date("2030-02-01T01:00:00Z") });
  await buatLaporan(LAP[2], id[A2], "utama", pel1.id, { fotoPath: foto2, deskripsi: "Lampu mati" });
  await buatLaporan(LAP[3], id[A3], "utama", pel1.id, { fotoPath: foto2, deskripsi: "ditolak" });
  await buatLaporan(LAP[4], id[A4], "utama", pel1.id, { fotoPath: foto1, deskripsi: "Selokan" });
  await buatLaporan(LAP[5], null, "utama", pel1.id, {});
  // A11: satu-satunya laporan ber-foto/deskripsi berstatus ditolak (fail-closed). A12: utama dan pendukung ber-foto.
  await buatAduan(A11, "dikerjakan", { alamat: "Jl. Laporan Ditolak Sebelas" });
  await buatAduan(A12, "dikerjakan", { alamat: "Jl. Utama Dua Belas" });
  await buatLaporan("ADU-2030-8809", id[A11], "utama", pel1.id, { fotoPath: foto1, deskripsi: "TOLAK-DESK", statusLaporan: "ditolak" });
  await buatLaporan("ADU-2030-8810", id[A12], "pendukung", pel2.id, { fotoPath: foto1, dibuatPada: new Date("2030-02-01T00:00:00Z") });
  await buatLaporan("ADU-2030-8811", id[A12], "utama", pel1.id, { fotoPath: foto2, dibuatPada: new Date("2030-02-02T00:00:00Z") });
  // Laporan digabung (dukungan) pada A1: kodenya mengarah ke aduan target.
  await buatLaporan("ADU-2030-8812", id[A1], "pendukung", pel2.id, { statusLaporan: "digabung" });
  await buatLaporan("ADU-2030-8807", id[A8], "utama", pel1.id, { fotoPath: "contoh/ADU-2030-8807.jpg" });
  await buatLaporan("ADU-2030-8808", id[A9], "utama", pel1.id, { fotoPath: foto1 });

  await testDb.insert(riwayatStatus).values([
    { aduanId: id[A1], dari: null, ke: "menunggu_verifikasi", catatan: CATATAN_RAHASIA, oleh: pel1.id, dibuatPada: new Date("2030-02-01T00:00:00Z") },
    { aduanId: id[A1], dari: "menunggu_verifikasi", ke: "didisposisikan", catatan: CATATAN_RAHASIA, dibuatPada: new Date("2030-02-01T02:00:00Z") },
    { aduanId: id[A1], dari: "didisposisikan", ke: "dikerjakan", dibuatPada: new Date("2030-02-01T03:00:00Z") },
  ]);
  await testDb.insert(bukti).values({
    aduanId: id[A4],
    petugasId: pel1.id,
    fotoPath: fotoBukti,
    lokasi: { x: 110.5, y: -7.5 },
    keputusan: "lolos",
    hasilCek: { ai: { perbaikanTerlihat: true, keyakinan: 0.9, indikasiEditan: false, jenisIndikasi: "tidak_ada", catatan: "x" } },
    diambilPada: new Date("2030-02-03T00:00:00Z"),
  });
  await testDb.insert(tanggapan).values({ aduanId: id[A4], wargaId: pel1.id, nilai: "beres", bintang: 4, komentar: "KOMENTAR-PRIVAT" });
});

afterAll(async () => {
  await hapusAduanUji(KODE);
  await hapusLaporanUji([...LAP, ...Array.from({ length: 6 }, (_, i) => `ADU-2030-88${String(i + 7).padStart(2, "0")}`), "ADU-2030-8810", "ADU-2030-8811", "ADU-2030-8812"]);
  for (const f of fotoDisimpan) await hapusFoto(f.bucket, f.path).catch(() => {});
  await closeTestDb();
});

describe("listAduanPublik: tambahan field", () => {
  it("belumTerverifikasi, titik, fotoUrl (route), deskripsi; ditolak tidak muncul", async () => {
    const hasil = await listAduanPublikTanpaCache(2000);
    const per = new Map(hasil.map((r) => [r.kode, r]));
    expect(per.has(A3)).toBe(false);
    expect(per.get(A2)).toMatchObject({
      belumTerverifikasi: true,
      deskripsi: "Lampu mati",
      fotoUrl: `/api/foto-publik/${A2}/sebelum`,
      titik: { lat: -7.5, lng: 110.5 },
    });
    expect(per.get(A1)).toMatchObject({ belumTerverifikasi: false, deskripsi: "Lubang besar di jalan" });
    expect(per.get(A10)).toMatchObject({ fotoUrl: null, deskripsi: null });
    expect(per.get(A8)?.fotoUrl).toBe(`/api/foto-publik/${A8}/sebelum`);
  });
  it("fotoUrl daftar mengikuti rantai aduan asal seperti detail (asal ditolak tidak dipakai)", async () => {
    const per = new Map((await listAduanPublikTanpaCache(2000)).map((r) => [r.kode, r]));
    expect(per.get(A5)?.fotoUrl).toBe(`/api/foto-publik/${A5}/sebelum`);
    expect((await getAduanPublikTanpaCache(A5))?.fotoSebelumUrl).toBe(per.get(A5)?.fotoUrl);
    expect(per.get(A7)?.fotoUrl).toBeNull();
    expect((await getAduanPublikTanpaCache(A7))?.fotoSebelumUrl).toBeNull();
    const cari = await cariAduanPublikTanpaCache({ halaman: 1, ukuran: 100 } as never);
    expect(cari.item.find((r) => r.kode === A5)?.fotoUrl).toBe(`/api/foto-publik/${A5}/sebelum`);
  });
});

describe("listPetaPublik", () => {
  it("kolom terpilih, tingkat dari skor, jumlah pelapor, laporan ulang tanpa ditolak, tanpa ditolak", async () => {
    const hasil = await listPetaPublikTanpaCache({});
    const per = new Map(hasil.map((r) => [r.kode, r]));
    expect(per.has(A3)).toBe(false);
    expect(per.get(A1)).toEqual({
      kode: A1,
      titik: { lat: -7.5, lng: 110.5 },
      status: "dikerjakan",
      belumTerverifikasi: false,
      kategoriNama: katA.nama,
      tingkat: "kritis",
      jumlahPelapor: pel1.id === pel2.id ? 1 : 2,
      alamat: "Jl. Mawar 100% Uji_Satu",
      laporanUlang: 0,
    });
    expect(per.get(A4)?.laporanUlang).toBe(1); // A5 dihitung, A6 (ditolak) tidak
    expect(per.get(A2)?.belumTerverifikasi).toBe(true);
    expect(per.get(A2)?.tingkat).toBe("tinggi");
  });
  it("filter status, kategori, kecamatan; filter tidak valid = kosong", async () => {
    const s = await listPetaPublikTanpaCache({ status: "menunggu_verifikasi" });
    expect(s.every((r) => r.status === "menunggu_verifikasi")).toBe(true);
    expect(s.map((r) => r.kode)).toContain(A2);
    const k = await listPetaPublikTanpaCache({ kategoriId: katB.id });
    expect(k.every((r) => r.kategoriNama === katB.nama)).toBe(true);
    expect(k.map((r) => r.kode)).toContain(A2);
    const c = await listPetaPublikTanpaCache({ kecamatanId: kecA.id });
    expect(c.map((r) => r.kode)).toContain(A1);
    expect(c.map((r) => r.kode)).not.toContain(A2);
    expect(await listPetaPublikTanpaCache({ status: "ditolak" })).toEqual([]);
    expect(await listPetaPublikTanpaCache({ kategoriId: "x'; drop table aduan;--" })).toEqual([]);
    expect(await listPetaPublikTanpaCache({ status: "ngawur" as StatusAduan })).toEqual([]);
  });
  it("paling banyak 2000 titik", async () => {
    expect((await listPetaPublikTanpaCache({})).length).toBeLessThanOrEqual(2000);
  });
});

describe("cariAduanPublik", () => {
  const dasar = { halaman: 1, ukuran: 100 };
  it("tanpa cari: total dan paginasi, urut terbaru", async () => {
    const semua = await cariAduanPublikTanpaCache({ halaman: 1, ukuran: 10 });
    expect(semua.item.length).toBeLessThanOrEqual(10);
    expect(semua.total).toBeGreaterThanOrEqual(8);
    const p2 = await cariAduanPublikTanpaCache({ halaman: 2, ukuran: 10 });
    expect(p2.total).toBe(semua.total);
    expect(p2.item.map((r) => r.kode)).not.toEqual(semua.item.map((r) => r.kode));
    const waktu = semua.item.map((r) => r.dibuatPada.getTime());
    expect(waktu).toEqual([...waktu].sort((a, b) => b - a));
    expect(semua.item.map((r) => r.kode)).not.toContain(A3);
  });
  it("kode ADH- persis dan kode ADU- (laporan)", async () => {
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: A1 })).item.map((r) => r.kode)).toEqual([A1]);
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: A1.toLowerCase() })).total).toBe(1);
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: LAP[0] })).item.map((r) => r.kode)).toEqual([A1]);
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: LAP[3] })).total).toBe(0); // aduan ditolak
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: A3 })).total).toBe(0);
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: LAP[5] })).total).toBe(0); // tanpa aduan
  });
  it("alamat: wildcard di-escape", async () => {
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: "mawar 100%" })).item.map((r) => r.kode)).toEqual([A1]);
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: "100%" })).item.map((r) => r.kode)).toEqual([A1]);
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: "Uji_Satu" })).item.map((r) => r.kode)).toEqual([A1]);
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: "Uji_Sat_" })).total).toBe(0); // _ bukan wildcard
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: "%%%" })).total).toBe(0);
    expect((await cariAduanPublikTanpaCache({ ...dasar, cari: "ab" })).total).toBe(0); // terlalu pendek
  });
  it("filter, input tidak valid, dan paginasi dipotong", async () => {
    const f = await cariAduanPublikTanpaCache({ ...dasar, cari: "Jl.", status: "menunggu_verifikasi" });
    expect(f.item.every((r) => r.status === "menunggu_verifikasi")).toBe(true);
    expect(f.item.map((r) => r.kode)).toContain(A2);
    expect((await cariAduanPublikTanpaCache({ ...dasar, status: "ditolak" })).total).toBe(0);
    expect((await cariAduanPublikTanpaCache({ ...dasar, kecamatanId: "bukan-uuid" })).item).toEqual([]);
    const jauh = await cariAduanPublikTanpaCache({ halaman: 10_000_000, ukuran: 7 });
    expect(jauh.item).toEqual([]);
  });
  it("item memuat bentuk AduanPublik", async () => {
    const [r] = (await cariAduanPublikTanpaCache({ ...dasar, cari: A2 })).item;
    expect(r).toMatchObject({ kode: A2, belumTerverifikasi: true, fotoUrl: `/api/foto-publik/${A2}/sebelum` });
  });
});

describe("getAduanPublik", () => {
  it("detail lengkap tanpa identitas, timeline berurut tanpa catatan dan pelaku", async () => {
    const d = await getAduanPublikTanpaCache(A1);
    expect(d).toMatchObject({
      kode: A1,
      status: "dikerjakan",
      label: "Dalam Pengerjaan",
      belumTerverifikasi: false,
      kategoriNama: katA.nama,
      alamat: "Jl. Mawar 100% Uji_Satu",
      titik: { lat: -7.5, lng: 110.5 },
      keparahan: 3,
      skorPrioritas: 85,
      tingkat: "kritis",
      jumlahPelapor: pel1.id === pel2.id ? 1 : 2,
      deskripsi: "Lubang besar di jalan",
      fotoSebelumUrl: `/api/foto-publik/${A1}/sebelum`,
      fotoSesudahUrl: null,
      skorAi: null,
      aduanAsal: null,
      laporanUlang: [],
    });
    expect(d?.timeline.map((t) => t.ke)).toEqual(["menunggu_verifikasi", "didisposisikan", "dikerjakan"]);
    expect(Object.keys(d!.timeline[0]).sort()).toEqual(["dibuatPada", "ke"]);
    expect(d?.ringkasanTanggapan).toEqual({ beres: 0, belumBeres: 0, rataBintang: null });
  });
  it("belum terverifikasi: label, deskripsi, dan foto tetap tampil", async () => {
    const d = await getAduanPublikTanpaCache(A2);
    expect(d).toMatchObject({ belumTerverifikasi: true, label: "Belum terverifikasi", deskripsi: "Lampu mati", fotoSebelumUrl: `/api/foto-publik/${A2}/sebelum` });
  });
  it("selesai: foto sesudah, skor AI, ringkasan tanggapan, laporan ulang tanpa ditolak", async () => {
    const d = await getAduanPublikTanpaCache(A4);
    expect(d?.fotoSesudahUrl).toBe(`/api/foto-publik/${A4}/sesudah`);
    expect(d?.skorAi).toBe(90);
    expect(d?.ringkasanTanggapan).toEqual({ beres: 1, belumBeres: 0, rataBintang: 4 });
    expect(d?.laporanUlang.map((u) => u.kode)).toEqual([A5]);
    expect(JSON.stringify(d)).not.toContain(A6);
  });
  it("aduan ulang: aduanAsal ada; asal ditolak = null; foto sebelum dari asal", async () => {
    expect((await getAduanPublikTanpaCache(A5))?.aduanAsal).toMatchObject({ kode: A4, status: "selesai" });
    expect((await getAduanPublikTanpaCache(A5))?.fotoSebelumUrl).toBe(`/api/foto-publik/${A5}/sebelum`);
    const d7 = await getAduanPublikTanpaCache(A7);
    expect(d7?.aduanAsal).toBeNull();
    expect(d7?.fotoSebelumUrl).toBeNull(); // asal ditolak tidak dipakai
  });
  it("kode ADU- mengarah ke aduannya; tanpa aduan atau ditolak = null", async () => {
    expect((await getAduanPublikTanpaCache(LAP[0]))?.kode).toBe(A1);
    expect(await getAduanPublikTanpaCache(LAP[5])).toBeNull();
    expect(await getAduanPublikTanpaCache(LAP[3])).toBeNull();
  });
  it("tidak ada, ditolak, atau format salah = null", async () => {
    expect(await getAduanPublikTanpaCache(A3)).toBeNull();
    expect(await getAduanPublikTanpaCache(A6)).toBeNull();
    expect(await getAduanPublikTanpaCache("ADH-999999")).toBeNull();
    for (const k of ["", "ADH-1", "x'; select 1;--", "../etc"]) {
      expect(await getAduanPublikTanpaCache(k)).toBeNull();
    }
  });
});

describe("privasi", () => {
  it("JSON publik tidak memuat id, nama, kontak, catatan, komentar, atau path foto", async () => {
    const semua = JSON.stringify([
      await listAduanPublikTanpaCache(2000),
      await listPetaPublikTanpaCache({}),
      (await cariAduanPublikTanpaCache({ halaman: 1, ukuran: 100 })).item,
      await getAduanPublikTanpaCache(A1),
      await getAduanPublikTanpaCache(A2),
      await getAduanPublikTanpaCache(A4),
      await getAduanPublikTanpaCache(A5),
    ]);
    const terlarang = [
      pel1.id,
      CATATAN_RAHASIA,
      "KOMENTAR-PRIVAT",
      "contoh/",
      ...fotoDisimpan.map((f) => f.path),
      ...Object.values(id),
      ...(pel1.noHp ? [pel1.noHp] : []),
      ...(pel1.nik ? [pel1.nik] : []),
      ...(pel1.nama.length >= 6 ? [pel1.nama] : []),
    ];
    for (const t of terlarang) expect(semua).not.toContain(t);
    expect(semua).not.toMatch(/"(id|pelaporId|petugasId|oleh|fotoPath|catatan)"/);
    expect(semua).not.toMatch(/https?:\/\//); // tanpa signed URL
  });
});

describe("fail-closed dan pilihan foto", () => {
  it("laporan ditolak pada aduan hidup: tanpa foto, deskripsi, atau fotoUrl", async () => {
    const d = await getAduanPublikTanpaCache(A11);
    expect(d).toMatchObject({ deskripsi: null, fotoSebelumUrl: null });
    expect(JSON.stringify(d)).not.toContain("TOLAK-DESK");
    const li = (await listAduanPublikTanpaCache(2000)).find((r) => r.kode === A11);
    expect(li).toMatchObject({ deskripsi: null, fotoUrl: null });
    const cari = (await cariAduanPublikTanpaCache({ halaman: 1, ukuran: 100, cari: A11 })).item[0];
    expect(cari).toMatchObject({ deskripsi: null, fotoUrl: null });
    expect(await pathFotoSebelumAduan(id[A11], { kecualiDitolak: true })).toBeNull();
  });
  it("foto laporan utama didahulukan atas pendukung (meski pendukung lebih tua)", async () => {
    const [utama] = await testDb.select({ f: laporan.fotoPath }).from(laporan).where(eq(laporan.kode, "ADU-2030-8811"));
    const [pend] = await testDb.select({ f: laporan.fotoPath }).from(laporan).where(eq(laporan.kode, "ADU-2030-8810"));
    expect(utama.f).not.toBe(pend.f);
    expect(await pathFotoSebelumAduan(id[A12], { kecualiDitolak: true })).toBe(utama.f);
  });
  it("kode ADU- laporan digabung mengarah ke aduan targetnya", async () => {
    expect((await getAduanPublikTanpaCache("ADU-2030-8812"))?.kode).toBe(A1);
    expect((await cariAduanPublikTanpaCache({ halaman: 1, ukuran: 10, cari: "ADU-2030-8812" })).item.map((r) => r.kode)).toEqual([A1]);
  });
  it("cari dengan karakter NUL tidak melempar", async () => {
    const h = await cariAduanPublikTanpaCache({ halaman: 1, ukuran: 10, cari: "Mawar\u0000 100%" });
    expect(h.item.map((r) => r.kode)).toEqual([A1]);
  });
});

describe("paginasi dan filter dikenal", () => {
  it("halaman saling lepas dan total persis sama dengan hitungan filter", async () => {
    const [{ n }] = await testDb.execute<{ n: number }>(
      sql`select count(*)::int as n from aduan where status <> 'ditolak' and kategori_id = ${katA.id}`,
    );
    const semua: string[] = [];
    for (let h = 1; h <= 200; h++) {
      const r = await cariAduanPublikTanpaCache({ kategoriId: katA.id, halaman: h, ukuran: 10 });
      expect(r.total).toBe(n);
      if (r.item.length === 0) break;
      semua.push(...r.item.map((x) => x.kode));
    }
    expect(semua).toHaveLength(n);
    expect(new Set(semua).size).toBe(n);
  });
  it("uuid tidak dikenal (format benar) = kosong; uuid dikenal berfungsi (jalur ber-cache)", async () => {
    const asing = "00000000-0000-4000-8000-000000000000";
    expect(await listPetaPublik({ kategoriId: asing })).toEqual([]);
    expect(await listPetaPublik({ kecamatanId: asing })).toEqual([]);
    expect(await cariAduanPublik({ kecamatanId: asing, halaman: 1, ukuran: 10 })).toEqual({ item: [], total: 0 });
    expect((await listPetaPublik({ kecamatanId: kecA.id })).map((r) => r.kode)).toContain(A1);
    expect((await cariAduanPublik({ kategoriId: katB.id, halaman: 1, ukuran: 100 })).item.map((r) => r.kode)).toContain(A2);
    expect((await cariAduanPublik({ cari: A1, halaman: 25, ukuran: 10 })).total).toBe(1);
  });
});
