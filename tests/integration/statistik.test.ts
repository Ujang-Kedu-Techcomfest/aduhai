import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray, sql } from "drizzle-orm";
import { aduan, kategori, kecamatan, laporan, profil, riwayatStatus } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import {
  bacaStatistikMentah,
  buktiPertamaSql,
  getStatistikPublikTanpaCache,
  listPeringkatWilayahTanpaCache,
  listTitikRawanTanpaCache,
  persenBulat,
  petakanStatistik,
  rataSatuDesimal,
  responsSql,
} from "@/server/dal/statistik";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, hapusLaporanUji, testDb } from "./helpers";

const JAM = 3600 * 1000;
const HARI = 24 * JAM;
const T0 = new Date("2030-03-04T01:00:00Z");
const KODE = Array.from({ length: 40 }, (_, i) => `ADH-STT-${String(i + 1).padStart(3, "0")}`);
const KODE_LAPORAN = ["LPR-STT-001", "LPR-STT-002", "LPR-STT-003", "LPR-STT-004", "LPR-STT-005"];
let nKode = 0;
const kodeBaru = () => KODE[nKode++];

let katA: { id: string; nama: string };
let katB: { id: string; nama: string };
let kecA: { id: string; nama: string };
let kecB: { id: string; nama: string };
let pelaporId: string;

async function buat(
  status: StatusAduan,
  o: { kategoriId?: string; lat?: number; lng?: number; kecamatanId?: string | null; dibuatPada?: Date; asalId?: string } = {},
) {
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode: kodeBaru(),
      kategoriId: o.kategoriId ?? katA.id,
      status,
      keparahan: 3,
      lokasi: { x: o.lng ?? 120.5, y: o.lat ?? -3.5 },
      kecamatanId: o.kecamatanId ?? null,
      dibuatPada: o.dibuatPada ?? new Date(Date.now() - 2 * HARI),
      ...(o.asalId ? { aduanAsalId: o.asalId, jenisUlang: "otomatis" as const } : {}),
    })
    .returning();
  return a;
}
async function rwy(aduanId: string, dari: StatusAduan | null, ke: StatusAduan, jam: number) {
  await testDb.insert(riwayatStatus).values({ aduanId, dari, ke, dibuatPada: new Date(T0.getTime() + jam * JAM) });
}
async function lap(kode: string, aduanId: string | null, peran: "utama" | "pendukung", status: "menunggu_ai" | "menunggu_verifikasi" | "digabung" | "jadi_aduan" | "ditolak") {
  await testDb.insert(laporan).values({
    kode,
    aduanId,
    pelaporId,
    peran,
    lokasi: { x: 120.5, y: -3.5 },
    statusLaporan: status,
  });
}

beforeAll(async () => {
  await seed(testDb, adminAuthClient());
  await hapusAduanUji(KODE);
  await hapusLaporanUji(KODE_LAPORAN);
  const kats = await testDb.select().from(kategori).limit(2);
  [katA, katB] = kats;
  const kecs = await testDb.select().from(kecamatan).limit(2);
  [kecA, kecB] = kecs;
  const [p] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "warga")).limit(1);
  pelaporId = p.id;
});
afterAll(async () => {
  await hapusAduanUji(KODE);
  await hapusLaporanUji(KODE_LAPORAN);
  await closeTestDb();
});

