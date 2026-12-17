import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { aduan, kategori, kecamatan, laporan, opd, profil, riwayatStatus, tanggapan } from "@/db/schema";
import { kirimTanggapanAksi } from "@/app/warga/verifikasi/actions";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { createAdminClient } from "@/lib/supabase/admin";
import { tambahHari, hariIniJakarta } from "@/lib/tanggal";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { AksesDitolakError, ubahStatusAduan } from "@/server/dal/aduan";
import { muatLaporanPendukungUntukAduan, muatRingkasanAduanWarga } from "@/app/warga/laporanku/muat-pendukung";
import { disposisikanAduan, getDetailAduan } from "@/server/dal/admin-aduan";
import { pathFotoSebelumAduan } from "@/server/dal/bukti";
import { gabungkanAduan, listKandidatSerupa } from "@/server/dal/duplikat";
import { dukungAduan, hitungLaporanSejak, listAduanDekat } from "@/server/dal/laporan";
import { getDetailTugasPetugas, listTugasPetugas } from "@/server/dal/petugas";
import { buatProfilWarga } from "@/server/dal/profil";
import { listVerifikasiPerbaikan } from "@/server/dal/tanggapan";
import { hapusFotoLaporan, simpanFotoLaporan } from "@/server/foto";
import { prosesTanggapan } from "@/server/tanggapan/kirim";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const m = vi.hoisted(() => ({ revalidateTag: vi.fn(), sesi: null as unknown }));
vi.mock("next/cache", async (impor) => ({ ...(await impor<typeof import("next/cache")>()), revalidateTag: m.revalidateTag }));
vi.mock("@/server/foto", async (impor) => ({
  ...(await impor<typeof import("@/server/foto")>()),
  urlFotoLaporan: async (paths: string[]) => Object.fromEntries(paths.map((x) => [x, `https://uji/${x}`])),
}));
vi.mock("@/server/auth", async (impor) => ({
  ...(await impor<typeof import("@/server/auth")>()),
  requireRole: vi.fn(async () => m.sesi),
}));

const auth = adminAuthClient();
const HARI = 24 * 3600 * 1000;
const KODE = Array.from({ length: 4 }, (_, i) => `ADH-TGK-00${i + 1}`);
const PESAN = {
  bukan: "Aduan tidak ditemukan atau bukan laporan Anda.",
  status: "Aduan ini belum bisa dinilai.",
  masa: "Masa penilaian sudah berakhir.",
  sudah: "Anda sudah menilai perbaikan ini.",
  alasan: "Alasan 5–500 karakter.",
  bintang: "Bintang harus 1–5.",
  bintangBelum: "Bintang hanya untuk perbaikan yang sudah beres.",
};
const ALASAN = "Lubang muncul lagi setelah hujan";
const LOKASI = { x: 111.7, y: -7.7 };
let utama: SesiPengguna;
let dua: SesiPengguna;
let tiga: SesiPengguna;
let asing: SesiPengguna;
let admin: SesiPengguna;
let operatorDpu: SesiPengguna;
let petugas: SesiPengguna;
let dpuId: string;
let kat: typeof kategori.$inferSelect;
let kecamatanId: string;
const id: Record<string, string> = {};
const users: string[] = [];
const tersimpan: string[] = [];

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const fotoFile = () => new File([JPEG], "f.jpg", { type: "image/jpeg" });
const adaFoto = async (p: string) => !(await createAdminClient().storage.from("laporan").download(p)).error;

function deps() {
  return {
    simpanFoto: vi.fn(async (f: Parameters<typeof simpanFotoLaporan>[0]) => {
      const p = await simpanFotoLaporan(f);
      tersimpan.push(p);
      return p;
    }),
    hapusFoto: vi.fn((p: string) => hapusFotoLaporan(p)),
    dataPublikBerubah: vi.fn(),
  };
}
async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}
async function userBaru(nama: string): Promise<SesiPengguna> {
  const { data, error } = await auth.createUser({
    email: `tgk-${crypto.randomUUID()}@aduhai.test`,
    password: "rahasia-123456",
    email_confirm: true,
  });
  if (error) throw error;
  users.push(data.user.id);
  await buatProfilWarga(data.user.id, nama);
  return { id: data.user.id, role: "warga", opdId: null, nama };
}

type StatusUji = (typeof aduan.$inferInsert)["status"];
async function buat(
  kode: string,
  o: { status?: StatusUji; hariLalu?: number | null; offsetDetik?: number; asalId?: string } = {},
): Promise<string> {
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode,
      kategoriId: kat.id,
      keparahan: 4,
      skorPrioritas: 42,
      status: o.status ?? "selesai",
      alamat: `Jl. ${kode}`,
      opdId: dpuId,
      petugasId: petugas.id,
      targetSelesai: "2026-11-01",
      kecamatanId,
      lokasi: LOKASI,
      aduanAsalId: o.asalId,
      jenisUlang: o.asalId ? "belum_beres" : undefined,
    })
    .returning();
  id[kode] = a.id;
  if (o.hariLalu !== null) {
    const pada = new Date(Date.now() - (o.hariLalu ?? 1) * HARI + (o.offsetDetik ?? 0) * 1000);
    await testDb.insert(riwayatStatus).values({ aduanId: a.id, dari: "menunggu_cek_bukti", ke: "selesai", dibuatPada: pada });
  }
  return a.id;
}
let nLap = 0;
async function lap(aduanId: string, s: SesiPengguna, peran: "utama" | "pendukung", foto: string | null = `uji/tgk-${nLap}.jpg`) {
  nLap++;
  const [l] = await testDb
    .insert(laporan)
    .values({
      kode: `LPR-TGK-${String(nLap).padStart(4, "0")}`,
      aduanId,
      pelaporId: s.id,
      peran,
      fotoPath: foto,
      lokasi: LOKASI,
      statusLaporan: peran === "utama" ? "jadi_aduan" : "digabung",
      dibuatPada: new Date(Date.now() - 20 * HARI),
    })
    .returning();
  return l;
}
/** Aduan selesai dengan utama, dua, tiga sebagai pelapor. */
async function buatLengkap(o: Parameters<typeof buat>[1] = {}, kode = KODE[0]): Promise<string> {
  const a = await buat(kode, o);
  await lap(a, utama, "utama");
  await lap(a, dua, "pendukung");
  await lap(a, tiga, "pendukung");
  return a;
}
const beres = (aduanId: string, o: Record<string, unknown> = {}) =>
  ({ aduanId, nilai: "beres", ...o }) as Parameters<typeof prosesTanggapan>[1];
