import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { aduan, kendala, laporan, notifikasi, opd, pengaturan, perpanjangan, profil, tanggapan } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";

const m = vi.hoisted(() => ({ sesi: null as unknown }));
vi.mock("next/cache", async (impor) => ({
  ...(await impor<typeof import("next/cache")>()),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("@/server/auth", async (impor) => ({
  ...(await impor<typeof import("@/server/auth")>()),
  requireRole: vi.fn(async () => m.sesi),
}));

import { tandaiSemuaDibacaAksi } from "@/app/admin/actions";
import { tandaiSemuaDibacaOpdAksi } from "@/app/opd/actions";
import { tandaiSemuaDibacaPetugasAksi } from "@/app/petugas/actions";
import { aturAktifAkunDinas, aturTangguhWarga, simpanPrefNotifikasi as simpanPrefAdmin } from "@/server/dal/admin-kelola";
import { ubahStatusAduan } from "@/server/dal/aduan";
import { gabungkanAduan } from "@/server/dal/duplikat";
import { laporkanKendala, tindaklanjutiKendala } from "@/server/dal/kendala";
import { buatLaporanBaru, jadikanAduanDariLaporan, tolakLaporanMenungguAi } from "@/server/dal/laporan";
import { kirimNotifikasiTerjadwal, notifikasiKendala, notifikasiLaporanDigabung } from "@/server/dal/notifikasi";
import { gantiPetugas, kembalikanDisposisi } from "@/server/dal/opd-tugas";
import { ajukanPerpanjangan, putuskanPerpanjangan } from "@/server/dal/perpanjangan";
import { tolakAduan } from "@/server/dal/admin-aduan";
import { buatProfilWarga } from "@/server/dal/profil";
import { catatTanggapan } from "@/server/dal/tanggapan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, hapusLaporanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const FOTO = "uji/notifikasi-event.jpg";
const HASIL_AI = {
  relevan: true,
  alasanTolak: null,
  kategoriKode: "jalan_jembatan" as const,
  jenisKerusakan: "lubang",
  keparahan: 2 as const,
  deskripsi: "Lubang",
};
let admin: SesiPengguna;
let op: SesiPengguna;
let ptg: SesiPengguna;
let warga: SesiPengguna;
let warga2: SesiPengguna;
let ptg2: SesiPengguna;
let opdDpu: string;
let mulai: Date;
const prefAsli = new Map<string, unknown>();
const kodeAduan: string[] = [];
const kodeLaporan: string[] = [];
const idAduan: Record<string, string> = {};
const userBuatan: string[] = [];
const aturPref = (s: SesiPengguna, pref: Record<string, unknown> | null) =>
  testDb.update(profil).set({ prefNotifikasi: pref }).where(eq(profil.id, s.id));

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

async function userBaru(nama: string, peran: "warga" | "petugas"): Promise<SesiPengguna> {
  const { data, error } = await auth.createUser({
    email: `nev-${crypto.randomUUID()}@aduhai.test`,
    password: "rahasia-123456",
    email_confirm: true,
  });
  if (error) throw error;
  userBuatan.push(data.user.id);
  if (peran === "warga") await buatProfilWarga(data.user.id, nama);
  else await testDb.insert(profil).values({ id: data.user.id, nama, role: "petugas", opdId: opdDpu });
  return { id: data.user.id, role: peran, opdId: peran === "petugas" ? opdDpu : null, nama } as SesiPengguna;
}

let y = 0;
async function aduanBaru(nama: string, pelapor: SesiPengguna = warga) {
  y++;
  const r = await buatLaporanBaru(pelapor, {
    fotoPath: FOTO,
    titik: { lat: -7.2 - y / 200, lng: 111.2 + y / 300 },
    alamat: "Jl. Uji Event",
    deskripsi: "Lubang uji event",
    kategoriKode: "jalan_jembatan",
    keparahan: 2,
    hasilAi: HASIL_AI,
  });
  kodeLaporan.push(r.laporanKode);
  kodeAduan.push(r.aduan!.kode);
  idAduan[nama] = r.aduan!.id;
  return r.aduan!;
}

/** Aduan sampai `dikerjakan` oleh `petugas` (admin → OPD DPU → operator menugaskan). */
async function kerjakan(nama: string, petugas: SesiPengguna = ptg) {
  const a = await aduanBaru(nama);
  await ubahStatusAduan({ sesi: admin }, a.id, "didisposisikan", undefined, { opdId: opdDpu });
  await ubahStatusAduan({ sesi: op }, a.id, "dikerjakan", undefined, { petugasId: petugas.id, targetSelesai: tambahHari(hariIniJakarta(), 7) });
  return a;
}

/** Baris milik `penerima` yang dibuat sejak test mulai, saringan opsional per jenis dan tautan. */
async function rows(penerima: SesiPengguna, o: { jenis?: string; tautan?: string; kunciLike?: string } = {}) {
  return testDb
    .select()
    .from(notifikasi)
    .where(
      and(
        eq(notifikasi.penerimaId, penerima.id),
        sql`${notifikasi.dibuatPada} >= ${mulai.toISOString()}::timestamptz`,
        o.jenis ? eq(notifikasi.jenis, o.jenis) : undefined,
        o.tautan ? eq(notifikasi.tautan, o.tautan) : undefined,
        o.kunciLike ? sql`${notifikasi.kunci} like ${o.kunciLike}` : undefined,
      ),
    )
    .orderBy(desc(notifikasi.dibuatPada));
}

beforeAll(async () => {
  await seed(testDb, auth);
  mulai = new Date((await testDb.execute<{ t: string }>(sql`select now()::text as t`))[0].t);
  admin = await sesiDari(AKUN_DEMO.admin.email);
  op = await sesiDari(AKUN_DEMO.operator.email);
  ptg = await sesiDari(AKUN_DEMO.petugas.email);
  warga = await sesiDari(AKUN_DEMO.warga.email);
  opdDpu = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!.id;
  warga2 = await userBaru("Warga Dua Uji", "warga");
  ptg2 = await userBaru("Petugas Dua Uji", "petugas");
  for (const s of [admin, op, ptg, warga]) {
    const [p] = await testDb.select({ pref: profil.prefNotifikasi }).from(profil).where(eq(profil.id, s.id));
    prefAsli.set(s.id, p.pref);
    await aturPref(s, null);
  }
}, 90000);

afterAll(async () => {
  try {
    for (const [id, pref] of prefAsli) await testDb.update(profil).set({ prefNotifikasi: pref, aktif: true }).where(eq(profil.id, id));
    // Cron menulis untuk seluruh aduan seed; hapus semua baris bernomor kunci yang dibuat sejak test mulai.
    await testDb.execute(
      sql`delete from notifikasi where dibuat_pada >= ${mulai.toISOString()}::timestamptz
        and (kunci is not null or penerima_id in (${sql.join([admin, op, ptg, warga, warga2, ptg2].map((s) => sql`${s.id}::uuid`), sql`, `)}))`,
    );
    await hapusAduanUji(kodeAduan);
    // Anak laporan ulang dibuat di dalam test (kodenya tidak dilacak): hapus lewat laporan uji.
    await hapusLaporanUji(kodeLaporan);
    await testDb.delete(laporan).where(eq(laporan.fotoPath, FOTO));
    await testDb.execute(sql`delete from profil where id in (${sql.join([warga2, ptg2].map((s) => sql`${s.id}::uuid`), sql`, `)})`);
    for (const id of userBuatan) await auth.deleteUser(id);
  } finally {
    await closeTestDb();
  }
}, 60000);

describe("event: perpanjangan, kendala, ganti petugas", () => {
  it("keputusan perpanjangan (setuju dan tolak) -> operator OPD; aksi gagal tidak menulis apa pun", async () => {
    const a = await kerjakan("P1");
    const aju = await ajukanPerpanjangan(op, a.id, { tambahanHari: 2, alasan: "Menunggu material" });
    expect(aju.ok).toBe(true);
    const [p1] = await testDb.select().from(perpanjangan).where(eq(perpanjangan.aduanId, a.id)).orderBy(desc(perpanjangan.dibuatPada));
    expect((await putuskanPerpanjangan(admin, p1.id, { setujui: true })).ok).toBe(true);
    const r1 = await rows(op, { jenis: "keputusan_perpanjangan", tautan: `/opd/tugas/${a.id}` });
    expect(r1).toHaveLength(1);
    expect(r1[0]).toMatchObject({ kategori: "keputusan_admin", dibaca: false });
    expect(r1[0].judul).toContain(`(${a.kode})`);
    expect(await rows(admin, { jenis: "keputusan_perpanjangan" })).toHaveLength(0);

    const a2 = await kerjakan("P2");
    await ajukanPerpanjangan(op, a2.id, { tambahanHari: 1, alasan: "Cuaca buruk" });
    const [p2] = await testDb.select().from(perpanjangan).where(and(eq(perpanjangan.aduanId, a2.id), eq(perpanjangan.status, "diajukan")));
    expect((await putuskanPerpanjangan(admin, p2.id, { setujui: false, catatan: "Terlalu lama" })).ok).toBe(true);
    const r2 = await rows(op, { jenis: "keputusan_perpanjangan", tautan: `/opd/tugas/${a2.id}` });
    expect(r2).toHaveLength(1);
    expect(r2[0].judul).toContain("ditolak");

    // Keputusan yang ditolak aturan (sudah diputuskan): tidak ada baris tambahan.
    expect((await putuskanPerpanjangan(admin, p1.id, { setujui: false })).ok).toBe(false);
    expect(await rows(op, { jenis: "keputusan_perpanjangan", tautan: `/opd/tugas/${a.id}` })).toHaveLength(1);
  });

  it("kendala -> operator (tanpa isi catatan); tindak lanjut -> petugas, sekali saja", async () => {
    const a = await kerjakan("K1");
    const h = await laporkanKendala(ptg, { aduanId: a.id, alasan: "cuaca", catatan: "Hujan lebat, rahasia 081234567890" });
    expect(h.ok).toBe(true);
    const k = await rows(op, { jenis: "kendala", tautan: "/opd/tindak-lanjut" });
    const kA = k.filter((n) => n.judul.includes(`(${a.kode})`));
    expect(kA).toHaveLength(1);
    expect(kA[0].kategori).toBe("tugas");
    expect(`${kA[0].judul} ${kA[0].isi ?? ""}`).not.toContain("081234567890");

    const [kd] = await testDb.select().from(kendala).where(eq(kendala.aduanId, a.id));
    expect((await tindaklanjutiKendala(op, kd.id)).ok).toBe(true);
    expect((await tindaklanjutiKendala(op, kd.id)).ok).toBe(false);
    const t = (await rows(ptg, { jenis: "tindak_lanjut_kendala" })).filter((n) => n.judul.includes(`(${a.kode})`));
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ kategori: "tugas", tautan: `/petugas/aduan/${a.id}` });
    // Petugas lain tidak mendapat apa pun.
    expect(await rows(ptg2, { jenis: "tindak_lanjut_kendala" })).toHaveLength(0);
  });

  it("gantiPetugas: tugas_baru hanya ke petugas baru dan hanya bila berubah", async () => {
    const a = await kerjakan("G1");
    const sebelum = (await rows(ptg2, { jenis: "tugas_baru" })).length;
    expect((await gantiPetugas(op, a.id, ptg2.id)).ok).toBe(true);
    expect((await rows(ptg2, { jenis: "tugas_baru" })).filter((n) => n.judul.includes(`(${a.kode})`))).toHaveLength(1);
    // Petugas yang sama sekali lagi: tidak berubah, tidak ada baris baru.
    expect((await gantiPetugas(op, a.id, ptg2.id)).ok).toBe(true);
    expect((await rows(ptg2, { jenis: "tugas_baru" })).length).toBe(sebelum + 1);
    // Petugas lama: hanya tugas awal (dari status dikerjakan), tidak ada tambahan dari penggantian.
    expect((await rows(ptg, { jenis: "tugas_baru" })).filter((n) => n.judul.includes(`(${a.kode})`))).toHaveLength(1);
  });
});

describe("event: laporan digabung, ditolak, ulang", () => {
  it("digabung: pemilik setiap laporan yang pindah (utama dan pendukung) mendapat satu notifikasi", async () => {
    const s = await aduanBaru("S1");
    const t = await aduanBaru("T1");
    // warga2 mendukung S1 (laporan pendukung).
    await testDb.insert(laporan).values({
      kode: `LPR-NEV-${Date.now() % 100000}`,
      aduanId: s.id,
      pelaporId: warga2.id,
      peran: "pendukung",
      fotoPath: FOTO,
      lokasi: { x: 111.2, y: -7.2 },
      statusLaporan: "digabung",
    });
    kodeLaporan.push((await testDb.select({ k: laporan.kode }).from(laporan).where(eq(laporan.pelaporId, warga2.id)))[0].k);
    const h = await gabungkanAduan(admin, s.id, t.id, "Sama persis");
    expect(h.ok).toBe(true);
    const tautan = `/warga/aduan/${t.id}`;
    const w1 = await rows(warga, { jenis: "laporan_digabung", tautan });
    const w2 = await rows(warga2, { jenis: "laporan_digabung", tautan });
    expect(w1).toHaveLength(1);
    expect(w2).toHaveLength(1);
    expect(w1[0]).toMatchObject({ kategori: "status", dibaca: false });
    expect(w1[0].judul).toContain(`(${t.kode})`);
    // Bukan "ditolak" untuk laporan yang digabung.
    expect((await rows(warga, { jenis: "laporan_ditolak" })).filter((n) => n.judul.includes(`(${s.kode})`))).toHaveLength(0);
  });

  it("digabung ke tujuan yang ditutup (ditolak aturan): tidak ada notifikasi", async () => {
    const s = await aduanBaru("S2");
    const t = await aduanBaru("T2");
    await ubahStatusAduan({ sesi: admin }, t.id, "ditolak", "uji");
    const sebelum = (await rows(warga, { jenis: "laporan_digabung" })).length;
    expect((await gabungkanAduan(admin, s.id, t.id)).ok).toBe(false);
    expect((await rows(warga, { jenis: "laporan_digabung" })).length).toBe(sebelum);
  });

  it("ditolak admin: pemilik setiap laporan aduan itu, masing-masing satu", async () => {
    const a = await aduanBaru("R1");
    await testDb.insert(laporan).values({
      kode: `LPR-NEV-R${Date.now() % 100000}`,
      aduanId: a.id,
      pelaporId: warga2.id,
      peran: "pendukung",
      fotoPath: FOTO,
      lokasi: { x: 111.2, y: -7.2 },
      statusLaporan: "digabung",
    });
    kodeLaporan.push((await testDb.select({ k: laporan.kode }).from(laporan).where(eq(laporan.aduanId, a.id)))[1].k);
    await tolakAduan(admin, a.id, "Bukan wewenang kota");
    for (const w of [warga, warga2]) {
      const r = (await rows(w, { jenis: "laporan_ditolak" })).filter((n) => n.judul.includes(`(${a.kode})`));
      expect(r).toHaveLength(1);
      expect(r[0]).toMatchObject({ kategori: "status", tautan: `/warga/aduan/${a.id}` });
    }
  });

  it("ditolak AI (tolakLaporanMenungguAi dan jadikanAduanDariLaporan tidak relevan): pemilik laporan itu saja", async () => {
    const buat = async () => {
      y++;
      const r = await buatLaporanBaru(warga2, {
        fotoPath: FOTO,
        titik: { lat: -7.2 - y / 200, lng: 111.2 + y / 300 },
        alamat: "Jl. Uji AI",
        deskripsi: "Foto uji",
        kategoriKode: "jalan_jembatan",
        keparahan: 2,
        hasilAi: null,
      });
      kodeLaporan.push(r.laporanKode);
      // buatLaporanBaru tidak lagi membuat `menunggu_ai`: kembalikan ke antrean cron (laporan legacy).
      await testDb
        .update(laporan)
        .set({ statusLaporan: "menunggu_ai", aduanId: null, hasilAi: null })
        .where(eq(laporan.kode, r.laporanKode));
      await hapusAduanUji([r.aduan.kode]);
      const [l] = await testDb.select().from(laporan).where(eq(laporan.kode, r.laporanKode));
      return l;
    };
    const sebelumW = (await rows(warga, { jenis: "laporan_ditolak" })).length;
    const l1 = await buat();
    expect(await tolakLaporanMenungguAi(l1.id, "Foto hilang")).toBe(true);
    expect(await tolakLaporanMenungguAi(l1.id, "Foto hilang")).toBe(false);
    const l2 = await buat();
    expect((await bacaPengaturan()).tolakOtomatisTidakRelevan).toBe(true);
    const hasil = await jadikanAduanDariLaporan(l2.id, { ...HASIL_AI, relevan: false, alasanTolak: "Foto bukan kerusakan" });
    expect(hasil).toEqual({ ditolak: true });
    const w2 = await rows(warga2, { jenis: "laporan_ditolak" });
    expect(w2.filter((n) => n.judul.includes(l1.kode))).toHaveLength(1);
    expect(w2.filter((n) => n.judul.includes(l2.kode))).toHaveLength(1);
    expect(w2[0]).toMatchObject({ kategori: "status" });
    expect((await rows(warga, { jenis: "laporan_ditolak" })).length).toBe(sebelumW);
  });
});

describe("event: bukti ditinjau, penilaian, laporan ulang", () => {
  it("bukti perlu ditinjau -> petugas 'sedang ditinjau admin' (admin tetap satu)", async () => {
    const a = await kerjakan("B1");
    await ubahStatusAduan({ sesi: ptg }, a.id, "menunggu_cek_bukti");
    await ubahStatusAduan("sistem", a.id, "perlu_tinjau_bukti");
    const p = (await rows(ptg, { jenis: "bukti_ditinjau" })).filter((n) => n.judul.includes(`(${a.kode})`));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ kategori: "hasil_cek", tautan: `/petugas/aduan/${a.id}` });
    expect(p[0].judul + (p[0].isi ?? "")).toMatch(/ditinjau/i);
    const ad = (await rows(admin, { jenis: "bukti_ditinjau" })).filter((n) => n.judul.includes(`(${a.kode})`));
    expect(ad).toHaveLength(1);
  });

  async function selesaikan(nama: string) {
    const a = await kerjakan(nama);
    await ubahStatusAduan({ sesi: ptg }, a.id, "menunggu_cek_bukti");
    await ubahStatusAduan("sistem", a.id, "selesai");
    return a;
  }

  it("penilaian beres -> operator dan petugas, masing-masing satu", async () => {
    const a = await selesaikan("N1");
    const h = await catatTanggapan(warga, { aduanId: a.id, nilai: "beres", bintang: 5 });
    expect(h.ok).toBe(true);
    const o = (await rows(op, { jenis: "tanggapan" })).filter((n) => n.judul.includes(`(${a.kode})`));
    const p = (await rows(ptg, { jenis: "tanggapan" })).filter((n) => n.judul.includes(`(${a.kode})`));
    expect(o).toHaveLength(1);
    expect(p).toHaveLength(1);
    expect(o[0]).toMatchObject({ kategori: "hasil_cek", tautan: `/opd/tugas/${a.id}` });
    expect(p[0]).toMatchObject({ kategori: "hasil_cek", tautan: `/petugas/aduan/${a.id}` });
    expect(o[0].judul + (o[0].isi ?? "")).not.toContain(warga.nama);
    // Sudah menilai: ditolak, tidak menulis ulang.
    expect((await catatTanggapan(warga, { aduanId: a.id, nilai: "beres" })).ok).toBe(false);
    expect((await rows(op, { jenis: "tanggapan" })).filter((n) => n.judul.includes(`(${a.kode})`))).toHaveLength(1);
  });

  it("belum beres -> laporan ulang: operator asal satu notifikasi, petugas satu, admin satu", async () => {
    const a = await selesaikan("N2");
    const h = await catatTanggapan(warga, { aduanId: a.id, nilai: "belum_beres", alasan: "Lubang muncul lagi" });
    expect(h.ok).toBe(true);
    if (!h.ok || !h.laporanUlang) throw new Error("laporan ulang tidak dibuat");
    const anak = h.laporanUlang;
    kodeAduan.push(anak.kode);
    const semuaOp = (await rows(op)).filter((n) => ["laporan_ulang", "tanggapan"].includes(n.jenis) && n.judul.includes(`(${a.kode})`));
    expect(semuaOp).toHaveLength(1);
    expect(semuaOp[0].jenis).toBe("laporan_ulang");
    expect(semuaOp[0].tautan).toBe(`/opd/tugas/${a.id}`);
    expect((await rows(ptg, { jenis: "tanggapan" })).filter((n) => n.judul.includes(`(${a.kode})`))).toHaveLength(1);
    const ad = (await rows(admin)).filter((n) => n.tautan === `/admin/laporan-masuk?id=${anak.aduanId}`);
    expect(ad).toHaveLength(1);
    expect(ad[0].judul).toMatch(/ulang/i);
  });
});