describe("pemetaan murni (data kosong tidak 0)", () => {
  it("persenBulat dan rataSatuDesimal: penyebut 0 atau tanpa data menjadi null", () => {
    expect(persenBulat(0, 0)).toBeNull();
    expect(persenBulat(3, 0)).toBeNull();
    expect(persenBulat(1, 3)).toBe(33);
    expect(persenBulat(2, 3)).toBe(67);
    expect(persenBulat(0, 5)).toBe(0);
    expect(rataSatuDesimal(null)).toBeNull();
    expect(rataSatuDesimal(Number.NaN)).toBeNull();
    expect(rataSatuDesimal(1.25)).toBe(1.3);
    expect(rataSatuDesimal(0)).toBe(0);
  });

  it("petakanStatistik: basis kosong menghasilkan angka 0 untuk hitungan dan null untuk persen dan respons", () => {
    expect(
      petakanStatistik({
        totalLaporan: 0, totalAduan: 0, selesai: 0, terverifikasi: 0, laporanDigabung: 0,
        pernahSelesai: 0, terverifikasiPernahSelesai: 0, jumlahRespons: 0, detikRespons: 0, titikRawan: 0,
      }),
    ).toEqual({
      totalLaporan: 0, totalAduan: 0, selesai: 0, terverifikasi: 0, persenTerverifikasi: null,
      laporanDigabung: 0, responsJam: null, titikRawan: 0,
    });
  });

  it("petakanStatistik: respons dirata-rata dalam jam satu desimal", () => {
    const h = petakanStatistik({
      totalLaporan: 5, totalAduan: 4, selesai: 3, terverifikasi: 1, laporanDigabung: 1,
      pernahSelesai: 3, terverifikasiPernahSelesai: 1, jumlahRespons: 2, detikRespons: 3600 + 7200 * 1, titikRawan: 2,
    });
    expect(h.persenTerverifikasi).toBe(33);
    expect(h.responsJam).toBe(1.5);
  });
});