const belum = (aduanId: string, o: Record<string, unknown> = {}) =>
  ({ aduanId, nilai: "belum_beres", alasan: ALASAN, ...o }) as Parameters<typeof prosesTanggapan>[1];

const ambil = async (aduanId: string) => (await testDb.select().from(aduan).where(eq(aduan.id, aduanId)))[0];
const anakDari = (aduanId: string) => testDb.select().from(aduan).where(eq(aduan.aduanAsalId, aduanId)).orderBy(asc(aduan.dibuatPada));
const laporanDari = (aduanId: string) =>
  testDb.select().from(laporan).where(eq(laporan.aduanId, aduanId)).orderBy(asc(laporan.dibuatPada));
const tanggapanDari = (aduanId: string) =>
  testDb.select().from(tanggapan).where(eq(tanggapan.aduanId, aduanId)).orderBy(asc(tanggapan.dibuatPada));
const riwayatDari = (aduanId: string) =>
  testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, aduanId)).orderBy(asc(riwayatStatus.dibuatPada));

/** Tunggu sampai `n` koneksi lain tertahan kunci (barrier). */
async function tungguTertahan(n: number) {
  for (let i = 0; i < 200; i++) {
    const [r] = await testDb.execute<{ n: number }>(sql`
      select count(*)::int as n from pg_stat_activity
      where datname = current_database() and pid <> pg_backend_pid() and wait_event_type = 'Lock'`);
    if (Number(r.n) >= n) return;
    await new Promise((ok) => setTimeout(ok, 25));
  }
  throw new Error(`barrier: tidak ada ${n} permintaan yang tertahan`);
}
/** Tahan kunci baris aduan selagi semua `mulai` diantrekan berurutan, lalu (opsional) `sebelumLepas`, lalu lepas. */
async function serempak<T>(
  aduanId: string,
  mulai: Array<() => Promise<T>>,
  sebelumLepas?: (tx: Parameters<Parameters<typeof testDb.transaction>[0]>[0]) => Promise<unknown>,
): Promise<PromiseSettledResult<T>[]> {
  const janji: Promise<T>[] = [];
  await testDb.transaction(async (tx) => {
    await tx.execute(sql`select 1 from aduan where id = ${aduanId} for update`);
    for (const [i, f] of mulai.entries()) {
      const p = f();
      p.catch(() => {});
      janji.push(p);
      await tungguTertahan(i + 1);
    }
    if (sebelumLepas) await sebelumLepas(tx);
  });
  return Promise.allSettled(janji);
}
const nilaiHasil = <T>(r: PromiseSettledResult<T>): T => {
  if (r.status === "rejected") throw r.reason;
  return r.value;
};

async function bersihkan() {
  // Semua keturunan (laporan ulang berantai) ikut dihapus.
  const baris = await testDb.execute<{ kode: string }>(sql`
    with recursive r as (
      select id, kode from aduan where kode in (${sql.join(KODE.map((k) => sql`${k}`), sql`, `)})
      union select a.id, a.kode from aduan a join r on a.aduan_asal_id = r.id)
    select kode from r`);
  await hapusAduanUji(baris.map((b) => b.kode));
  if (users.length) await testDb.delete(laporan).where(inArray(laporan.pelaporId, users));
  if (tersimpan.length) await createAdminClient().storage.from("laporan").remove(tersimpan.splice(0));
}

beforeAll(async () => {
  await seed(testDb, auth);
  await bersihkan();
  admin = await sesiDari(AKUN_DEMO.admin.email);
  operatorDpu = await sesiDari(AKUN_DEMO.operator.email);
  petugas = await sesiDari(AKUN_DEMO.petugas.email);
  utama = await userBaru("Warga Utama");
  dua = await userBaru("Warga Dua");
  tiga = await userBaru("Warga Tiga");
  asing = await userBaru("Warga Asing");
  dpuId = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!.id;
  kat = (await testDb.select().from(kategori)).find((k) => k.kode === "jalan_jembatan")!;
  kecamatanId = (await testDb.select().from(kecamatan))[0].id;
}, 60000);
beforeEach(() => {
  m.revalidateTag.mockClear();
  m.sesi = utama;
});
afterEach(bersihkan);
afterAll(async () => {
  await bersihkan();
  for (const u of users) {
    await testDb.delete(profil).where(eq(profil.id, u));
    await auth.deleteUser(u).catch(() => {});
  }
  await closeTestDb();
});

