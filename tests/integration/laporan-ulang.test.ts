import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { aduan, kategori, laporan, opd, riwayatStatus } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { getDetailAduan } from "@/server/dal/admin-aduan";
import { gabungkanAduan } from "@/server/dal/duplikat";
import { type InputLaporan, buatLaporanBaru, jadikanAduanDariLaporan } from "@/server/dal/laporan";
import { cariAduanAsalOtomatis } from "@/server/dal/laporan-ulang";
import { catatTanggapan, listAduanPenutupan, listVerifikasiPerbaikan } from "@/server/dal/tanggapan";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, hapusLaporanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const HARI = 24 * 3600 * 1000;
const KODE = Array.from({ length: 6 }, (_, i) => `ADH-ULA-00${i + 1}`);
// Titik uji jauh dari seed dan dari uji lain (tepi timur).
const PUSAT = { lat: -7.8, lng: 112.4 };
const geser = (m: number) => ({ lat: PUSAT.lat + m / 111_320, lng: PUSAT.lng });
let warga: SesiPengguna;
let admin: SesiPengguna;
let opdId: string;
let kJalan: string;
let kDrainase: string;
const id: Record<string, string> = {};
const kodeBaru: string[] = [];
const kodeLaporan: string[] = [];

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

/** Fixture aduan di jarak `m` meter dari PUSAT. `hariLalu` null = tanpa riwayat selesai. */
async function fixture(
  kode: string,
  o: { status?: "selesai" | "selesai_terverifikasi" | "dikerjakan"; hariLalu?: number | null; m?: number; kat?: string; pada?: Date } = {},
) {
  const t = geser(o.m ?? 0);
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode,
      kategoriId: o.kat ?? kJalan,
      keparahan: 3,
      skorPrioritas: 40,
      status: o.status ?? "selesai",
      opdId,
      lokasi: { x: t.lng, y: t.lat },
    })
    .returning();
  id[kode] = a.id;
  if (o.hariLalu !== null) {
    const pada = o.pada ?? new Date(Date.now() - (o.hariLalu ?? 5) * HARI);
    await testDb.insert(riwayatStatus).values({ aduanId: a.id, dari: "menunggu_cek_bukti", ke: "selesai", dibuatPada: pada });
  }
  return a.id;
}

const hasilAi = { relevan: true, alasanTolak: null, kategoriKode: "jalan_jembatan" as const, jenisKerusakan: "lubang", keparahan: 3 as const, deskripsi: "Lubang" };
function input(titik: { lat: number; lng: number }, o: Partial<InputLaporan> = {}): InputLaporan {
  return { fotoPath: "uji/ula.jpg", titik, alamat: "Jl. Uji", deskripsi: "Lubang", kategoriKode: "jalan_jembatan", keparahan: 3, hasilAi, ...o };
}
async function lapor(i: InputLaporan) {
  const r = await buatLaporanBaru(warga, i);
  kodeLaporan.push(r.laporanKode);
  kodeBaru.push(r.aduan.kode);
  return r;
}
async function baca(aduanId: string) {
  const [a] = await testDb.select().from(aduan).where(eq(aduan.id, aduanId));
  return a;
}

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusAduanUji(KODE);
  warga = await sesiDari(AKUN_DEMO.warga.email);
  admin = await sesiDari(AKUN_DEMO.admin.email);
  opdId = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!.id;
  const ks = await testDb.select().from(kategori);
  kJalan = ks.find((k) => k.kode === "jalan_jembatan")!.id;
  kDrainase = ks.find((k) => k.kode === "drainase")!.id;
}, 60000);
async function bersih() {
  // Anak otomatis menunjuk fixture lewat aduan_asal_id: hapus anak lebih dulu (hapusAduanUji menangani urutan).
  await hapusAduanUji(kodeBaru);
  await hapusLaporanUji(kodeLaporan);
  await hapusAduanUji(KODE);
  kodeBaru.length = 0;
  kodeLaporan.length = 0;
}
afterEach(bersih);
afterAll(async () => {
  await bersih();
  await closeTestDb();
});