describe("getStatistikPublikTanpaCache: delta terhadap baseline", () => {
  it("hitungan, persen, laporan digabung, respons, dan titik rawan", async () => {
    const awal = await bacaStatistikMentah();
    const awalPublik = await getStatistikPublikTanpaCache();

    const a1 = await buat("selesai_terverifikasi");
    await rwy(a1.id, "menunggu_cek_bukti", "selesai", 1);
    await rwy(a1.id, "selesai", "selesai_terverifikasi", 2);
    const a2 = await buat("selesai");
    await rwy(a2.id, "menunggu_cek_bukti", "selesai", 1);
    const a3 = await buat("ditolak");
    await rwy(a3.id, "menunggu_verifikasi", "ditolak", 1);
    await buat("menunggu_verifikasi");
    // Terverifikasi tanpa riwayat selesai: dihitung terverifikasi, tetapi bukan "pernah selesai".
    await buat("selesai_terverifikasi");
    // Ditolak yang pernah selesai (data aneh) tidak dihitung pernah selesai.
    const a6 = await buat("ditolak");
    await rwy(a6.id, "selesai", "selesai", 1);

    await lap(KODE_LAPORAN[0], a1.id, "utama", "jadi_aduan");
    await lap(KODE_LAPORAN[1], a1.id, "pendukung", "digabung");
    await lap(KODE_LAPORAN[2], a3.id, "utama", "jadi_aduan"); // aduan ditolak: tidak dihitung
    await lap(KODE_LAPORAN[3], null, "utama", "ditolak"); // ditolak AI: tidak dihitung
    await lap(KODE_LAPORAN[4], null, "utama", "menunggu_ai");

    // Respons: R1 2 jam; R2 dikembalikan lalu diposisikan ulang, hanya pasangan terakhir sebelum penerimaan pertama (2 jam),
    // penerimaan susulan tidak dihitung; R3 hanya baris historis (tidak dihitung); R4 4 jam.
    const r1 = await buat("dikerjakan");
    await rwy(r1.id, "menunggu_verifikasi", "didisposisikan", 0);
    await rwy(r1.id, "didisposisikan", "dikerjakan", 2);
    const r2 = await buat("selesai");
    await rwy(r2.id, "menunggu_verifikasi", "didisposisikan", 0);
    await rwy(r2.id, "didisposisikan", "menunggu_verifikasi", 1);
    await rwy(r2.id, "menunggu_verifikasi", "didisposisikan", 10);
    await rwy(r2.id, "didisposisikan", "dikerjakan", 12);
    await rwy(r2.id, "menunggu_cek_bukti", "dikerjakan", 30);
    await rwy(r2.id, "menunggu_verifikasi", "didisposisikan", 40);
    await rwy(r2.id, "didisposisikan", "dikerjakan", 50);
    const r3 = await buat("dikerjakan");
    await rwy(r3.id, "menunggu_cek_bukti", "dikerjakan", 5);
    const r4 = await buat("dikerjakan");
    await rwy(r4.id, "menunggu_verifikasi", "didisposisikan", 3);
    await rwy(r4.id, "didisposisikan", "dikerjakan", 7);

    const akhir = await bacaStatistikMentah();
    const akhirPublik = await getStatistikPublikTanpaCache();
    // aduan baru: a1 a2 a4 a5 (non-ditolak, non-respons) = 4, plus r1 r2 r3 r4 = 8
    expect(akhir.totalAduan - awal.totalAduan).toBe(8);
    expect(akhir.totalLaporan - awal.totalLaporan).toBe(3);
    expect(akhir.laporanDigabung - awal.laporanDigabung).toBe(1);
    // selesai: a1 (tv), a2, a5 (tv), r2 (selesai) = 4; terverifikasi: a1, a5 = 2
    expect(akhir.selesai - awal.selesai).toBe(4);
    expect(akhir.terverifikasi - awal.terverifikasi).toBe(2);
    // pernah selesai (bukan ditolak): a1, a2 = 2; yang terverifikasi di antaranya: a1 = 1
    expect(akhir.pernahSelesai - awal.pernahSelesai).toBe(2);
    expect(akhir.terverifikasiPernahSelesai - awal.terverifikasiPernahSelesai).toBe(1);
    expect(akhir.jumlahRespons - awal.jumlahRespons).toBe(3);
    expect(Math.round(akhir.detikRespons - awal.detikRespons)).toBe(2 * 3600 + 2 * 3600 + 4 * 3600);

    expect(akhirPublik.persenTerverifikasi).toBe(persenBulat(akhir.terverifikasiPernahSelesai, akhir.pernahSelesai));
    expect(akhirPublik.responsJam).toBe(rataSatuDesimal(akhir.detikRespons / akhir.jumlahRespons / 3600));
    expect(akhirPublik.totalAduan - awalPublik.totalAduan).toBe(8);
    expect(akhirPublik.titikRawan).toBe(akhir.titikRawan);
    expect(Object.keys(akhirPublik).sort()).toEqual(
      ["laporanDigabung", "persenTerverifikasi", "responsJam", "selesai", "terverifikasi", "titikRawan", "totalAduan", "totalLaporan"].sort(),
    );
  });
});

describe("responsSql dan buktiPertamaSql (potongan SQL bersama)", () => {
  it("responsSql: satu baris per aduan dengan opd_id, diterima_pada, detik", async () => {
    const r = await buat("dikerjakan");
    await rwy(r.id, "menunggu_verifikasi", "didisposisikan", 0);
    await rwy(r.id, "didisposisikan", "dikerjakan", 1.5);
    const rows = await testDb.execute<{ aduan_id: string; opd_id: string | null; diterima_pada: Date; detik: number }>(
      sql`select * from ${responsSql()} r where r.aduan_id = ${r.id}`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].detik).toBeCloseTo(5400, 3);
    expect(rows[0].opd_id).toBeNull();
    expect(new Date(rows[0].diterima_pada).getTime()).toBe(T0.getTime() + 1.5 * JAM);
  });

  it("buktiPertamaSql: bukti pertama (diambil_pada, id) per aduan beserta keputusan", async () => {
    const r = await buat("selesai");
    const [petugas] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "petugas")).limit(1);
    const { bukti } = await import("@/db/schema");
    await testDb.insert(bukti).values([
      { aduanId: r.id, petugasId: petugas.id, fotoPath: "uji/stt-2.jpg", lokasi: { x: 120.5, y: -3.5 }, keputusan: "lolos", diambilPada: new Date(T0.getTime() + 5 * JAM) },
      { aduanId: r.id, petugasId: petugas.id, fotoPath: "uji/stt-1.jpg", lokasi: { x: 120.5, y: -3.5 }, keputusan: "gagal", diambilPada: new Date(T0.getTime() + 1 * JAM) },
    ]);
    const rows = await testDb.execute<{ aduan_id: string; opd_id: string | null; petugas_id: string; diambil_pada: Date; keputusan: string }>(
      sql`select * from ${buktiPertamaSql()} b where b.aduan_id = ${r.id}`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].keputusan).toBe("gagal");
    expect(rows[0].petugas_id).toBe(petugas.id);
    expect(new Date(rows[0].diambil_pada).getTime()).toBe(T0.getTime() + JAM);
  });
});