describe("event: bukti lolos -> petugas, kembalikan -> admin", () => {
  it("bukti lolos (sistem selesai) -> petugas aduan itu satu notifikasi hasil cek", async () => {
    const a = await kerjakan("S1");
    await ubahStatusAduan({ sesi: ptg }, a.id, "menunggu_cek_bukti");
    await ubahStatusAduan("sistem", a.id, "selesai");
    const p = (await rows(ptg, { jenis: "aduan_selesai" })).filter((n) => n.judul.includes(`(${a.kode})`));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ kategori: "hasil_cek", tautan: `/petugas/aduan/${a.id}`, dibaca: false });
    // selesai -> selesai_terverifikasi tidak mengulang.
    await ubahStatusAduan("sistem", a.id, "selesai_terverifikasi");
    expect((await rows(ptg, { jenis: "aduan_selesai" })).filter((n) => n.judul.includes(`(${a.kode})`))).toHaveLength(1);
  });

  it("operator mengembalikan disposisi -> admin mendapat satu notifikasi (kategori laporan), warga tidak", async () => {
    const a = await aduanBaru("K1");
    await ubahStatusAduan({ sesi: admin }, a.id, "didisposisikan", undefined, { opdId: opdDpu });
    const sebelumW = (await rows(warga, { jenis: "aduan_dikembalikan" })).length;
    expect((await kembalikanDisposisi(op, a.id, { alasan: "Bukan kewenangan kami" })).ok).toBe(true);
    const ad = (await rows(admin, { jenis: "aduan_dikembalikan" })).filter((n) => n.judul.includes(`(${a.kode})`));
    expect(ad).toHaveLength(1);
    expect(ad[0]).toMatchObject({ kategori: "laporan", tautan: `/admin/laporan-masuk?id=${a.id}` });
    expect(ad[0].isi).toContain("Bukan kewenangan kami");
    expect((await rows(warga, { jenis: "aduan_dikembalikan" })).length).toBe(sebelumW);
  });
});

