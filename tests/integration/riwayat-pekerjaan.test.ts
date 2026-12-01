import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, bukti, kabupatenKota, kategori, opd, profil, riwayatStatus, tanggapan } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { bacaRiwayatPekerjaan, listRiwayatPekerjaan, RiwayatFilterTidakSahError } from "@/server/dal/riwayat-pekerjaan";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const wib = (s: string) => new Date(`2031-${s}+07:00`);
const KOTA = "Kota Uji Riwayat Pekerjaan";
const KODE = Array.from({ length: 40 }, (_, i) => `ADH-RPK-${String(i + 1).padStart(3, "0")}`);
let nKode = 0;
let opdA: string;
let opdB: string;
let katId: string;
let katNama: string;
let wargaId: string;
let wargaLain: string;
let p1: string;
let p2: string;
const K: Record<string, { id: string; kode: string }> = {};

const sesi = (role: SesiPengguna["role"], opdId: string | null, id = "00000000-0000-4000-8000-000000000001"): SesiPengguna => ({ id, role, opdId, nama: "Uji" });
const operatorA = () => sesi("operator", opdA);

async function buat(opdId: string | null, status: StatusAduan, o: Partial<typeof aduan.$inferInsert> = {}) {
  const [a] = await testDb
    .insert(aduan)
    .values({ kode: KODE[nKode++], kategoriId: katId, status, opdId, keparahan: 3, lokasi: { x: 120.9, y: -3.9 }, dibuatPada: wib("01-01T00:00:00"), ...o })
    .returning();
  return a;
}
const rw = (aduanId: string, dari: StatusAduan | null, ke: StatusAduan, pada: Date) =>
  testDb.insert(riwayatStatus).values({ aduanId, dari, ke, dibuatPada: pada });
const bk = (aduanId: string, petugasId: string, keputusan: "lolos" | "gagal" | null, pada: Date) =>
  testDb.insert(bukti).values({ aduanId, petugasId, fotoPath: "uji/r.jpg", lokasi: { x: 120.9, y: -3.9 }, keputusan, diambilPada: pada });

/** Aduan selesai: disposisi, penerimaan, riwayat selesai. */
async function selesai(nama: string, terima: string | null, selesaiPada: string, o: Partial<typeof aduan.$inferInsert> = {}) {
  const a = await buat(opdA, "selesai", o);
  K[nama] = { id: a.id, kode: a.kode };
  await rw(a.id, "menunggu_verifikasi", "didisposisikan", wib("01-02T00:00:00"));
  if (terima) await rw(a.id, "didisposisikan", "dikerjakan", wib(terima));
  await rw(a.id, "menunggu_cek_bukti", "selesai", wib(selesaiPada));
  return a;
}

async function hapusSisa() {
  await hapusAduanUji(KODE);
  const { data } = await auth.listUsers({ perPage: 1000 });
  for (const u of data.users.filter((x) => x.email?.startsWith("riwayat-uji-"))) await auth.deleteUser(u.id);
  const kotas = await testDb.select({ id: kabupatenKota.id }).from(kabupatenKota).where(eq(kabupatenKota.nama, KOTA));
  if (kotas.length) {
    const ids = kotas.map((k) => k.id);
    await testDb.delete(opd).where(inArray(opd.kabupatenKotaId, ids));
    await testDb.delete(kabupatenKota).where(inArray(kabupatenKota.id, ids));
  }
}