describe("listTitikRawanTanpaCache", () => {
  const dekat = (p: { lat: number; lng: number }, lat: number, lng: number) =>
    Math.abs(p.lat - lat) < 0.0006 && Math.abs(p.lng - lng) < 0.0006;
  // 1 m ~ 1/111195 derajat lintang.
  const M = 1 / 111195;

  it("rantai 3 aduan (45 m + 45 m) menjadi satu klaster; ditolak, lama, kategori lain, dan hanya 2 titik tidak", async () => {
    const L = -7.77, G = 110.95;
    const asal = await buat("selesai", { lat: -7.6, lng: 110.8 });
    const asalDitolak = await buat("ditolak", { lat: -7.6, lng: 110.8 });
    // a adalah anak dari asal ditolak: tetap anggota klaster, tetapi bukan laporan ulang.
    const a = await buat("didisposisikan", { lat: L, lng: G, kecamatanId: null, asalId: asalDitolak.id });
    const b = await buat("didisposisikan", { lat: L + 45 * M, lng: G, asalId: asal.id });
    const c = await buat("dikerjakan", { lat: L + 90 * M, lng: G });
    await buat("ditolak", { lat: L + 20 * M, lng: G });
    await buat("didisposisikan", { lat: L + 30 * M, lng: G, dibuatPada: new Date(Date.now() - 400 * HARI) });
    // kategori lain: 2 titik di tempat yang sama, tidak membentuk klaster dan tidak menyumbang ke klaster A
    await buat("didisposisikan", { kategoriId: katB.id, lat: L, lng: G });
    await buat("didisposisikan", { kategoriId: katB.id, lat: L + 10 * M, lng: G });
    const daftar = await listTitikRawanTanpaCache({ limit: 1000 });
    const ketemu = daftar.filter((t) => dekat(t.pusat, L + 45 * M, G));
    expect(ketemu).toHaveLength(1);
    expect(ketemu[0]).toMatchObject({ kategoriNama: katA.nama, kecamatanNama: null, jumlahAduan: 3, jumlahUlang: 1 });
    expect(ketemu[0].pusat.lat).toBeCloseTo(L + 45 * M, 4);
    expect(ketemu[0].pusat.lng).toBeCloseTo(G, 4);
    const terakhir = Math.max(...[a, b, c].map((x) => x.dibuatPada.getTime()));
    expect(ketemu[0].aduanTerakhirPada.getTime()).toBe(terakhir);
    expect(Object.keys(ketemu[0]).sort()).toEqual(
      ["aduanTerakhirPada", "jumlahAduan", "jumlahUlang", "kategoriNama", "kecamatanNama", "pusat"].sort(),
    );
  });

  it("batas 50 m: 40 m tersambung, 60 m tidak; klaster minimal 3 aduan", async () => {
    const L = -7.77, G = 111.05;
    await buat("didisposisikan", { lat: L, lng: G });
    await buat("didisposisikan", { lat: L + 40 * M, lng: G });
    await buat("didisposisikan", { lat: L + 100 * M, lng: G }); // 60 m dari titik kedua
    const daftar = await listTitikRawanTanpaCache({ limit: 1000 });
    expect(daftar.filter((t) => dekat(t.pusat, L + 40 * M, G))).toHaveLength(0);
    // titik ketiga mendekat (45 m dari kedua): sekarang 3 titik tersambung
    await buat("didisposisikan", { lat: L + 85 * M, lng: G });
    const daftar2 = await listTitikRawanTanpaCache({ limit: 1000 });
    const k = daftar2.filter((t) => dekat(t.pusat, L + 60 * M, G));
    expect(k).toHaveLength(1);
    expect(k[0].jumlahAduan).toBe(4);
  });

  it("kategori berbeda di titik yang sama membentuk klaster terpisah; kecamatan terbanyak yang non-null", async () => {
    const L = -7.77, G = 111.15;
    for (const [kat, n] of [[katA, 0], [katB, 1]] as const) {
      void n;
      await buat("didisposisikan", { kategoriId: kat.id, lat: L, lng: G, kecamatanId: kecA.id });
      await buat("didisposisikan", { kategoriId: kat.id, lat: L + 40 * M, lng: G, kecamatanId: kecA.id });
      await buat("didisposisikan", { kategoriId: kat.id, lat: L + 80 * M, lng: G, kecamatanId: kecB.id });
    }
    const daftar = await listTitikRawanTanpaCache({ limit: 1000 });
    const k = daftar.filter((t) => dekat(t.pusat, L + 40 * M, G));
    expect(k).toHaveLength(2);
    expect(k.map((x) => x.kategoriNama).sort()).toEqual([katA.nama, katB.nama].sort());
    expect(k.every((x) => x.jumlahAduan === 3 && x.kecamatanNama === kecA.nama)).toBe(true);
  });

  it("terbanyak dulu dan limit membatasi; titikRawan publik sama dengan jumlah klaster", async () => {
    const semua = await listTitikRawanTanpaCache({ limit: 100000 });
    const jumlah = semua.map((t) => t.jumlahAduan);
    expect(jumlah).toEqual([...jumlah].sort((x, y) => y - x));
    expect(await listTitikRawanTanpaCache({ limit: 1 })).toHaveLength(1);
    expect((await bacaStatistikMentah()).titikRawan).toBe(semua.length);
  });
});