describe("validasi dan hak", () => {
  it("input tidak valid ditolak sebelum apa pun disimpan", async () => {
    const a = await buatLengkap();
    const d = deps();
    const kasus: Array<[unknown, string]> = [
      [beres("bukan-uuid"), "Aduan tidak valid."],
      [beres(a, { nilai: "lumayan" }), "Penilaian tidak valid."],
      [beres(a, { bintang: 0 }), PESAN.bintang],
      [beres(a, { bintang: 6 }), PESAN.bintang],
      [beres(a, { bintang: "abc" }), PESAN.bintang],
      [beres(a, { bintang: 2.5 }), PESAN.bintang],
      [beres(a, { bintang: " 3 " }), PESAN.bintang],
      [beres(a, { komentar: "x".repeat(501) }), "Komentar maksimal 500 karakter."],
      [belum(a, { bintang: 3, foto: fotoFile() }), PESAN.bintangBelum],
      [belum(a, { alasan: "  abc  ", foto: fotoFile() }), PESAN.alasan],
      [belum(a, { alasan: "x".repeat(501) }), PESAN.alasan],
      [belum(a, { alasan: undefined }), PESAN.alasan],
      [belum(a, { foto: new File([new Uint8Array([1, 2, 3])], "a.jpg") }), "Foto harus berformat JPEG atau WebP."],
    ];
    for (const [input, pesan] of kasus) {
      expect(await prosesTanggapan(utama, input as Parameters<typeof prosesTanggapan>[1], d)).toEqual({ ok: false, pesan });
    }
    expect(d.simpanFoto).not.toHaveBeenCalled();
    expect(await tanggapanDari(a)).toEqual([]);
    expect(await anakDari(a)).toEqual([]);
  });

  it("bukan pelapor, status salah, lewat masa, sudah menilai: pesan tepat tanpa unggah foto dan tanpa baris", async () => {
    const a = await buatLengkap();
    const d = deps();
    for (const x of [a, "00000000-0000-4000-8000-000000000000"]) {
      expect(await prosesTanggapan(asing, belum(x, { foto: fotoFile() }), d)).toEqual({ ok: false, pesan: PESAN.bukan });
      expect(await prosesTanggapan(asing, beres(x), d)).toEqual({ ok: false, pesan: PESAN.bukan });
    }
    for (const status of ["dikerjakan", "ditolak", "dibuka_kembali"] as const) {
      await testDb.update(aduan).set({ status }).where(eq(aduan.id, a));
      expect(await prosesTanggapan(utama, belum(a, { foto: fotoFile() }), d)).toEqual({ ok: false, pesan: PESAN.status });
    }
    const lewat = await buatLengkap({ hariLalu: 14, offsetDetik: -60 }, KODE[1]);
    expect(await prosesTanggapan(utama, belum(lewat, { foto: fotoFile() }), d)).toEqual({ ok: false, pesan: PESAN.masa });
    const tanpa = await buatLengkap({ hariLalu: null }, KODE[2]);
    expect(await prosesTanggapan(utama, beres(tanpa), d)).toEqual({ ok: false, pesan: PESAN.masa });
    expect(d.simpanFoto).not.toHaveBeenCalled();

    const akhir = await buatLengkap({ hariLalu: 14, offsetDetik: 120 }, KODE[3]);
    expect((await prosesTanggapan(dua, beres(akhir), d)).ok).toBe(true);
    expect(await prosesTanggapan(dua, belum(akhir, { foto: fotoFile() }), d)).toEqual({ ok: false, pesan: PESAN.sudah });
    expect(d.simpanFoto).not.toHaveBeenCalled();
    expect(await tanggapanDari(a)).toEqual([]);
    expect(await tanggapanDari(akhir)).toHaveLength(1);
    expect(await anakDari(akhir)).toEqual([]);
  });

  it("role selain warga: AksesDitolakError", async () => {
    const a = await buatLengkap();
    await expect(prosesTanggapan(admin, beres(a), deps())).rejects.toBeInstanceOf(AksesDitolakError);
    expect(await tanggapanDari(a)).toEqual([]);
  });
});

describe("beres", () => {
  it("utama: selesai_terverifikasi + riwayat sistem; foto diabaikan; bintang dan komentar disimpan", async () => {
    const a = await buatLengkap();
    const d = deps();
    const h = await prosesTanggapan(utama, beres(a, { bintang: 5, komentar: "  Rapi  ", foto: fotoFile() }), d);
    expect(h).toEqual({ ok: true, status: "selesai_terverifikasi", laporanUlang: null });
    expect(d.simpanFoto).not.toHaveBeenCalled();
    expect(d.dataPublikBerubah).toHaveBeenCalledTimes(1);
    expect((await tanggapanDari(a))[0]).toMatchObject({
      wargaId: utama.id, nilai: "beres", bintang: 5, komentar: "Rapi", fotoPath: null, laporanId: null, lokasi: null,
    });
    expect((await ambil(a)).status).toBe("selesai_terverifikasi");
    expect((await riwayatDari(a)).at(-1)).toMatchObject({
      dari: "selesai", ke: "selesai_terverifikasi", oleh: null, catatan: "Dinyatakan beres oleh pelapor.",
    });
  });

  it("bintang dan komentar opsional ('' = tidak ada); string '1'–'5' diterima", async () => {
    const a = await buatLengkap();
    await prosesTanggapan(dua, beres(a, { bintang: "", komentar: "   " }), deps());
    await prosesTanggapan(tiga, beres(a, { bintang: "4" }), deps());
    expect((await tanggapanDari(a)).map((t) => [t.bintang, t.komentar])).toEqual([[null, null], [4, null]]);
  });

  it("pendukung: hanya dicatat, status tetap selesai, data publik tidak berubah", async () => {
    const a = await buatLengkap();
    const d = deps();
    expect(await prosesTanggapan(dua, beres(a, { bintang: 4 }), d)).toEqual({ ok: true, status: "selesai", laporanUlang: null });
    expect((await ambil(a)).status).toBe("selesai");
    expect(await riwayatDari(a)).toHaveLength(1);
    expect(d.dataPublikBerubah).toHaveBeenCalledTimes(1);
  });

  it("warga dengan baris pendukung dan utama dianggap utama", async () => {
    const a = await buat(KODE[0]);
    await lap(a, utama, "pendukung");
    await lap(a, utama, "utama");
    expect(await prosesTanggapan(utama, beres(a), deps())).toMatchObject({ ok: true, status: "selesai_terverifikasi" });
  });

  it("utama beres saat sudah selesai_terverifikasi (ditutup cron): hanya dicatat", async () => {
    const a = await buatLengkap({ status: "selesai_terverifikasi" });
    const d = deps();
    expect(await prosesTanggapan(utama, beres(a), d)).toEqual({ ok: true, status: "selesai_terverifikasi", laporanUlang: null });
    expect(await riwayatDari(a)).toHaveLength(1);
    expect(d.dataPublikBerubah).toHaveBeenCalledTimes(1);
  });

  it("utama beres setelah ada belum beres: status tetap selesai", async () => {
    const a = await buatLengkap();
    await prosesTanggapan(dua, belum(a), deps());
    expect(await prosesTanggapan(utama, beres(a), deps())).toEqual({ ok: true, status: "selesai", laporanUlang: null });
    expect((await ambil(a)).status).toBe("selesai");
    expect(await riwayatDari(a)).toHaveLength(1);
  });
});

