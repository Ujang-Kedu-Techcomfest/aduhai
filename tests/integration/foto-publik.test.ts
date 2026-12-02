import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { aduan, bukti, kategori, laporan, profil } from "@/db/schema";
import { GET, HEAD } from "@/app/api/foto-publik/[kode]/[jenis]/route";
import { hapusFoto, simpanFoto } from "@/server/foto";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, hapusLaporanUji, testDb } from "./helpers";

const KODE = Array.from({ length: 10 }, (_, i) => `ADH-89${String(i + 1).padStart(4, "0")}`);
const [B1, B2, B3, B4, B5, B6, B7, B8, B9, B10] = KODE;
const LAP = KODE.map((_, i) => `ADU-2030-89${String(i + 1).padStart(2, "0")}`);
const id: Record<string, string> = {};
const disimpan: { bucket: "laporan" | "bukti"; path: string }[] = [];
let pelaporId: string;
let asli: Buffer;

async function panggil(kode: string, jenis: string, query = "", fn: typeof GET = GET) {
  return fn(new Request(`http://localhost/api/foto-publik/${kode}/${jenis}${query}`), {
    params: Promise.resolve({ kode, jenis }),
  });
}
async function unggah(bucket: "laporan" | "bukti", data: Uint8Array, mimeType: "image/jpeg" | "image/webp" = "image/jpeg") {
  const path = await simpanFoto(bucket, { data, mimeType });
  disimpan.push({ bucket, path });
  return path;
}
async function aduanBaru(kode: string, status: "dikerjakan" | "ditolak" | "selesai", asalId?: string) {
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode,
      kategoriId: (await testDb.select().from(kategori).limit(1))[0].id,
      status,
      keparahan: 3,
      lokasi: { x: 110.5, y: -7.5 },
      ...(asalId ? { aduanAsalId: asalId, jenisUlang: "otomatis" as const } : {}),
    })
    .returning();
  id[kode] = a.id;
}
async function lap(i: number, kode: string, fotoPath: string | null, statusLaporan: "jadi_aduan" | "ditolak" = "jadi_aduan") {
  await testDb.insert(laporan).values({
    kode: LAP[i],
    aduanId: id[kode],
    pelaporId,
    peran: "utama",
    fotoPath,
    lokasi: { x: 110.5, y: -7.5 },
    statusLaporan,
  });
}
async function bk(kode: string, fotoPath: string, keputusan: "lolos" | "perlu_tinjau") {
  const [p] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "warga")).limit(1);
  await testDb.insert(bukti).values({ aduanId: id[kode], petugasId: p.id, fotoPath, lokasi: { x: 110.5, y: -7.5 }, keputusan });
}

beforeAll(async () => {
  await seed(testDb, adminAuthClient());
  await hapusAduanUji(KODE);
  await hapusLaporanUji(LAP);
  const [p] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "warga")).limit(1);
  pelaporId = p.id;
  // Foto asli 2000x1000, orientasi EXIF 6 (putar 90), dengan koordinat GPS.
  asli = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: { r: 200, g: 30, b: 30 } } })
    .jpeg()
    .withExif({
      IFD0: { Make: "KameraUji" },
      IFD3: { GPSLatitudeRef: "S", GPSLatitude: "7/1 30/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "110/1 30/1 0/1" },
    })
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const fotoAsli = await unggah("laporan", new Uint8Array(asli));
  const buktiAsli = await unggah("bukti", new Uint8Array(asli));
  const rusak = await unggah("laporan", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...Array.from({ length: 200 }, (_, i) => i % 251)]));
  const bukanGambar = await unggah("laporan", new Uint8Array(Buffer.from("ini bukan gambar sama sekali")));

  await aduanBaru(B1, "selesai"); await lap(0, B1, fotoAsli); await bk(B1, buktiAsli, "lolos");
  await aduanBaru(B2, "ditolak"); await lap(1, B2, fotoAsli);
  await aduanBaru(B3, "dikerjakan"); await lap(2, B3, "contoh/ADU-2030-8903.jpg");
  await aduanBaru(B4, "dikerjakan"); await lap(3, B4, rusak);
  await aduanBaru(B5, "dikerjakan"); await lap(4, B5, bukanGambar);
  await aduanBaru(B6, "dikerjakan"); await lap(5, B6, fotoAsli); await bk(B6, buktiAsli, "perlu_tinjau");
  await aduanBaru(B7, "dikerjakan", id[B1]); await lap(6, B7, null); // ulang tanpa foto: foto asal dipakai
  await aduanBaru(B8, "dikerjakan", id[B2]); await lap(7, B8, null); // asal ditolak
  await aduanBaru(B9, "dikerjakan"); await lap(8, B9, null); // tanpa foto sama sekali
  await aduanBaru(B10, "dikerjakan"); await lap(9, B10, fotoAsli, "ditolak"); // satu-satunya laporan ber-foto ditolak
});

afterAll(async () => {
  await hapusAduanUji(KODE);
  await hapusLaporanUji(LAP);
  for (const f of disimpan) await hapusFoto(f.bucket, f.path).catch(() => {});
  await closeTestDb();
});