describe("event: aksi yang tidak mengubah apa pun tidak menulis notifikasi/log", () => {
  const logN = async (id: string) =>
    Number((await testDb.execute<{ n: number }>(sql`select count(*)::int n from log_aktivitas where objek_id = ${id}::uuid`))[0].n);

  it("aktif ke nilai yang sama (operator, petugas, warga): ok tanpa notifikasi dan tanpa log", async () => {
    const sebelum = {
      op: (await rows(op)).length,
      ptg: (await rows(ptg2)).length,
      warga: (await rows(warga2)).length,
      logOp: await logN(op.id),
      logPtg: await logN(ptg2.id),
      logWarga: await logN(warga2.id),
    };
    expect((await aturAktifAkunDinas(admin, op.id, true)).ok).toBe(true);
    expect((await aturAktifAkunDinas(admin, ptg2.id, true)).ok).toBe(true);
    expect((await aturTangguhWarga(admin, warga2.id, true, "Sudah aktif")).ok).toBe(true);
    expect({
      op: (await rows(op)).length,
      ptg: (await rows(ptg2)).length,
      warga: (await rows(warga2)).length,
      logOp: await logN(op.id),
      logPtg: await logN(ptg2.id),
      logWarga: await logN(warga2.id),
    }).toEqual(sebelum);
  });
});