describe("belum beres", () => {
  it("membuat laporan ulang: salin data, tanpa penugasan, laporan utama, riwayat sistem; asal tidak berubah", async () => {
    const a = await buatLengkap();
    const asalSebelum = await ambil(a);
    const d = deps();
    const h = await prosesTanggapan(dua, belum(a, { alasan: `  ${ALASAN}  `, foto: fotoFile() }), d);
    const [anak] = await anakDari(a);
    expect(h).toEqual({ ok: true, status: "selesai", laporanUlang: { aduanId: anak.id, kode: anak.kode, baru: true } });
    expect(anak).toMatchObject({
      status: "menunggu_verifikasi", kategoriId: kat.id, keparahan: 4, alamat: `Jl. ${KODE[0]}`, kecamatanId,
      lokasi: LOKASI, opdId: null, petugasId: null, targetSelesai: null, mulaiDikerjakanPada: null, aduanAsalId: a, jenisUlang: "belum_beres",
    });
    expect(anak.kode).toMatch(/^ADH-\d{6}$/);
    expect(anak.skorPrioritas).toBeGreaterThan(0);
    expect(await riwayatDari(anak.id)).toMatchObject([{ dari: null, ke: "menunggu_verifikasi", oleh: null }]);
    const [l] = await laporanDari(anak.id);
    expect(l).toMatchObject({
      pelaporId: dua.id, peran: "utama", statusLaporan: "jadi_aduan", deskripsi: ALASAN, fotoPath: tersimpan[0],
      lokasi: LOKASI, alamat: `Jl. ${KODE[0]}`, kategoriId: kat.id, keparahan: 4, hasilAi: null,
    });
    expect(l.kode).toMatch(/^ADU-\d{4}-\d{4,}$/);
    expect((await tanggapanDari(a))[0]).toMatchObject({
      wargaId: dua.id, nilai: "belum_beres", bintang: null, komentar: ALASAN, fotoPath: tersimpan[0], laporanId: l.id,
    });
    expect(await adaFoto(tersimpan[0])).toBe(true);
    expect(d.hapusFoto).not.toHaveBeenCalled();
    expect(d.dataPublikBerubah).toHaveBeenCalledTimes(1);
    expect(await ambil(a)).toEqual(asalSebelum);
    expect(await riwayatDari(a)).toHaveLength(1);
  });

  it("tanpa foto (atau File kosong): foto_path null, foto sebelum dari aduan asal", async () => {
    const a = await buat(KODE[0]);
    await lap(a, utama, "utama", "uji/foto-asal.jpg");
    const d = deps();
    await prosesTanggapan(utama, belum(a, { foto: new File([], "kosong.jpg") }), d);
    const [anak] = await anakDari(a);
    expect(d.simpanFoto).not.toHaveBeenCalled();
    expect((await laporanDari(anak.id))[0].fotoPath).toBeNull();
    expect((await tanggapanDari(a))[0].fotoPath).toBeNull();
    expect(await pathFotoSebelumAduan(anak.id)).toBe("uji/foto-asal.jpg");
  });

  it("laporan ulang tanpa foto: jenis kerusakan asal disalin; admin melihat foto dan jenis dari aduan asal", async () => {
    const a = await buat(KODE[0]);
    const l0 = await lap(a, utama, "utama", "uji/foto-asal-2.jpg");
    await lap(a, dua, "pendukung");
    await testDb.update(laporan).set({ hasilAi: { sumber: "pelapor", jenisKerusakan: "Jalan berlubang" } }).where(eq(laporan.id, l0.id));
    await prosesTanggapan(utama, belum(a, { foto: new File([], "kosong.jpg") }), deps());
    const [anak] = await anakDari(a);
    const [la] = await laporanDari(anak.id);
    expect(la.hasilAi).toEqual({ sumber: "pelapor", jenisKerusakan: "Jalan berlubang" });

    // Data lama (sebelum perbaikan) tidak punya jenis: admin tetap melihat jenis dan foto asal.
    await testDb.update(laporan).set({ hasilAi: null }).where(eq(laporan.id, la.id));
    const urlFoto = async (paths: string[]) => Object.fromEntries(paths.map((x) => [x, `https://uji/${x}`]));
    const d = await getDetailAduan(admin, anak.id, { urlFoto });
    const [asalRow] = await testDb.select({ kode: aduan.kode }).from(aduan).where(eq(aduan.id, a));
    expect(d?.fotoAsal).toEqual({ url: "https://uji/uji/foto-asal-2.jpg", kode: asalRow.kode });
    expect(d?.laporan.find((x) => x.peran === "utama")?.hasilAi).toMatchObject({ jenisKerusakan: "Jalan berlubang" });
    expect(d?.laporan.find((x) => x.peran === "utama")?.fotoUrl).toBeNull();

    // Penilai kedua tanpa foto: pendukung laporan ulang membawa jenis dan keparahan aduan asal.
    await prosesTanggapan(dua, belum(a, { foto: new File([], "kosong.jpg") }), deps());
    const [asalAduan] = await testDb.select({ keparahan: aduan.keparahan }).from(aduan).where(eq(aduan.id, a));
    const pd = (await laporanDari(anak.id)).find((x) => x.pelaporId === dua.id)!;
    expect(pd).toMatchObject({ peran: "pendukung", fotoPath: null, keparahan: asalAduan.keparahan, hasilAi: { jenisKerusakan: "Jalan berlubang" } });

    // Data lama pendukung (tanpa jenis/keparahan): admin tetap melihat milik aduan asal.
    await testDb.update(laporan).set({ hasilAi: null, keparahan: null }).where(eq(laporan.id, pd.id));
    const d2 = await getDetailAduan(admin, anak.id, { urlFoto });
    const pdAdmin = d2?.laporan.find((x) => x.peran === "pendukung");
    expect(pdAdmin?.hasilAi).toMatchObject({ jenisKerusakan: "Jalan berlubang" });
    expect(pdAdmin?.keparahan).toBe(d2?.keparahan);
    expect(d2?.fotoAsal?.kode).toBe(asalRow.kode);

    // Warga (Laporanku): kartu laporan tanpa foto memakai foto aduan asal berlabel kodenya.
    const kartu = await muatLaporanPendukungUntukAduan(anak.id, utama.id);
    expect(kartu).toHaveLength(2);
    for (const k of kartu) expect(k.fotoAsalKode).toBe(asalRow.kode);
    expect(kartu.every((k) => typeof k.fotoUrl === "string" && k.fotoUrl.length > 0)).toBe(true);
    const ringkas = await muatRingkasanAduanWarga([anak.id]);
    expect(ringkas[anak.id]).toMatchObject({ jenisKerusakan: "Jalan berlubang", adaFoto: true });

    // Kartu daftar Laporanku: foto langsung tersedia (signed URL batch), aduan asal tahu laporan ulangnya.
    expect(ringkas[anak.id].fotoUrl).toBe("https://uji/uji/foto-asal-2.jpg");
    const ringkasAsal = await muatRingkasanAduanWarga([a]);
    expect(ringkasAsal[a].fotoUrl).toBe("https://uji/uji/foto-asal-2.jpg");
    expect(ringkasAsal[a].laporanUlang).toMatchObject({ id: anak.id, kode: anak.kode });
    expect(ringkasAsal[a]).toMatchObject({ jumlahPelapor: 2, jenisKerusakan: "Jalan berlubang", adaFoto: true });
    expect(ringkas[anak.id].laporanUlang).toBeNull();
  });

  it("penilai berikutnya digabung sebagai pendukung anak aktif, skor naik", async () => {
    const a = await buatLengkap();
    await prosesTanggapan(dua, belum(a), deps());
    const [anak] = await anakDari(a);
    const d = deps();
    const h = await prosesTanggapan(tiga, belum(a, { foto: fotoFile() }), d);
    expect(h).toEqual({ ok: true, status: "selesai", laporanUlang: { aduanId: anak.id, kode: anak.kode, baru: false } });
    expect(await anakDari(a)).toHaveLength(1);
    const l = (await laporanDari(anak.id)).find((x) => x.pelaporId === tiga.id)!;
    expect(l).toMatchObject({ peran: "pendukung", statusLaporan: "digabung", deskripsi: ALASAN, fotoPath: tersimpan[0], lokasi: LOKASI, hasilAi: null });
    expect((await tanggapanDari(a)).find((t) => t.wargaId === tiga.id)!.laporanId).toBe(l.id);
    expect((await ambil(anak.id)).skorPrioritas).toBeGreaterThan(anak.skorPrioritas);
    expect(await riwayatDari(anak.id)).toHaveLength(1);
    expect(d.dataPublikBerubah).toHaveBeenCalledTimes(1);
  });

  it.each(["didisposisikan", "dikerjakan", "menunggu_cek_bukti", "perlu_tinjau_bukti", "foto_ulang", "dibuka_kembali"] as const)(
    "anak %s masih aktif: digabung",
    async (status) => {
      const a = await buatLengkap();
      const anak = await buat(KODE[1], { status, asalId: a, hariLalu: null });
      expect(await prosesTanggapan(dua, belum(a), deps())).toMatchObject({ ok: true, laporanUlang: { aduanId: anak, baru: false } });
    },
  );

  it.each(["ditolak", "selesai", "selesai_terverifikasi"] as const)("anak %s: aduan baru, anak lama tetap", async (status) => {
    const a = await buatLengkap();
    const lama = await buat(KODE[1], { status, asalId: a, hariLalu: null });
    const h = await prosesTanggapan(dua, belum(a), deps());
    expect(h).toMatchObject({ ok: true, laporanUlang: { baru: true } });
    expect(await anakDari(a)).toHaveLength(2);
    expect((await ambil(lama)).status).toBe(status);
    expect(await laporanDari(lama)).toEqual([]);
  });

  it("pendukung belum beres setelah terverifikasi: aduan baru, status lama tetap", async () => {
    const a = await buatLengkap();
    await prosesTanggapan(utama, beres(a, { bintang: 5 }), deps());
    const h = await prosesTanggapan(dua, belum(a), deps());
    expect(h).toMatchObject({ ok: true, status: "selesai_terverifikasi", laporanUlang: { baru: true } });
    expect((await ambil(a)).status).toBe("selesai_terverifikasi");
    expect(await anakDari(a)).toHaveLength(1);
  });

  it("sudah jadi pelapor anak lewat Saya juga mengalami: tidak dihitung dua kali, tanggapan menunjuk laporan lama", async () => {
    const a = await buatLengkap();
    await prosesTanggapan(dua, belum(a), deps());
    const [anak] = await anakDari(a);
    const dk = await dukungAduan(tiga, anak.id, {
      fotoPath: "uji/dukung.jpg", titik: { lat: LOKASI.y, lng: LOKASI.x }, alamat: null, deskripsi: "Masih rusak juga", hasilAi: null,
    });
    expect(dk.ok).toBe(true);
    const skor = (await ambil(anak.id)).skorPrioritas;
    const h = await prosesTanggapan(tiga, belum(a, { foto: fotoFile() }), deps());
    expect(h).toMatchObject({ ok: true, laporanUlang: { aduanId: anak.id, baru: false } });
    const ls = (await laporanDari(anak.id)).filter((l) => l.pelaporId === tiga.id);
    expect(ls).toHaveLength(1);
    expect(ls[0]).toMatchObject({ fotoPath: "uji/dukung.jpg", deskripsi: "Masih rusak juga" });
    // Alasan dan foto penilaian tetap tersimpan di tanggapan.
    expect((await tanggapanDari(a)).find((t) => t.wargaId === tiga.id)).toMatchObject({
      laporanId: ls[0].id, komentar: ALASAN, fotoPath: tersimpan[0],
    });
    expect(await adaFoto(tersimpan[0])).toBe(true);
    expect((await ambil(anak.id)).skorPrioritas).toBe(skor);
    // Sebaliknya: yang digabung lewat penilaian tidak bisa mendukung lagi.
    expect(await dukungAduan(dua, anak.id, {
      fotoPath: "uji/x.jpg", titik: { lat: LOKASI.y, lng: LOKASI.x }, alamat: null, deskripsi: "Dukung lagi ya", hasilAi: null,
    })).toEqual({ ok: false, pesan: "Anda sudah melaporkan aduan ini." });
  });

  it("menilai laporan ulang membuat rantai baru", async () => {
    const a = await buatLengkap();
    await prosesTanggapan(dua, belum(a), deps());
    const [anak] = await anakDari(a);
    await testDb.update(aduan).set({ status: "selesai", keparahan: 2 }).where(eq(aduan.id, anak.id));
    await testDb.insert(riwayatStatus).values({ aduanId: anak.id, dari: "menunggu_cek_bukti", ke: "selesai" });
    expect(await prosesTanggapan(utama, belum(anak.id), deps())).toEqual({ ok: false, pesan: PESAN.bukan });
    const h = await prosesTanggapan(dua, belum(anak.id), deps());
    const [cucu] = await anakDari(anak.id);
    expect(h).toEqual({ ok: true, status: "selesai", laporanUlang: { aduanId: cucu.id, kode: cucu.kode, baru: true } });
    expect(cucu).toMatchObject({ aduanAsalId: anak.id, keparahan: 2 });
  });

  it("alat anti-duplikat memperlakukan anak sebagai aduan aktif biasa; asal tidak muncul", async () => {
    const a = await buatLengkap();
    await prosesTanggapan(dua, belum(a), deps());
    const [anak] = await anakDari(a);
    const titik = { lat: LOKASI.y, lng: LOKASI.x };
    const dekat = await listAduanDekat(titik, 20);
    expect(dekat.map((x) => x.id)).toEqual([anak.id]);
    expect(dekat[0].jumlahPelapor).toBe(1);
    const serupa = await listKandidatSerupa(titik, "jalan_jembatan", 20);
    expect(serupa).toMatchObject([{ aduanId: anak.id, fotoPath: null, jumlahPelapor: 1 }]);
  });

  it("petugas melihat label laporan_ulang dan detail tanpa foto", async () => {
    const a = await buatLengkap();
    await prosesTanggapan(dua, belum(a), deps());
    const [anak] = await anakDari(a);
    await disposisikanAduan(admin, anak.id, { opdId: dpuId, targetSelesai: tambahHari(hariIniJakarta(), 3) });
    await ubahStatusAduan({ sesi: operatorDpu }, anak.id, "dikerjakan", undefined, { petugasId: petugas.id });
    const tugas = (await listTugasPetugas(petugas, { tab: "aktif" })).find((t) => t.kode === anak.kode);
    expect(tugas).toMatchObject({ label: "laporan_ulang" });
    expect((await getDetailTugasPetugas(petugas, anak.id))!.aduanAsal).toEqual({ id: a, kode: KODE[0], jenisUlang: "belum_beres" });
  });

  it("daftar verifikasi mencerminkan penilaian", async () => {
    const a = await buatLengkap();
    await prosesTanggapan(dua, belum(a), deps());
    const [anak] = await anakDari(a);
    const item = (await listVerifikasiPerbaikan(dua, { tab: "semua" })).find((x) => x.aduanId === a)!;
    expect(item).toMatchObject({
      bolehMenilai: false,
      tanggapanSaya: { nilai: "belum_beres", bintang: null, komentar: ALASAN },
      laporanUlang: { id: anak.id, kode: anak.kode, status: "menunggu_verifikasi" },
    });
  });
});