async function petugas(s: string) {
  const { data, error } = await auth.createUser({ email: `riwayat-uji-${s}@aduhai.test`, password: "sementara123", email_confirm: true });
  if (error) throw error;
  await testDb.insert(profil).values({ id: data.user.id, nama: `Petugas ${s}`, role: "petugas", opdId: opdA }).onConflictDoNothing();
  return data.user.id;
}

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusSisa();
  const [k] = await testDb.select().from(kategori).limit(1);
  katId = k.id;
  katNama = k.nama;
  const [w] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "warga")).limit(1);
  const [w2] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "admin")).limit(1);
  wargaId = w.id;
  wargaLain = w2.id;
  const [kota] = await testDb.insert(kabupatenKota).values({ nama: KOTA }).returning();
  const [a] = await testDb.insert(opd).values({ kabupatenKotaId: kota.id, nama: "Uji Riwayat A", singkatan: "URA" }).returning();
  const [b] = await testDb.insert(opd).values({ kabupatenKotaId: kota.id, nama: "Uji Riwayat B", singkatan: "URB" }).returning();
  opdA = a.id;
  opdB = b.id;
  p1 = await petugas("p1");
  p2 = await petugas("p2");

  // R1: lolos. Terima 2 Mar 20:00, lolos 3 Mar 08:00 -> 12 jam = 0,5 hari. Dua tanggapan.
  const r1 = await selesai("r1", "03-02T20:00:00", "03-03T10:00:00", { alamat: "Jl. Mawar 100% baru" });
  await bk(r1.id, p1, "lolos", wib("03-03T08:00:00"));
  await testDb.insert(tanggapan).values([
    { aduanId: r1.id, wargaId, nilai: "beres", bintang: 5 },
    { aduanId: r1.id, wargaId: wargaLain, nilai: "belum_beres", bintang: null },
  ]);
  // R2: p2, gagal lalu lolos; mulai dikerjakan 4 Mar 00:00 -> lolos 5 Mar 12:00 = 36 jam = 1,5 hari.
  const r2 = await selesai("r2", "03-04T12:00:00", "03-06T12:00:00", { mulaiDikerjakanPada: wib("03-04T00:00:00"), alamat: "Jl_Melati" });
  await bk(r2.id, p2, "gagal", wib("03-05T08:00:00"));
  await bk(r2.id, p2, "lolos", wib("03-05T12:00:00"));
  // R3: foto ulang lewat riwayat (tanpa bukti gagal); lolos p2 lebih awal, lolos TERAKHIR p1. Selesai 00:30 WIB 8 Mar.
  const r3 = await selesai("r3", "03-06T00:00:00", "03-08T00:30:00", { alamat: "Jl. Anggrek" });
  await rw(r3.id, "perlu_tinjau_bukti", "foto_ulang", wib("03-07T00:00:00"));
  await bk(r3.id, p2, "lolos", wib("03-07T12:00:00"));
  await bk(r3.id, p1, "lolos", wib("03-07T18:00:00"));
  // R4: laporan ulang (menang atas foto ulang). Selesai 10 Mar 12:00, anak ditolak 11 Mar, anak sah 14 Mar 13:00 -> 4 hari.
  const r4 = await selesai("r4", "03-08T00:00:00", "03-10T12:00:00");
  await bk(r4.id, p1, "gagal", wib("03-09T00:00:00"));
  await bk(r4.id, p1, "lolos", wib("03-09T06:00:00"));
  await buat(null, "ditolak", { aduanAsalId: r4.id, jenisUlang: "otomatis", dibuatPada: wib("03-11T00:00:00") });
  await buat(null, "menunggu_verifikasi", { aduanAsalId: r4.id, jenisUlang: "belum_beres", dibuatPada: wib("03-14T13:00:00") });
  // R5: legacy tanpa bukti sama sekali: hasil dan pengerjaan null; hanya terlihat oleh operator.
  await selesai("r5", "03-09T00:00:00", "03-12T12:00:00");
  // R6: bukti lolos tetapi tanpa penerimaan dan tanpa mulai: pengerjaanHari null.
  const r6 = await selesai("r6", null, "03-13T12:00:00");
  await bk(r6.id, p1, "lolos", wib("03-13T08:00:00"));
  // Tidak masuk: ditolak, dibuka kembali, selesai tanpa riwayat selesai, OPD lain.
  const x1 = await selesai("x1", "03-02T00:00:00", "03-03T00:00:00");
  await bk(x1.id, p1, "lolos", wib("03-02T12:00:00"));
  await testDb.update(aduan).set({ status: "ditolak" }).where(eq(aduan.id, x1.id));
  const x2 = await selesai("x2", "03-02T00:00:00", "03-03T00:00:00");
  await bk(x2.id, p1, "lolos", wib("03-02T12:00:00"));
  await testDb.update(aduan).set({ status: "dibuka_kembali" }).where(eq(aduan.id, x2.id));
  const x3 = await buat(opdA, "selesai");
  await bk(x3.id, p1, "lolos", wib("03-02T12:00:00"));
  const x4 = await buat(opdB, "selesai");
  K.x4 = { id: x4.id, kode: x4.kode };
  await rw(x4.id, "menunggu_cek_bukti", "selesai", wib("03-04T00:00:00"));
  await bk(x4.id, p1, "lolos", wib("03-03T12:00:00"));
});