describe("laporan ulang otomatis: kirim langsung", () => {
  it("laporan biasa dalam 20 m dari aduan selesai 5 hari lalu tertaut otomatis", async () => {
    await fixture(KODE[0], { hariLalu: 5, m: 0 });
    const r = await lapor(input(geser(10)));
    const a = await baca(r.aduan!.id);
    expect(a.aduanAsalId).toBe(id[KODE[0]]);
    expect(a.jenisUlang).toBe("otomatis");
    expect(a.status).toBe("menunggu_verifikasi");
  });

  it("selesai_terverifikasi juga dihitung; jarak 21 m tidak", async () => {
    await fixture(KODE[0], { status: "selesai_terverifikasi", hariLalu: 5 });
    const dekat = await lapor(input(geser(19.5)));
    expect((await baca(dekat.aduan!.id)).aduanAsalId).toBe(id[KODE[0]]);
    const jauh = await lapor(input(geser(21)));
    const aj = await baca(jauh.aduan!.id);
    expect(aj.aduanAsalId).toBeNull();
    expect(aj.jenisUlang).toBeNull();
  });

  it("kategori lain, 181 hari, status aktif, dan tanpa riwayat selesai tidak tertaut; 179 hari tertaut", async () => {
    await fixture(KODE[0], { hariLalu: 5, m: 0, kat: kDrainase });
    expect((await baca((await lapor(input(geser(5)))).aduan!.id)).aduanAsalId).toBeNull();
    await bersih();

    await fixture(KODE[0], { hariLalu: 181 });
    expect((await baca((await lapor(input(geser(5)))).aduan!.id)).aduanAsalId).toBeNull();
    await bersih();

    await fixture(KODE[0], { hariLalu: 179 });
    expect((await baca((await lapor(input(geser(5)))).aduan!.id)).aduanAsalId).toBe(id[KODE[0]]);
    await bersih();

    await fixture(KODE[0], { status: "dikerjakan", hariLalu: 5 });
    expect((await baca((await lapor(input(geser(5)))).aduan!.id)).aduanAsalId).toBeNull();
    await bersih();

    await fixture(KODE[0], { status: "selesai", hariLalu: null });
    expect((await baca((await lapor(input(geser(5)))).aduan!.id)).aduanAsalId).toBeNull();
  });

  it("kotak prefilter tidak menyingkirkan aduan sedikit di dalam radius (ekuator, arah lintang)", async () => {
    const a = await fixture(KODE[0], { hariLalu: 5 });
    // 19,9 m ke utara dari titik pencarian (lat 0): satu derajat lintang di ekuator hanya sekitar 110.574 m, kurang dari 111.320 m.
    await testDb.execute(sql`update aduan set lokasi = ST_Project(ST_SetSRID(ST_MakePoint(112.4, 0), 4326)::geography, 19.9, 0)::geometry where id = ${a}`);
    const hasil = await testDb.transaction((tx) => cariAduanAsalOtomatis(tx, { kategoriId: kJalan, titik: { lat: 0, lng: 112.4 } }));
    expect(hasil).toBe(a);
  });

  it("kandidat ganda: selesai terbaru menang; waktu sama, yang terdekat menang", async () => {
    await fixture(KODE[0], { hariLalu: 30, m: 2 });
    await fixture(KODE[1], { hariLalu: 3, m: 15 });
    const r = await lapor(input(geser(0)));
    expect((await baca(r.aduan!.id)).aduanAsalId).toBe(id[KODE[1]]);
    await bersih();

    const pada = new Date(Date.now() - 4 * HARI);
    await fixture(KODE[0], { pada, m: 15 });
    await fixture(KODE[1], { pada, m: 3 });
    const r2 = await lapor(input(geser(0)));
    expect((await baca(r2.aduan!.id)).aduanAsalId).toBe(id[KODE[1]]);
  });

  it("cariAduanAsalOtomatis memakai pengaturan radius dan mengembalikan null bila tidak ada", async () => {
    await fixture(KODE[0], { hariLalu: 5, m: 0 });
    const a = await testDb.transaction((tx) => cariAduanAsalOtomatis(tx, { kategoriId: kJalan, titik: geser(10) }));
    expect(a).toBe(id[KODE[0]]);
    const b = await testDb.transaction((tx) => cariAduanAsalOtomatis(tx, { kategoriId: kJalan, titik: geser(500) }));
    expect(b).toBeNull();
  });
});