describe("kegagalan foto dan transaksi", () => {
  it("simpan foto gagal: pesan, tanpa baris", async () => {
    const a = await buatLengkap();
    const d = { ...deps(), simpanFoto: vi.fn(async () => { throw new Error("storage mati"); }) };
    expect(await prosesTanggapan(dua, belum(a, { foto: fotoFile() }), d)).toEqual({ ok: false, pesan: "Gagal menyimpan foto. Coba lagi." });
    expect(await tanggapanDari(a)).toEqual([]);
    expect(await anakDari(a)).toEqual([]);
  });

  it("transaksi melempar: semuanya dibatalkan, foto dihapus, error diteruskan walau hapus foto gagal", async () => {
    const a = await buatLengkap();
    const d = deps();
    // Path dengan byte NUL ditolak Postgres di tengah transaksi.
    d.simpanFoto.mockImplementationOnce(async () => "uji/rusak\u0000.jpg");
    d.hapusFoto.mockImplementationOnce(async () => {
      throw new Error("storage mati");
    });
    await expect(prosesTanggapan(dua, belum(a, { foto: fotoFile() }), d)).rejects.toThrow(/Failed query|invalid byte/);
    expect(d.hapusFoto).toHaveBeenCalledWith("uji/rusak\u0000.jpg");
    expect(await tanggapanDari(a)).toEqual([]);
    expect(await anakDari(a)).toEqual([]);
    expect(d.dataPublikBerubah).not.toHaveBeenCalled();
  });

  it("status berubah setelah pra-cek: cek diulang di bawah kunci, foto dihapus", async () => {
    const a = await buatLengkap();
    const d = deps();
    d.simpanFoto.mockImplementationOnce(async (f) => {
      const p = await simpanFotoLaporan(f);
      tersimpan.push(p);
      await testDb.update(aduan).set({ status: "dikerjakan" }).where(eq(aduan.id, a));
      return p;
    });
    expect(await prosesTanggapan(dua, belum(a, { foto: fotoFile() }), d)).toEqual({ ok: false, pesan: PESAN.status });
    expect(await adaFoto(tersimpan[0])).toBe(false);
    expect(await tanggapanDari(a)).toEqual([]);
  });

  it("laporan dicabut setelah pra-cek: ditolak di bawah kunci", async () => {
    const a = await buatLengkap();
    const d = deps();
    d.simpanFoto.mockImplementationOnce(async (f) => {
      const p = await simpanFotoLaporan(f);
      tersimpan.push(p);
      await testDb.delete(laporan).where(sql`aduan_id = ${a} and pelapor_id = ${dua.id}`);
      return p;
    });
    expect(await prosesTanggapan(dua, belum(a, { foto: fotoFile() }), d)).toEqual({ ok: false, pesan: PESAN.bukan });
    expect(await adaFoto(tersimpan[0])).toBe(false);
    expect(await tanggapanDari(a)).toEqual([]);
  });
});