function tolak404(r: Response) {
  expect(r.status).toBe(404);
  expect(r.headers.get("cache-control")).toBe("no-store");
  expect(r.headers.get("x-content-type-options")).toBe("nosniff");
}

describe("GET /api/foto-publik/[kode]/[jenis]", () => {
  it("sebelum: WebP <= 1024 px, diputar sesuai EXIF, tanpa EXIF/GPS, header cache publik", async () => {
    const entri = await sharp(asli).metadata();
    expect(entri.exif).toBeDefined(); // foto uji benar-benar punya EXIF, GPS, dan orientasi
    expect(entri.orientation).toBe(6);
    expect(entri.exif!.includes(Buffer.from("KameraUji"))).toBe(true);
    const r = await panggil(B1, "sebelum");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("image/webp");
    expect(r.headers.get("cache-control")).toBe("public, max-age=300, s-maxage=300");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    const out = Buffer.from(await r.arrayBuffer());
    const m = await sharp(out).metadata();
    expect(m.format).toBe("webp");
    expect(m.exif).toBeUndefined();
    expect(m.orientation).toBeUndefined();
    expect(out.includes(Buffer.from("EXIF"))).toBe(false);
    expect(out.includes(Buffer.from("KameraUji"))).toBe(false);
    expect(m.width).toBe(512); // 2000x1000 + orientasi 6 -> 1000x2000 -> sisi terpanjang 1024
    expect(m.height).toBe(1024);
    expect(out.equals(asli)).toBe(false);
  });
  it("sesudah: hanya bila ada bukti lolos", async () => {
    const r = await panggil(B1, "sesudah");
    expect(r.status).toBe(200);
    expect((await sharp(Buffer.from(await r.arrayBuffer())).metadata()).exif).toBeUndefined();
    tolak404(await panggil(B6, "sesudah")); // bukti perlu_tinjau
    tolak404(await panggil(B9, "sesudah")); // tanpa bukti
  });
  it("foto ulang tanpa foto sendiri memakai foto asal; asal ditolak = 404", async () => {
    expect((await panggil(B7, "sebelum")).status).toBe(200);
    tolak404(await panggil(B8, "sebelum"));
  });
  it("ditolak, tanpa foto, path contoh tak ada di storage, rusak, bukan gambar = 404 no-store", async () => {
    for (const k of [B2, B3, B4, B5, B9]) tolak404(await panggil(k, "sebelum"));
  });
  it("kode dan jenis tidak valid / tidak ada = 404 no-store", async () => {
    for (const [k, j] of [
      ["ADH-999999", "sebelum"],
      [B1, "lain"],
      [B1, "SEBELUM"],
      [LAP[0], "sebelum"],
      ["../../etc/passwd", "sebelum"],
      ["ADH-89", "sebelum"],
      [`${B1}%2f..`, "sebelum"],
      ["", "sebelum"],
    ]) {
      tolak404(await panggil(k, j));
    }
  });
  it("query string apa pun = 404 no-store (anti cache busting), tanpa menyentuh DB", async () => {
    for (const q of ["?x=1", "?", "?v=2&w=3", "?%00"]) tolak404(await panggil(B1, "sebelum", q));
    expect((await panggil(B1, "sebelum")).status).toBe(200);
  });
  it("hanya nxtPkode/nxtPjenis bawaan Vercel (nilai sama dengan params) yang ditoleransi", async () => {
    expect((await panggil(B1, "sebelum", `?nxtPkode=${B1}&nxtPjenis=sebelum`)).status).toBe(200);
    expect((await panggil(B1, "sebelum", `?nxtPkode=${B1}`, HEAD)).status).toBe(200);
    for (const q of ["?nxtP%6Bode=" + B1, `?nxtPkode=${B1.replace("H", "%48")}`, `?nxtPkode=${B1}&nxtPkode=${B1}`, `?nxtPkode=${B1}&x=1`, "?nxtPkode=ADH-999999", `?nxtPjenis=sesudah`, `?nxtPkode=${B1}&nxtPkode=${B1}`]) tolak404(await panggil(B1, "sebelum", q));
  });
  it("laporan ditolak pada aduan hidup tidak pernah tampil", async () => {
    tolak404(await panggil(B10, "sebelum"));
  });
  it("HEAD: tanpa badan dan tanpa unduh; 200 hanya bila foto terdaftar, selain itu 404 no-store", async () => {
    const ok = await panggil(B1, "sebelum", "", HEAD);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("image/webp");
    expect(ok.headers.get("cache-control")).toBe("public, max-age=300, s-maxage=300");
    expect(ok.headers.get("x-content-type-options")).toBe("nosniff");
    expect((await ok.arrayBuffer()).byteLength).toBe(0);
    tolak404(await panggil(B2, "sebelum", "", HEAD));
    tolak404(await panggil(B9, "sesudah", "", HEAD));
    tolak404(await panggil(B10, "sebelum", "", HEAD));
    tolak404(await panggil(B1, "sebelum", "?x=1", HEAD));
    tolak404(await panggil("ADH-999999", "sebelum", "", HEAD));
  });
});