describe("event: akun ditangguhkan / dinonaktifkan", () => {
  it("warga ditangguhkan lalu dipulihkan; petugas dan operator dinonaktifkan oleh yang berwenang", async () => {
    expect((await aturTangguhWarga(admin, warga2.id, false, "Pelanggaran berulang")).ok).toBe(true);
    const t = await rows(warga2, { jenis: "akun_ditangguhkan" });
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ kategori: "status", dibaca: false });
    await aturTangguhWarga(admin, warga2.id, true, "Sudah dipulihkan admin");
    expect(await rows(warga2, { jenis: "akun_dipulihkan" })).toHaveLength(1);

    await gantiPetugas(op, idAduan.G1, ptg.id); // petugas dua tidak lagi punya tugas aktif
    const nonaktif = await aturAktifAkunDinas(admin, ptg2.id, false);
    expect(nonaktif).toEqual({ ok: true });
    const p = await rows(ptg2, { jenis: "akun_dinonaktifkan" });
    expect(p).toHaveLength(1);
    expect(p[0].kategori).toBe("keputusan_admin");
    await aturAktifAkunDinas(admin, ptg2.id, true);
    expect(await rows(ptg2, { jenis: "akun_dipulihkan" })).toHaveLength(1);

    expect((await aturAktifAkunDinas(admin, op.id, false)).ok).toBe(true);
    expect(await rows(op, { jenis: "akun_dinonaktifkan" })).toHaveLength(1);
    await aturAktifAkunDinas(admin, op.id, true);
  });
});