describe("serempak (barrier)", () => {
  it("dua pelapor belum beres bersamaan: tepat satu aduan baru, satunya pendukung", async () => {
    const a = await buatLengkap();
    const r = (await serempak(a, [
      () => prosesTanggapan(dua, belum(a), deps()),
      () => prosesTanggapan(tiga, belum(a), deps()),
    ])).map(nilaiHasil);
    const anak = await anakDari(a);
    expect(anak).toHaveLength(1);
    expect(r.map((x) => (x.ok ? x.laporanUlang : null))).toEqual([
      { aduanId: anak[0].id, kode: anak[0].kode, baru: true },
      { aduanId: anak[0].id, kode: anak[0].kode, baru: false },
    ]);
    const ls = await laporanDari(anak[0].id);
    expect(ls.map((l) => l.peran).sort()).toEqual(["pendukung", "utama"]);
    const t = await tanggapanDari(a);
    expect(t).toHaveLength(2);
    expect(new Set(t.map((x) => x.laporanId))).toEqual(new Set(ls.map((l) => l.id)));
  });

  it("warga sama dua kali bersamaan: satu ok, foto yang kalah dihapus", async () => {
    const a = await buatLengkap();
    const d1 = deps();
    const d2 = deps();
    const r = (await serempak(a, [
      () => prosesTanggapan(dua, belum(a, { foto: fotoFile() }), d1),
      () => prosesTanggapan(dua, belum(a, { foto: fotoFile() }), d2),
    ])).map(nilaiHasil);
    expect(r.filter((x) => x.ok)).toHaveLength(1);
    expect(r.find((x) => !x.ok)).toEqual({ ok: false, pesan: PESAN.sudah });
    const t = await tanggapanDari(a);
    expect(t).toHaveLength(1);
    const dibuang = tersimpan.filter((p) => p !== t[0].fotoPath);
    expect(dibuang).toHaveLength(1);
    expect(await adaFoto(dibuang[0])).toBe(false);
    expect(await adaFoto(t[0].fotoPath!)).toBe(true);
    const anak = await anakDari(a);
    expect(anak).toHaveLength(1);
    expect(await laporanDari(anak[0].id)).toHaveLength(1);
  });

  it("belum beres pendukung lebih dulu dari beres utama: status tetap selesai", async () => {
    const a = await buatLengkap();
    const r = (await serempak(a, [
      () => prosesTanggapan(dua, belum(a), deps()),
      () => prosesTanggapan(utama, beres(a), deps()),
    ])).map(nilaiHasil);
    expect(r).toMatchObject([
      { ok: true, status: "selesai", laporanUlang: { baru: true } },
      { ok: true, status: "selesai", laporanUlang: null },
    ]);
    expect((await ambil(a)).status).toBe("selesai");
    expect(await tanggapanDari(a)).toHaveLength(2);
  });

  it("beres utama lebih dulu dari belum beres pendukung: terverifikasi, anak tetap dibuat", async () => {
    const a = await buatLengkap();
    const r = (await serempak(a, [
      () => prosesTanggapan(utama, beres(a), deps()),
      () => prosesTanggapan(dua, belum(a), deps()),
    ])).map(nilaiHasil);
    expect(r).toMatchObject([
      { ok: true, status: "selesai_terverifikasi" },
      { ok: true, status: "selesai_terverifikasi", laporanUlang: { baru: true } },
    ]);
    expect((await ambil(a)).status).toBe("selesai_terverifikasi");
    expect(await anakDari(a)).toHaveLength(1);
    expect(await tanggapanDari(a)).toHaveLength(2);
  });

  it("penutupan sistem (cron) lebih dulu: penilaian belum beres tetap dicatat", async () => {
    const a = await buatLengkap();
    const r = await serempak<unknown>(a, [
      () => ubahStatusAduan("sistem", a, "selesai_terverifikasi"),
      () => prosesTanggapan(dua, belum(a), deps()),
    ]);
    expect(nilaiHasil(r[1])).toMatchObject({ ok: true, status: "selesai_terverifikasi", laporanUlang: { baru: true } });
    expect(await tanggapanDari(a)).toHaveLength(1);
  });

  it("utama beres bersamaan penutupan sistem: satu riwayat terverifikasi, penilaian dicatat", async () => {
    const a = await buatLengkap();
    const r = await serempak<unknown>(a, [
      () => ubahStatusAduan("sistem", a, "selesai_terverifikasi"),
      () => prosesTanggapan(utama, beres(a), deps()),
    ]);
    expect(nilaiHasil(r[1])).toEqual({ ok: true, status: "selesai_terverifikasi", laporanUlang: null });
    expect((await riwayatDari(a)).filter((x) => x.ke === "selesai_terverifikasi")).toHaveLength(1);
  });

  it("anak ditolak selagi menunggu kuncinya: aduan baru dibuat", async () => {
    const a = await buatLengkap();
    const anak = await buat(KODE[1], { status: "menunggu_verifikasi", asalId: a, hariLalu: null });
    const [r] = await serempak(
      anak,
      [() => prosesTanggapan(dua, belum(a), deps())],
      (tx) => tx.update(aduan).set({ status: "ditolak" }).where(eq(aduan.id, anak)),
    );
    expect(nilaiHasil(r)).toMatchObject({ ok: true, laporanUlang: { baru: true } });
    expect(await laporanDari(anak)).toEqual([]);
    expect(await anakDari(a)).toHaveLength(2);
  });

  it("dukungan normal ke anak selagi menunggu kuncinya: laporan itu dipakai, tidak dobel", async () => {
    const a = await buatLengkap();
    const anak = await buat(KODE[1], { status: "menunggu_verifikasi", asalId: a, hariLalu: null });
    const r = await serempak<unknown>(anak, [
      () => dukungAduan(dua, anak, { fotoPath: "uji/d.jpg", titik: { lat: LOKASI.y, lng: LOKASI.x }, alamat: null, deskripsi: "Saya juga mengalami", hasilAi: null }),
      () => prosesTanggapan(dua, belum(a), deps()),
    ]);
    expect(nilaiHasil(r[1])).toMatchObject({ ok: true, laporanUlang: { aduanId: anak, baru: false } });
    const ls = await laporanDari(anak);
    expect(ls).toHaveLength(1);
    expect((await tanggapanDari(a))[0].laporanId).toBe(ls[0].id);
  });

  it("admin menggabung anak ke aduan lain bersamaan penilaian: tanpa deadlock, laporan tidak hilang", async () => {
    const a = await buatLengkap();
    const anak = await buat(KODE[1], { status: "menunggu_verifikasi", asalId: a, hariLalu: null });
    const lain = await buat(KODE[2], { status: "menunggu_verifikasi", hariLalu: null });
    // Penilaian lebih dulu mendapat kunci anak: laporannya ikut dipindah oleh gabung.
    const r1 = await serempak<unknown>(anak, [
      () => prosesTanggapan(dua, belum(a), deps()),
      () => gabungkanAduan(admin, anak, lain),
    ]);
    expect(nilaiHasil(r1[0])).toMatchObject({ ok: true, laporanUlang: { aduanId: anak, baru: false } });
    expect(nilaiHasil(r1[1])).toMatchObject({ ok: true, jumlahLaporanDipindah: 1 });
    expect((await laporanDari(lain)).map((l) => l.pelaporId)).toEqual([dua.id]);
    // Sekarang anak ditolak (digabung): penilai berikutnya mendapat aduan baru.
    expect(await prosesTanggapan(tiga, belum(a), deps())).toMatchObject({ ok: true, laporanUlang: { baru: true } });
  });

  it("gabung lebih dulu: penilaian melihat anak ditolak dan membuat aduan baru", async () => {
    const a = await buatLengkap();
    const anak = await buat(KODE[1], { status: "menunggu_verifikasi", asalId: a, hariLalu: null });
    const lain = await buat(KODE[2], { status: "menunggu_verifikasi", hariLalu: null });
    const r = await serempak<unknown>(anak, [
      () => gabungkanAduan(admin, anak, lain),
      () => prosesTanggapan(dua, belum(a), deps()),
    ]);
    expect(nilaiHasil(r[0])).toMatchObject({ ok: true });
    expect(nilaiHasil(r[1])).toMatchObject({ ok: true, laporanUlang: { baru: true } });
  });
});