describe("laporan ulang otomatis: jalur cron", () => {
  it("laporan menunggu_ai yang diproses cron tertaut otomatis", async () => {
    await fixture(KODE[0], { hariLalu: 5 });
    const r = await lapor(input(geser(8), { hasilAi: null }));
    // buatLaporanBaru tidak lagi membuat `menunggu_ai`: kembalikan ke antrean cron (laporan legacy).
    await testDb
      .update(laporan)
      .set({ statusLaporan: "menunggu_ai", aduanId: null, hasilAi: null })
      .where(eq(laporan.kode, r.laporanKode));
    kodeBaru.splice(kodeBaru.indexOf(r.aduan.kode), 1);
    await hapusAduanUji([r.aduan.kode]);
    const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, r.laporanKode));
    const j = await jadikanAduanDariLaporan(l.id, hasilAi);
    expect("aduanKode" in j).toBe(true);
    const kode = (j as { aduanKode: string }).aduanKode;
    kodeBaru.push(kode);
    const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, kode));
    expect(a.aduanAsalId).toBe(id[KODE[0]]);
    expect(a.jenisUlang).toBe("otomatis");
  });
});

describe("laporan ulang otomatis: interaksi dengan fitur sub-rencana 05", () => {
  async function pelaporAsal(kode: string) {
    const [l] = await testDb
      .insert(laporan)
      .values({ kode: "LPR-ULA-001", aduanId: id[kode], pelaporId: warga.id, peran: "utama", fotoPath: "uji/ula-asal.jpg", lokasi: { x: PUSAT.lng, y: PUSAT.lat }, statusLaporan: "jadi_aduan" })
      .returning();
    kodeLaporan.push(l.kode);
  }

  it("belum beres membuat anak ber-jenis belum_beres, bukan otomatis, walau ada aduan selesai lain dekat", async () => {
    await fixture(KODE[0], { hariLalu: 2 });
    await fixture(KODE[1], { hariLalu: 1, m: 5 }); // lebih baru dan dekat: tidak boleh mempengaruhi anak penilaian
    await pelaporAsal(KODE[0]);
    const h = await catatTanggapan(warga, { aduanId: id[KODE[0]], nilai: "belum_beres", alasan: "Rusak lagi" });
    expect(h.ok && h.laporanUlang?.baru).toBe(true);
    if (!h.ok || !h.laporanUlang) throw new Error("tidak ok");
    kodeBaru.push(h.laporanUlang.kode);
    const a = await baca(h.laporanUlang.aduanId);
    expect(a.aduanAsalId).toBe(id[KODE[0]]);
    expect(a.jenisUlang).toBe("belum_beres");
  });

  it("belum beres bergabung ke anak otomatis yang aktif; daftar verifikasi dan detail admin memuatnya", async () => {
    await fixture(KODE[0], { hariLalu: 2 });
    await pelaporAsal(KODE[0]);
    const r = await lapor(input(geser(6)));
    const anak = r.aduan!.id;
    expect((await baca(anak)).jenisUlang).toBe("otomatis");

    const [daftar] = await listVerifikasiPerbaikan(warga, { tab: "semua" });
    expect(daftar.laporanUlang).toMatchObject({ id: anak, kode: r.aduan!.kode });

    const h = await catatTanggapan(warga, { aduanId: id[KODE[0]], nilai: "belum_beres", alasan: "Masih rusak" });
    expect(h.ok && h.laporanUlang).toMatchObject({ aduanId: anak, baru: false });
    // Tidak ada anak kedua; pelapor yang sama tidak dihitung dua kali.
    const anakSemua = await testDb.select().from(aduan).where(eq(aduan.aduanAsalId, id[KODE[0]]));
    expect(anakSemua).toHaveLength(1);
    expect(anakSemua[0].jenisUlang).toBe("otomatis"); // jenis anak tidak berubah

    const d = await getDetailAduan(admin, id[KODE[0]], { urlFoto: async () => ({}) });
    expect(d!.laporanUlang).toEqual([{ id: anak, kode: r.aduan!.kode, status: "menunggu_verifikasi", jenisUlang: "otomatis" }]);
    const dAnak = await getDetailAduan(admin, anak, { urlFoto: async () => ({}) });
    expect(dAnak!.aduanAsal).toEqual({ id: id[KODE[0]], kode: KODE[0], jenisUlang: "otomatis" });
  });

  it("anak otomatis aktif tidak menghalangi penutupan cron; hanya belum_beres yang menghalangi", async () => {
    await fixture(KODE[0], { hariLalu: 20 }); // masa 14 hari sudah lewat
    await lapor(input(geser(6)));
    expect(await listAduanPenutupan(10, { hanya: [id[KODE[0]]] })).toEqual([id[KODE[0]]]);
  });

  it("menggabungkan anak otomatis (menunggu_verifikasi) ke aduan lain berjalan normal", async () => {
    await fixture(KODE[0], { hariLalu: 5 });
    await fixture(KODE[1], { status: "dikerjakan", hariLalu: null, m: 100 });
    const r = await lapor(input(geser(6)));
    const g = await gabungkanAduan(admin, r.aduan!.id, id[KODE[1]]);
    expect(g.ok).toBe(true);
    expect((await baca(r.aduan!.id)).status).toBe("ditolak");
  });
});