describe("cron terjadwal: idempoten dan sesuai preferensi", () => {
  const hari = hariIniJakarta();
  const sekarang = new Date(`${hari}T10:00:00+07:00`);
  const kemarin = tambahHari(hari, -1);
  const lagiAtur = (aduanId: string, target: string) =>
    testDb.update(aduan).set({ targetSelesai: target }).where(eq(aduan.id, aduanId));

  it("lewat batas: dua cron bersamaan -> satu baris per penerima dengan kunci dan tautan per role", async () => {
    const a = await kerjakan("C1");
    const target = tambahHari(hari, -3);
    await lagiAtur(a.id, target);
    await Promise.all([kirimNotifikasiTerjadwal(sekarang), kirimNotifikasiTerjadwal(sekarang)]);
    await kirimNotifikasiTerjadwal(sekarang);
    const kunci = `lewat_batas:${a.id}:${target}`;
    const ad = await testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, admin.id), eq(notifikasi.kunci, kunci)));
    const o = await testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, op.id), eq(notifikasi.kunci, kunci)));
    expect(ad).toHaveLength(1);
    expect(o).toHaveLength(1);
    expect(ad[0]).toMatchObject({ jenis: "lewat_batas", kategori: "batas_waktu", tautan: `/admin/aduan/${a.id}` });
    expect(o[0]).toMatchObject({ jenis: "lewat_batas", kategori: "tugas", tautan: `/opd/tugas/${a.id}` });
    // Tidak ada baris "lewat_batas" lain untuk aduan itu.
    const semua = await testDb.execute<{ n: number }>(
      sql`select count(*)::int as n from notifikasi where jenis = 'lewat_batas' and kunci like ${`lewat_batas:${a.id}:%`}`,
    );
    expect(Number(semua[0].n)).toBe(2);
    // Target digeser (perpanjangan): pemberitahuan baru untuk target baru.
    const target2 = tambahHari(hari, -2);
    await lagiAtur(a.id, target2);
    await kirimNotifikasiTerjadwal(sekarang);
    expect(await testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, op.id), eq(notifikasi.kunci, `lewat_batas:${a.id}:${target2}`)))).toHaveLength(1);
  });

  it("saklar jam berhenti: bukti diperiksa yang lewat target diberi tahu hanya saat saklar mati", async () => {
    const a = await kerjakan("C1b");
    await ubahStatusAduan({ sesi: ptg }, a.id, "menunggu_cek_bukti");
    const target = tambahHari(hari, -4);
    await lagiAtur(a.id, target);
    const kunci = `lewat_batas:${a.id}:${target}`;
    const ada = async () =>
      (await testDb.select().from(notifikasi).where(and(eq(notifikasi.kunci, kunci), inArray(notifikasi.penerimaId, [admin.id, op.id])))).length;
    const [{ jam }] = await testDb.select({ jam: pengaturan.jamBerhentiSaatCek }).from(pengaturan);
    try {
      await testDb.update(pengaturan).set({ jamBerhentiSaatCek: true });
      await kirimNotifikasiTerjadwal(sekarang);
      expect(await ada()).toBe(0);
      await testDb.update(pengaturan).set({ jamBerhentiSaatCek: false });
      await kirimNotifikasiTerjadwal(sekarang);
      expect(await ada()).toBe(2);
    } finally {
      await testDb.update(pengaturan).set({ jamBerhentiSaatCek: jam });
    }
  });

  it("pengingat: operator dan petugas, tautan per role, sekali per target", async () => {
    const a = await kerjakan("C2");
    const target = tambahHari(hari, 1);
    await lagiAtur(a.id, target);
    await Promise.all([kirimNotifikasiTerjadwal(sekarang), kirimNotifikasiTerjadwal(sekarang)]);
    const kunci = `pengingat_batas:${a.id}:${target}`;
    const o = await testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, op.id), eq(notifikasi.kunci, kunci)));
    const p = await testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, ptg.id), eq(notifikasi.kunci, kunci)));
    expect(o).toHaveLength(1);
    expect(p).toHaveLength(1);
    expect(o[0]).toMatchObject({ jenis: "pengingat_batas", kategori: "tugas", tautan: `/opd/tugas/${a.id}` });
    expect(p[0]).toMatchObject({ jenis: "pengingat_batas", tautan: `/petugas/aduan/${a.id}` });
  });

  it("pengingat: petugas nonaktif tidak diberi pengingat, operator tetap", async () => {
    const a = await kerjakan("C2b");
    const target = tambahHari(hari, 1);
    await lagiAtur(a.id, target);
    await testDb.update(profil).set({ aktif: false }).where(eq(profil.id, ptg.id));
    try {
      await kirimNotifikasiTerjadwal(sekarang);
    } finally {
      await testDb.update(profil).set({ aktif: true }).where(eq(profil.id, ptg.id));
    }
    const kunci = `pengingat_batas:${a.id}:${target}`;
    expect(await testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, ptg.id), eq(notifikasi.kunci, kunci)))).toHaveLength(0);
    expect(await testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, op.id), eq(notifikasi.kunci, kunci)))).toHaveLength(1);
  });

  it("preferensi mati -> tidak ada baris untuk penerima itu, penerima lain tetap", async () => {
    const a = await kerjakan("C3");
    const target = tambahHari(hari, -4);
    await lagiAtur(a.id, target);
    await aturPref(op, { batasWaktu: false });
    await aturPref(admin, { lewatBatas: false });
    await kirimNotifikasiTerjadwal(sekarang);
    const kunci = `lewat_batas:${a.id}:${target}`;
    expect(await testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, op.id), eq(notifikasi.kunci, kunci)))).toHaveLength(0);
    expect(await testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, admin.id), eq(notifikasi.kunci, kunci)))).toHaveLength(0);
    await aturPref(op, null);
    await aturPref(admin, null);
  });

  it("ringkasan harian: sekali per admin per hari, menghitung aduan berbeda", async () => {
    // Satu aduan yang selesai lalu terverifikasi kemarin: dihitung satu, bukan dua.
    const a = await kerjakan("C4");
    await ubahStatusAduan({ sesi: ptg }, a.id, "menunggu_cek_bukti");
    await ubahStatusAduan("sistem", a.id, "selesai");
    await ubahStatusAduan("sistem", a.id, "selesai_terverifikasi");
    await testDb.transaction(async (tx) => {
      await tx.execute(sql`alter table riwayat_status disable trigger riwayat_status_append_only`);
      await tx.execute(
        sql`update riwayat_status set dibuat_pada = (${kemarin}::date + time '12:00') at time zone 'Asia/Jakarta' where aduan_id = ${a.id} and ke in ('selesai', 'selesai_terverifikasi')`,
      );
      await tx.execute(sql`alter table riwayat_status enable trigger riwayat_status_append_only`);
    });
    const [{ n }] = await testDb.execute<{ n: number }>(
      sql`select count(distinct aduan_id)::int as n from riwayat_status where ke in ('selesai', 'selesai_terverifikasi')
          and (dibuat_pada at time zone 'Asia/Jakarta')::date = ${kemarin}::date`,
    );
    const kunci = `ringkasan:${hari}`;
    await testDb.execute(sql`delete from notifikasi where kunci = ${kunci}`);
    await aturPref(admin, { ringkasanHarian: true });
    await Promise.all([kirimNotifikasiTerjadwal(sekarang), kirimNotifikasiTerjadwal(sekarang)]);
    const r = await testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, admin.id), eq(notifikasi.kunci, kunci)));
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ jenis: "ringkasan_harian", kategori: "laporan", tautan: "/admin" });
    expect(r[0].judul).toContain(`${Number(n)} selesai`);
    await aturPref(admin, null);
  });

  it("masa penilaian tinggal 3 hari: hanya pelapor yang belum menilai, sekali per aduan dan warga", async () => {
    const { masaTanggapanHari } = await bacaPengaturan();
    const buatSelesai = async (nama: string, sisaHari: number) => {
      const a = await kerjakan(nama);
      await ubahStatusAduan({ sesi: ptg }, a.id, "menunggu_cek_bukti");
      await ubahStatusAduan("sistem", a.id, "selesai");
      await testDb.transaction(async (tx) => {
        await tx.execute(sql`alter table riwayat_status disable trigger riwayat_status_append_only`);
        await tx.execute(
          sql`update riwayat_status set dibuat_pada = now() - make_interval(hours => ${(masaTanggapanHari - sisaHari) * 24}) where aduan_id = ${a.id} and ke = 'selesai'`,
        );
        await tx.execute(sql`alter table riwayat_status enable trigger riwayat_status_append_only`);
      });
      return a;
    };
    const dekat = await buatSelesai("M1", 2);
    const jauh = await buatSelesai("M2", 6);
    const sudah = await buatSelesai("M3", 2);
    await testDb.insert(tanggapan).values({ aduanId: sudah.id, wargaId: warga.id, nilai: "beres" });
    // warga2 ikut melapor di aduan `dekat` dan belum menilai.
    await testDb.insert(laporan).values({
      kode: `LPR-NEV-M${Date.now() % 100000}`,
      aduanId: dekat.id,
      pelaporId: warga2.id,
      peran: "pendukung",
      fotoPath: FOTO,
      lokasi: { x: 111.2, y: -7.2 },
      statusLaporan: "digabung",
    });
    kodeLaporan.push((await testDb.select({ k: laporan.kode }).from(laporan).where(eq(laporan.aduanId, dekat.id)))[1].k);
    await Promise.all([kirimNotifikasiTerjadwal(sekarang), kirimNotifikasiTerjadwal(sekarang)]);
    await kirimNotifikasiTerjadwal(sekarang);
    const ada = (w: SesiPengguna, a: { id: string }) =>
      testDb.select().from(notifikasi).where(and(eq(notifikasi.penerimaId, w.id), eq(notifikasi.kunci, `masa_penilaian:${a.id}`)));
    const n1 = await ada(warga, dekat);
    expect(n1).toHaveLength(1);
    expect(n1[0]).toMatchObject({ jenis: "masa_penilaian", kategori: "penilaian", tautan: `/warga/verifikasi?kode=${dekat.kode}` });
    expect(await ada(warga2, dekat)).toHaveLength(1);
    expect(await ada(warga, jauh)).toHaveLength(0);
    expect(await ada(warga, sudah)).toHaveLength(0);
    // Jam yang disuntik dipakai juga untuk jendela penilaian: 4 hari kemudian, `jauh` (sisa 6 hari) tinggal 2 hari.
    await kirimNotifikasiTerjadwal(new Date(Date.now() + 4 * 86_400_000));
    expect(await ada(warga, jauh)).toHaveLength(1);
  });
});