describe("anti-spam laporan", () => {
  it("laporan ulang otomatis tidak menghitung batas per jam dan tidak diblokir olehnya; laporan biasa tetap dihitung", async () => {
    const a = await buatLengkap();
    const sejak = new Date(Date.now() - 3600_000);
    await testDb.insert(laporan).values(
      Array.from({ length: 10 }, (_, i) => ({
        kode: `LPR-TGK-S${i}`, pelaporId: dua.id, peran: "utama" as const, lokasi: LOKASI, statusLaporan: "ditolak" as const,
      })),
    );
    expect(await hitungLaporanSejak(dua, sejak)).toBe(10);
    expect((await prosesTanggapan(dua, belum(a), deps())).ok).toBe(true);
    expect(await hitungLaporanSejak(dua, sejak)).toBe(10);

    // Pendukung otomatis juga tidak dihitung.
    expect((await prosesTanggapan(tiga, belum(a), deps())).ok).toBe(true);
    expect(await hitungLaporanSejak(tiga, sejak)).toBe(0);
  });

  it("laporan biasa yang ditunjuk penilaian (sudah pelapor anak) tetap dihitung", async () => {
    const a = await buatLengkap();
    const anak = await buat(KODE[1], { status: "menunggu_verifikasi", asalId: a, hariLalu: null });
    await dukungAduan(dua, anak, { fotoPath: "uji/d.jpg", titik: { lat: LOKASI.y, lng: LOKASI.x }, alamat: null, deskripsi: "Saya juga mengalami", hasilAi: null });
    await prosesTanggapan(dua, belum(a), deps());
    expect(await hitungLaporanSejak(dua, new Date(Date.now() - 3600_000))).toBe(1);
  });
});