describe("skema jenis_ulang", () => {
  it("check: jenis_ulang terisi bila dan hanya bila aduan_asal_id terisi", async () => {
    await fixture(KODE[0], { hariLalu: 5 });
    const t = geser(300);
    const v = { kategoriId: kJalan, keparahan: 3, status: "menunggu_verifikasi" as const, lokasi: { x: t.lng, y: t.lat } };
    await expect(testDb.insert(aduan).values({ ...v, kode: KODE[1], aduanAsalId: id[KODE[0]] })).rejects.toThrow();
    await expect(testDb.insert(aduan).values({ ...v, kode: KODE[2], jenisUlang: "otomatis" })).rejects.toThrow();
    await testDb.insert(aduan).values({ ...v, kode: KODE[3], aduanAsalId: id[KODE[0]], jenisUlang: "belum_beres" });
  });

  it("backfill migrasi: baris ber-asal tanpa jenis menjadi belum_beres, lalu check dipasang", async () => {
    await fixture(KODE[0], { hariLalu: 5 });
    const sentinel = new Error("rollback");
    await expect(
      testDb.transaction(async (tx) => {
        await tx.execute(sql`alter table aduan drop constraint aduan_jenis_ulang_asal`);
        const t = geser(300);
        await tx.insert(aduan).values({ kode: KODE[4], kategoriId: kJalan, keparahan: 3, status: "dikerjakan", lokasi: { x: t.lng, y: t.lat }, aduanAsalId: id[KODE[0]] });
        await tx.execute(sql`UPDATE "aduan" SET "jenis_ulang" = 'belum_beres' WHERE "aduan_asal_id" IS NOT NULL AND "jenis_ulang" IS NULL`);
        const [a] = await tx.select().from(aduan).where(eq(aduan.kode, KODE[4]));
        expect(a.jenisUlang).toBe("belum_beres");
        await tx.execute(sql`alter table aduan add constraint aduan_jenis_ulang_asal check ((jenis_ulang is null) = (aduan_asal_id is null))`);
        throw sentinel;
      }),
    ).rejects.toBe(sentinel);
  });
});