afterAll(async () => {
  await hapusSisa();
  await closeTestDb();
});

const kodes = (r: { item: { kode: string }[] }) => r.item.map((i) => i.kode);
const urut = (...n: string[]) => n.map((x) => K[x].kode);

describe("listRiwayatPekerjaan operator", () => {
  it("hanya aduan selesai OPD sendiri, terbaru dulu, tanpa identitas pelapor", async () => {
    const r = await listRiwayatPekerjaan(operatorA(), { halaman: 1, ukuran: 10 });
    expect(r.total).toBe(6);
    expect(kodes(r)).toEqual(urut("r6", "r5", "r4", "r3", "r2", "r1"));
    for (const i of r.item) expect(Object.keys(i).sort()).toEqual(
      ["aduanId", "alamat", "hasil", "kategoriNama", "kode", "laporanUlangHari", "pengerjaanHari", "petugasNama", "selesaiPada", "tanggapan"].sort(),
    );
  });

  it("hasil, pengerjaan, tanggapan, petugas, laporan ulang", async () => {
    const r = await listRiwayatPekerjaan(operatorA(), { halaman: 1, ukuran: 10 });
    const per = (n: string) => r.item.find((i) => i.kode === K[n].kode)!;
    expect(per("r1")).toMatchObject({
      aduanId: K.r1.id, kategoriNama: katNama, hasil: "lolos", pengerjaanHari: 0.5, petugasNama: "Petugas p1", laporanUlangHari: null,
      tanggapan: { beres: 1, belumBeres: 1, rataBintang: 5 },
    });
    expect(per("r1").selesaiPada).toEqual(wib("03-03T10:00:00"));
    expect(per("r2")).toMatchObject({ hasil: "lolos_setelah_foto_ulang", pengerjaanHari: 1.5, petugasNama: "Petugas p2", tanggapan: { beres: 0, belumBeres: 0, rataBintang: null } });
    expect(per("r3")).toMatchObject({ hasil: "lolos_setelah_foto_ulang", petugasNama: "Petugas p1" });
    expect(per("r4")).toMatchObject({ hasil: "laporan_ulang", laporanUlangHari: 4 });
    expect(per("r5")).toMatchObject({ hasil: null, pengerjaanHari: null, petugasNama: null });
    expect(per("r6")).toMatchObject({ hasil: "lolos", pengerjaanHari: null });
  });

  it("filter hasil, cari (karakter khusus), tanggal Jakarta inklusif, dengan total", async () => {
    const h = await listRiwayatPekerjaan(operatorA(), { hasil: "lolos_setelah_foto_ulang", halaman: 1, ukuran: 10 });
    expect(h.total).toBe(2);
    expect(kodes(h)).toEqual(urut("r3", "r2"));
    expect((await listRiwayatPekerjaan(operatorA(), { hasil: "laporan_ulang", halaman: 1, ukuran: 10 })).total).toBe(1);
    expect((await listRiwayatPekerjaan(operatorA(), { hasil: "lolos", halaman: 1, ukuran: 10 })).total).toBe(2);

    expect(kodes(await listRiwayatPekerjaan(operatorA(), { cari: K.r2.kode.toLowerCase(), halaman: 1, ukuran: 10 }))).toEqual(urut("r2"));
    expect(kodes(await listRiwayatPekerjaan(operatorA(), { cari: "100%", halaman: 1, ukuran: 10 }))).toEqual(urut("r1"));
    expect(kodes(await listRiwayatPekerjaan(operatorA(), { cari: "%", halaman: 1, ukuran: 10 }))).toEqual(urut("r1"));
    expect(kodes(await listRiwayatPekerjaan(operatorA(), { cari: "l_M", halaman: 1, ukuran: 10 }))).toEqual(urut("r2"));
    expect(kodes(await listRiwayatPekerjaan(operatorA(), { cari: "   ", halaman: 1, ukuran: 10 }))).toHaveLength(6);

    // R3 selesai 00:30 WIB 8 Maret = 7 Maret UTC: tetap tanggal 8 Maret Jakarta.
    const hari = await listRiwayatPekerjaan(operatorA(), { dari: "2031-03-08", sampai: "2031-03-08", halaman: 1, ukuran: 10 });
    expect(kodes(hari)).toEqual(urut("r3"));
    expect(hari.total).toBe(1);
    const rentang = await listRiwayatPekerjaan(operatorA(), { dari: "2031-03-06", sampai: "2031-03-10", halaman: 1, ukuran: 10 });
    expect(kodes(rentang)).toEqual(urut("r4", "r3", "r2"));
    const gabung = await listRiwayatPekerjaan(operatorA(), { dari: "2031-03-06", sampai: "2031-03-10", hasil: "lolos_setelah_foto_ulang", halaman: 1, ukuran: 10 });
    expect(gabung.total).toBe(2);
  });

  it("tanggal tidak sah ditolak", async () => {
    for (const f of [{ dari: "2031-02-30" }, { sampai: "kemarin" }, { dari: "2031-03-10", sampai: "2031-03-01" }]) {
      await expect(listRiwayatPekerjaan(operatorA(), { ...f, halaman: 1, ukuran: 10 })).rejects.toBeInstanceOf(RiwayatFilterTidakSahError);
    }
  });

  it("paginasi: total tetap, ukuran dinormalisasi, halaman lewat batas kosong", async () => {
    const h1 = await listRiwayatPekerjaan(operatorA(), { halaman: 1, ukuran: 25 });
    expect(h1.total).toBe(6);
    // ukuran 7 tidak sah -> 10; halaman 0 -> 1
    expect((await listRiwayatPekerjaan(operatorA(), { halaman: 0, ukuran: 7 })).item).toHaveLength(6);
    const lewat = await listRiwayatPekerjaan(operatorA(), { halaman: 3, ukuran: 10 });
    expect(lewat.item).toEqual([]);
    expect(lewat.total).toBe(6);
    // Query inti: batas kecil memotong, total tetap penuh.
    const inti = await bacaRiwayatPekerjaan(operatorA(), {}, { limit: 2, offset: 2 });
    expect(kodes(inti)).toEqual(urut("r4", "r3"));
    expect(inti.total).toBe(6);
  });

  it("kosong untuk OPD tanpa riwayat", async () => {
    expect(await listRiwayatPekerjaan(sesi("operator", "00000000-0000-4000-8000-0000000000bb"), { halaman: 1, ukuran: 10 })).toEqual({ item: [], total: 0 });
    // Aduan OPD B hanya terlihat oleh operator B (dan petugas pemilik bukti), bukan operator A.
    expect(kodes(await listRiwayatPekerjaan(sesi("operator", opdB), { halaman: 1, ukuran: 10 }))).toEqual(urut("x4"));
  });
});

describe("listRiwayatPekerjaan petugas dan akses", () => {
  it("petugas: aduan dengan bukti lolos terakhir miliknya (lintas OPD), tanpa nama petugas", async () => {
    const r = await listRiwayatPekerjaan(sesi("petugas", opdA, p1), { halaman: 1, ukuran: 10 });
    expect(kodes(r)).toEqual(urut("r6", "r4", "r3", "x4", "r1"));
    expect(r.total).toBe(5);
    expect(r.item.every((i) => i.petugasNama === null)).toBe(true);
    const dua = await listRiwayatPekerjaan(sesi("petugas", opdA, p2), { halaman: 1, ukuran: 10 });
    expect(kodes(dua)).toEqual(urut("r2"));
    expect((await listRiwayatPekerjaan(sesi("petugas", opdA, p2), { hasil: "lolos", halaman: 1, ukuran: 10 })).total).toBe(0);
  });

  it("admin, warga, dan operator tanpa OPD ditolak", async () => {
    for (const s of [sesi("admin", null), sesi("warga", null), sesi("operator", null)]) {
      await expect(listRiwayatPekerjaan(s, { halaman: 1, ukuran: 10 })).rejects.toBeInstanceOf(AksesDitolakError);
    }
  });
});