describe("atomik dengan aksi utama", () => {
  it("transaksi aksi dibatalkan setelah notifikasi ditulis -> tidak ada notifikasi yatim", async () => {
    const a = await kerjakan("X1");
    const sebelumOp = (await rows(op, { jenis: "kendala" })).length;
    const sebelumW = (await rows(warga, { jenis: "laporan_digabung" })).length;
    const [l] = await testDb.select().from(laporan).where(eq(laporan.aduanId, a.id));
    await expect(
      testDb.transaction(async (tx) => {
        await notifikasiKendala(tx as never, a.id, "cuaca");
        await notifikasiLaporanDigabung(tx as never, [l.id], a.id);
        throw new Error("aksi gagal");
      }),
    ).rejects.toThrow("aksi gagal");
    expect((await rows(op, { jenis: "kendala" })).length).toBe(sebelumOp);
    expect((await rows(warga, { jenis: "laporan_digabung" })).length).toBe(sebelumW);
  });
});

describe("tandaiSemuaDibaca*Aksi dan simpan preferensi admin", () => {
  it("kategori tak dikenal ditolak dengan pesan validasi (per role)", async () => {
    m.sesi = admin;
    const a = await tandaiSemuaDibacaAksi({ kategori: "ngawur" });
    expect(a).toMatchObject({ ok: false });
    // Kategori role lain pun tidak sah.
    expect(await tandaiSemuaDibacaAksi({ kategori: "tugas" })).toMatchObject({ ok: false });
    expect(await tandaiSemuaDibacaAksi({ kategori: "laporan" })).toMatchObject({ ok: true });
    m.sesi = op;
    expect(await tandaiSemuaDibacaOpdAksi({ kategori: "laporan" as never })).toMatchObject({ ok: false });
    expect(await tandaiSemuaDibacaOpdAksi({ kategori: "tugas" })).toMatchObject({ ok: true });
    m.sesi = ptg;
    expect(await tandaiSemuaDibacaPetugasAksi({ kategori: "ngawur" as never })).toMatchObject({ ok: false });
    expect(await tandaiSemuaDibacaPetugasAksi({ kategori: "tugas" })).toMatchObject({ ok: true });
  });

  it("simpan preferensi admin menggabung ke jsonb tersimpan dan tidak menyimpan kunci wajib", async () => {
    await aturPref(admin, { kunciLain: true });
    const h = await simpanPrefAdmin(admin, {
      laporanBaru: false,
      laporanKritis: true,
      buktiDitinjau: false,
      perpanjangan: false,
      lewatBatas: true,
      ringkasanHarian: true,
      browser: true,
      email: false,
      whatsapp: false,
    });
    expect(h.ok).toBe(true);
    const [p] = await testDb.select({ pref: profil.prefNotifikasi }).from(profil).where(eq(profil.id, admin.id));
    const pref = p.pref as Record<string, unknown>;
    expect(pref.kunciLain).toBe(true);
    expect(pref.laporanBaru).toBe(false);
    expect(pref.ringkasanHarian).toBe(true);
    expect("buktiDitinjau" in pref).toBe(false);
    expect("perpanjangan" in pref).toBe(false);
    await aturPref(admin, null);
  });
});