describe("kirimTanggapanAksi", () => {
  const fd = (o: Record<string, string | File>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };

  it("FormData ketat: bintang '' = tidak ada; 'abc', '3.5', '6', File ditolak", async () => {
    const a = await buatLengkap();
    for (const bintang of ["abc", "3.5", "6", "0", " 3", "03", fotoFile()]) {
      expect(await kirimTanggapanAksi(fd({ aduanId: a, nilai: "beres", bintang }))).toEqual({ ok: false, pesan: PESAN.bintang });
    }
    expect(await kirimTanggapanAksi(fd({ aduanId: a, nilai: "beres", komentar: fotoFile() }))).toMatchObject({ ok: false });
    expect(await kirimTanggapanAksi(fd({ aduanId: a, nilai: "belum_beres", alasan: ALASAN, bintang: "3" }))).toEqual({ ok: false, pesan: PESAN.bintangBelum });
    expect(await kirimTanggapanAksi(fd({ aduanId: a, nilai: "belum_beres", alasan: "" }))).toEqual({ ok: false, pesan: PESAN.alasan });
    expect(await kirimTanggapanAksi(fd({ aduanId: a, nilai: "belum_beres", alasan: fotoFile() }))).toEqual({ ok: false, pesan: PESAN.alasan });
    expect(await kirimTanggapanAksi(fd({}))).toEqual({ ok: false, pesan: "Aduan tidak valid." });
    expect(await kirimTanggapanAksi(fd({ aduanId: a }))).toEqual({ ok: false, pesan: "Penilaian tidak valid." });
    expect(m.revalidateTag).not.toHaveBeenCalled();
    expect(await kirimTanggapanAksi(fd({ aduanId: a, nilai: "beres", bintang: "", komentar: "", alasan: "", foto: new File([], "") }))).toEqual({
      ok: true, status: "selesai_terverifikasi", laporanUlang: null,
    });
    expect(m.revalidateTag).toHaveBeenCalledWith("aduan-publik", "max");
    expect((await tanggapanDari(a))[0].bintang).toBeNull();
  });

  it("revalidasi pada setiap penilaian sukses (bintang, jumlah laporan, status tampil publik); form belum_beres dengan field kosong diterima", async () => {
    const a = await buatLengkap();
    m.sesi = dua;
    const r = await kirimTanggapanAksi(fd({ aduanId: a, nilai: "belum_beres", alasan: ALASAN, bintang: "", komentar: "", foto: fotoFile() }));
    expect(r).toMatchObject({ ok: true, laporanUlang: { baru: true } });
    expect(Object.keys(r).sort()).toEqual(["laporanUlang", "ok", "status"]);
    tersimpan.push((await tanggapanDari(a))[0].fotoPath!);
    expect(m.revalidateTag).toHaveBeenCalledTimes(1);
    m.sesi = tiga;
    expect(await kirimTanggapanAksi(fd({ aduanId: a, nilai: "belum_beres", alasan: ALASAN }))).toMatchObject({ ok: true, laporanUlang: { baru: false } });
    expect(m.revalidateTag).toHaveBeenCalledTimes(2);
    m.sesi = utama;
    expect(await kirimTanggapanAksi(fd({ aduanId: a, nilai: "beres" }))).toMatchObject({ ok: true, status: "selesai" });
    expect(m.revalidateTag).toHaveBeenCalledTimes(3);
  });
});