describe("listPeringkatWilayahTanpaCache", () => {
  it("jumlah aduan non-ditolak per kecamatan, kategori terbanyak, dan jumlah aktif", async () => {
    const awal = await listPeringkatWilayahTanpaCache({ limit: 1000 });
    const nilaiAwal = awal.find((w) => w.kecamatanNama === kecB.nama);
    await buat("didisposisikan", { kecamatanId: kecB.id, kategoriId: katB.id });
    await buat("dikerjakan", { kecamatanId: kecB.id, kategoriId: katB.id });
    await buat("selesai", { kecamatanId: kecB.id, kategoriId: katB.id });
    await buat("ditolak", { kecamatanId: kecB.id, kategoriId: katB.id });
    await buat("selesai_terverifikasi", { kecamatanId: kecB.id, kategoriId: katB.id, dibuatPada: new Date(Date.now() - 400 * HARI) });
    const akhir = await listPeringkatWilayahTanpaCache({ limit: 1000 });
    const w = akhir.find((x) => x.kecamatanNama === kecB.nama)!;
    expect(w.jumlah - (nilaiAwal?.jumlah ?? 0)).toBe(3);
    expect(w.aktif - (nilaiAwal?.aktif ?? 0)).toBe(2);
    const jumlah = akhir.map((x) => x.jumlah);
    expect(jumlah).toEqual([...jumlah].sort((x, y) => y - x));
    expect(await listPeringkatWilayahTanpaCache({ limit: 1 })).toHaveLength(1);
    expect(Object.keys(w).sort()).toEqual(["aktif", "jumlah", "kategoriNama", "kecamatanNama"]);
  });
});

void inArray;
