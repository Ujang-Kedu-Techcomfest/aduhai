import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, bukti, kabupatenKota, kategori, opd, profil, riwayatStatus, tanggapan } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import { tambahHari, hariIniJakarta } from "@/lib/tanggal";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { getBerandaOperator } from "@/server/dal/beranda-opd";
import { listTugasAktif, listTugasMasuk } from "@/server/dal/opd-tugas";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const NOW = new Date("2031-03-15T12:00:00+07:00");
const wib = (s: string) => new Date(`2031-${s}+07:00`);
const KOTA = "Kota Uji Beranda OPD";
const KODE = Array.from({ length: 60 }, (_, i) => `ADH-BOP-${String(i + 1).padStart(3, "0")}`);
let nKode = 0;
const HARI = hariIniJakarta();
const rel = (n: number) => tambahHari(HARI, n);
let opdA: string;
let opdB: string;
let katId: string;
let petA: string;
let wargaId: string;
let wargaLain: string;
const K: Record<string, string> = {};

const sesi = (role: SesiPengguna["role"], opdId: string | null): SesiPengguna => ({
  id: "00000000-0000-4000-8000-000000000001",
  role,
  opdId,
  nama: "Uji",
});
const operatorA = () => sesi("operator", opdA);

async function buat(opdId: string | null, status: StatusAduan, o: Partial<typeof aduan.$inferInsert> = {}) {
  const kode = KODE[nKode++];
  const [a] = await testDb
    .insert(aduan)
    .values({ kode, kategoriId: katId, status, opdId, keparahan: 3, lokasi: { x: 120.9, y: -3.9 }, dibuatPada: wib("01-01T00:00:00"), ...o })
    .returning();
  return a;
}
const rw = (aduanId: string, dari: StatusAduan | null, ke: StatusAduan, pada: Date, catatan?: string) =>
  testDb.insert(riwayatStatus).values({ aduanId, dari, ke, dibuatPada: pada, catatan });
const bk = (aduanId: string, keputusan: "lolos" | "gagal" | null, pada: Date) =>
  testDb.insert(bukti).values({ aduanId, petugasId: petA, fotoPath: "uji/b.jpg", lokasi: { x: 120.9, y: -3.9 }, keputusan, diambilPada: pada });

async function hapusSisa() {
  await hapusAduanUji(KODE);
  const { data } = await auth.listUsers({ perPage: 1000 });
  for (const u of data.users.filter((x) => x.email?.startsWith("beranda-opd-uji-"))) await auth.deleteUser(u.id);
  const kotas = await testDb.select({ id: kabupatenKota.id }).from(kabupatenKota).where(eq(kabupatenKota.nama, KOTA));
  if (kotas.length) {
    const ids = kotas.map((k) => k.id);
    await testDb.delete(opd).where(inArray(opd.kabupatenKotaId, ids));
    await testDb.delete(kabupatenKota).where(inArray(kabupatenKota.id, ids));
  }
}

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusSisa();
  const [k] = await testDb.select().from(kategori).limit(1);
  katId = k.id;
  const [w] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "warga")).limit(1);
  const [w2] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "admin")).limit(1);
  wargaId = w.id;
  wargaLain = w2.id;
  const [kota] = await testDb.insert(kabupatenKota).values({ nama: KOTA }).returning();
  const [a] = await testDb.insert(opd).values({ kabupatenKotaId: kota.id, nama: "Uji Beranda A", singkatan: "UBA" }).returning();
  const [b] = await testDb.insert(opd).values({ kabupatenKotaId: kota.id, nama: "Uji Beranda B", singkatan: "UBB" }).returning();
  opdA = a.id;
  opdB = b.id;
  const { data, error } = await auth.createUser({ email: "beranda-opd-uji-p@aduhai.test", password: "sementara123", email_confirm: true });
  if (error) throw error;
  petA = data.user.id;
  await testDb.insert(profil).values({ id: petA, nama: "Petugas Beranda", role: "petugas", opdId: opdA }).onConflictDoNothing();

  const mk = async (nama: string, status: StatusAduan, skor: number, target: string | null, o: Partial<typeof aduan.$inferInsert> = {}) => {
    const x = await buat(opdA, status, { skorPrioritas: skor, targetSelesai: target, petugasId: status === "didisposisikan" ? null : petA, alamat: `Jl ${nama}`, ...o });
    K[nama] = x.id;
    return x;
  };
  await mk("m1", "didisposisikan", 50, rel(5));
  await mk("m2", "didisposisikan", 70, rel(-1)); // masuk yang sudah lewat target: lewat batas (aturan kinerja)
  await mk("d1", "dikerjakan", 90, rel(1));
  await mk("d2", "dikerjakan", 90, rel(10));
  await mk("d3", "dikerjakan", 80, rel(-3));
  const d4 = await mk("d4", "dibuka_kembali", 10, rel(2));
  await bk(d4.id, "lolos", wib("01-02T00:00:00"));
  await mk("d5", "dikerjakan", 5, rel(3));
  const f1 = await mk("f1", "foto_ulang", 60, rel(7));
  await rw(f1.id, "perlu_tinjau_bukti", "foto_ulang", wib("01-03T00:00:00"), "Foto buram");
  await mk("c1", "menunggu_cek_bukti", 40, rel(-5));
  await mk("c2", "perlu_tinjau_bukti", 40, rel(-5));
  await mk("s1", "selesai", 40, rel(-9));
  await mk("x1", "ditolak", 40, rel(-9));
  await buat(opdB, "dikerjakan", { skorPrioritas: 99, targetSelesai: rel(-4) });

  // Kinerja bulan ini (Maret 2031): 2 selesai, 1 dari 2 lolos pertama, bintang 5 dan 3, satu laporan ulang.
  const sel = async (d: string, t: string, s: string, keputusan: Array<["lolos" | "gagal", string]>) => {
    const x = await buat(opdA, "selesai", { petugasId: petA });
    await rw(x.id, "menunggu_verifikasi", "didisposisikan", wib(d));
    await rw(x.id, "didisposisikan", "dikerjakan", wib(t));
    for (const [kp, pada] of keputusan) await bk(x.id, kp, wib(pada));
    await rw(x.id, "menunggu_cek_bukti", "selesai", wib(s));
    return x;
  };
  const k1 = await sel("03-02T08:00:00", "03-02T20:00:00", "03-03T10:00:00", [["lolos", "03-03T08:00:00"]]);
  const k2 = await sel("03-03T00:00:00", "03-04T12:00:00", "03-06T12:00:00", [["gagal", "03-05T08:00:00"], ["lolos", "03-05T12:00:00"]]);
  await testDb.insert(tanggapan).values([
    { aduanId: k1.id, wargaId, nilai: "beres", bintang: 5, dibuatPada: wib("03-10T00:00:00") },
    { aduanId: k2.id, wargaId, nilai: "beres", bintang: 3, dibuatPada: wib("03-11T00:00:00") },
  ]);
  void wargaLain;
  await buat(null, "menunggu_verifikasi", { aduanAsalId: k1.id, jenisUlang: "otomatis", dibuatPada: wib("03-10T09:00:00") });
});

afterAll(async () => {
  await hapusSisa();
  await closeTestDb();
});

describe("getBerandaOperator", () => {
  it("hitungan, kerjakan dulu, dan perlu perhatian milik OPD sendiri", async () => {
    const b = await getBerandaOperator(operatorA());
    expect(b.tugasMasuk).toBe(2);
    expect(b.dikerjakan).toBe(6); // d1-d5 + f1
    expect(b.mendekatiBatas).toBe(2); // d1 (1 hari), d4 (2 hari); d3 sudah lewat, d5 3 hari
    expect(b.menungguHasilCek).toBe(2);
    expect(b.perluTindakLanjut).toBe(1);
    expect(b.lewatBatas).toBe(2); // d3 dan m2; beku, selesai, ditolak tidak dihitung
    expect(b.kerjakanDulu.map((t) => t.id)).toEqual([K.d1, K.d2, K.d3, K.f1, K.d4]); // skor desc, lalu sisaHari
    expect(b.kerjakanDulu[0]).toMatchObject({ kode: expect.any(String), titik: { lat: -3.9, lng: 120.9 }, petugasNama: "Petugas Beranda", sisaHari: 1 });
    expect(b.perluPerhatian.map((p) => [p.aduanId, p.jenis, p.keterangan])).toEqual([
      [K.d1, "mendekati_batas", "Sisa 1 hari, belum ada foto bukti"],
      [K.d4, "mendekati_batas", "Sisa 2 hari"],
      [K.f1, "foto_ulang", "Foto buram"],
    ]);
  });

  it("konsisten dengan listTugasAktif dan listTugasMasuk", async () => {
    const op = operatorA();
    const [b, dk, mc, masuk] = await Promise.all([
      getBerandaOperator(op),
      listTugasAktif(op, { status: "dikerjakan" }),
      listTugasAktif(op, { status: "menunggu_cek" }),
      listTugasMasuk(op),
    ]);
    expect(b.dikerjakan).toBe(dk.length);
    expect(b.menungguHasilCek).toBe(mc.length);
    expect(b.tugasMasuk).toBe(masuk.length);
    expect(b.perluTindakLanjut).toBe(dk.filter((t) => t.status === "foto_ulang").length);
    expect(b.mendekatiBatas).toBe(dk.filter((t) => t.sisaHari !== null && t.sisaHari >= 0 && t.sisaHari <= 2).length);
    expect(b.lewatBatas).toBe(dk.filter((t) => t.sisaHari !== null && t.sisaHari < 0).length + masuk.filter((t) => t.targetSelesai! < HARI).length);
    expect(dk.every((t) => t.titik.lat === -3.9 && t.titik.lng === 120.9)).toBe(true);
  });

  it("kinerja ringkas bulan ini dari perhitungan bersama", async () => {
    const b = await getBerandaOperator(operatorA(), { sekarang: NOW });
    expect(b.kinerjaBulanIni).toEqual({ selesai: 2, lolosPertama: 50, kepuasan: 4, laporanUlang: 1 });
  });

  it("OPD tanpa data: nol dan null, tanpa pembagian nol", async () => {
    const b = await getBerandaOperator(sesi("operator", opdB), { sekarang: NOW });
    expect(b.tugasMasuk).toBe(0);
    expect(b.kinerjaBulanIni).toEqual({ selesai: 0, lolosPertama: null, kepuasan: null, laporanUlang: 0 });
    const kosong = await getBerandaOperator(sesi("operator", "00000000-0000-4000-8000-0000000000aa"), { sekarang: NOW });
    expect(kosong.kerjakanDulu).toEqual([]);
    expect(kosong.perluPerhatian).toEqual([]);
  });

  it("selain operator ditolak", async () => {
    for (const r of ["admin", "petugas", "warga"] as const) {
      await expect(getBerandaOperator(sesi(r, opdA))).rejects.toBeInstanceOf(AksesDitolakError);
    }
    await expect(getBerandaOperator(sesi("operator", null))).rejects.toBeInstanceOf(AksesDitolakError);
  });
});
