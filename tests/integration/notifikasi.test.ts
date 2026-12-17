import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { laporan, notifikasi, opd, profil } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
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

import { ambilBadgeAdmin } from "@/app/admin/badge-admin";
import { ambilBadgeWarga } from "@/app/warga/badge-warga";
import { tandaiSatuDibacaWargaAksi } from "@/app/warga/notifikasi/actions";
import {
  bacaPrefNotifPetugasAksi,
  muatNotifikasiPetugasAksi,
  simpanPrefNotifPetugasAksi,
  tandaiDibacaPetugasAksi,
  tandaiSemuaDibacaPetugasAksi,
} from "@/app/petugas/actions";
import { ubahStatusAduan } from "@/server/dal/aduan";
import { buatLaporanBaru } from "@/server/dal/laporan";
import {
  bacaPrefNotifikasi,
  hitungBelumDibaca,
  listNotifikasi,
  simpanPrefNotifikasi,
  tandaiDibaca,
  tandaiSemuaDibaca,
} from "@/server/dal/notifikasi";
import { muatNotifikasiAdmin } from "@/server/dal/notifikasi-admin";
import { muatNotifikasiWarga, tandaiSatuDibacaWarga, tandaiSemuaDibacaWarga } from "@/server/dal/notifikasi-warga";
import { bacaPrefNotifOperator, muatNotifikasiOperator, ringkasShellOperator, simpanPrefNotifOperator } from "@/server/dal/opd-tampilan";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, hapusLaporanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const FOTO = "uji/notifikasi.jpg";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let admin: SesiPengguna;
let op: SesiPengguna;
let ptg: SesiPengguna;
let warga: SesiPengguna;
let opdDpu: string;
const prefAsli = new Map<string, unknown>();
const kodeAduan: string[] = [];
const kodeLaporan: string[] = [];
const idAduan: Record<string, string> = {};
const kunciUji = "uji-notifikasi:kunci";
/** Kode aduan bisa dipakai ulang oleh test lain; batasi ke baris yang dibuat sejak test ini mulai. */
let mulai: Date;

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

let y = 0;
async function aduanBaru(nama: string) {
  y++;
  const r = await buatLaporanBaru(warga, {
    fotoPath: FOTO,
    titik: { lat: -7.55 - y / 1000, lng: 111.55 },
    alamat: "Jl. Uji Notifikasi",
    deskripsi: "Lubang uji notifikasi",
    kategoriKode: "jalan_jembatan",
    keparahan: 2,
    hasilAi: {
      relevan: true,
      alasanTolak: null,
      kategoriKode: "jalan_jembatan",
      jenisKerusakan: "lubang",
      keparahan: 2,
      deskripsi: "Lubang",
    },
  });
  kodeLaporan.push(r.laporanKode);
  kodeAduan.push(r.aduan!.kode);
  idAduan[nama] = r.aduan!.id;
  return r.aduan!;
}

/** Baris notifikasi milik `penerima` yang menyebut kode aduan uji `nama`. */
async function baris(penerima: SesiPengguna, nama: string) {
  const kode = kodeAduan[Object.keys(idAduan).indexOf(nama)];
  return testDb
    .select()
    .from(notifikasi)
    .where(
      and(
        eq(notifikasi.penerimaId, penerima.id),
        sql`${notifikasi.judul} like ${"%(" + kode + ")%"}`,
        sql`${notifikasi.dibuatPada} >= ${mulai.toISOString()}::timestamptz`,
      ),
    );
}

const aturPref = (s: SesiPengguna, pref: Record<string, unknown> | null) =>
  testDb.update(profil).set({ prefNotifikasi: pref }).where(eq(profil.id, s.id));

beforeAll(async () => {
  await seed(testDb, auth);
  mulai = new Date((await testDb.execute<{ t: string }>(sql`select now()::text as t`))[0].t);
  admin = await sesiDari(AKUN_DEMO.admin.email);
  op = await sesiDari(AKUN_DEMO.operator.email);
  ptg = await sesiDari(AKUN_DEMO.petugas.email);
  warga = await sesiDari(AKUN_DEMO.warga.email);
  opdDpu = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!.id;
  for (const s of [admin, op, ptg, warga]) {
    const [p] = await testDb.select({ pref: profil.prefNotifikasi }).from(profil).where(eq(profil.id, s.id));
    prefAsli.set(s.id, p.pref);
    await aturPref(s, null);
  }
}, 60000);

afterAll(async () => {
  try {
    for (const [id, pref] of prefAsli) await testDb.update(profil).set({ prefNotifikasi: pref }).where(eq(profil.id, id));
    for (const kode of kodeAduan)
      await testDb
        .delete(notifikasi)
        .where(and(sql`${notifikasi.judul} like ${"%(" + kode + ")%"}`, sql`${notifikasi.dibuatPada} >= ${mulai.toISOString()}::timestamptz`));
    await testDb.execute(sql`delete from notifikasi where kunci = ${kunciUji}`);
    await hapusAduanUji(kodeAduan);
    await hapusLaporanUji(kodeLaporan);
    await testDb.delete(laporan).where(eq(laporan.fotoPath, FOTO));
  } finally {
    await closeTestDb();
  }
});

describe("notifikasi: baris nyata ditulis saat kejadian", () => {
  it("laporan baru: warga mendapat 'laporan diterima' (status), admin laporan_baru (laporan)", async () => {
    await aduanBaru("A");
    const w = await baris(warga, "A");
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ jenis: "laporan_diterima", kategori: "status", dibaca: false });
    const a = await baris(admin, "A");
    expect(a).toHaveLength(1);
    expect(a[0].kategori).toBe("laporan");
  });

  it("disposisi: operator 'tugas', warga satu kali 'diteruskan'; prefs operator dihormati", async () => {
    await aduanBaru("B");
    await ubahStatusAduan({ sesi: admin }, idAduan.A, "didisposisikan", undefined, { opdId: opdDpu });
    await aturPref(op, { tugasBaru: false });
    await ubahStatusAduan({ sesi: admin }, idAduan.B, "didisposisikan", undefined, { opdId: opdDpu });
    const opA = await baris(op, "A");
    expect(opA).toHaveLength(1);
    expect(opA[0]).toMatchObject({ jenis: "aduan_disposisi", kategori: "tugas" });
    expect(await baris(op, "B")).toHaveLength(0);
    const wA = (await baris(warga, "A")).filter((n) => n.jenis === "laporan_diteruskan");
    expect(wA).toHaveLength(1);
    expect(wA[0].kategori).toBe("status");
    await aturPref(op, null);
  });

  it("petugas: tugas baru (tugas); admin bukti ditinjau wajib walau dimatikan; foto ulang ke petugas & operator", async () => {
    await ubahStatusAduan({ sesi: op }, idAduan.A, "dikerjakan", undefined, { petugasId: ptg.id });
    const t = await baris(ptg, "A");
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ jenis: "tugas_baru", kategori: "tugas" });
    await ubahStatusAduan({ sesi: ptg }, idAduan.A, "menunggu_cek_bukti");
    await aturPref(admin, { buktiDitinjau: false });
    await ubahStatusAduan("sistem", idAduan.A, "perlu_tinjau_bukti");
    const b = (await baris(admin, "A")).filter((n) => n.jenis === "bukti_ditinjau");
    expect(b).toHaveLength(1);
    expect(b[0].kategori).toBe("verifikasi_bukti");
    await aturPref(admin, null);
    await ubahStatusAduan({ sesi: admin }, idAduan.A, "foto_ulang", "Foto buram");
    expect((await baris(ptg, "A")).find((n) => n.jenis === "foto_ulang")?.kategori).toBe("keputusan_admin");
    expect((await baris(op, "A")).find((n) => n.jenis === "foto_ulang")?.kategori).toBe("keputusan_admin");
  });

  it("prefs admin mati: laporan baru tidak membuat baris", async () => {
    await aturPref(admin, { laporanBaru: false, laporanKritis: false });
    await aduanBaru("C");
    expect(await baris(admin, "C")).toHaveLength(0);
    await aturPref(admin, null);
  });

  it("kunci unik per penerima: sisipan kedua diabaikan", async () => {
    const isi = { penerimaId: warga.id, jenis: "uji", kategori: "status", judul: "Uji kunci", kunci: kunciUji };
    await testDb.insert(notifikasi).values(isi).onConflictDoNothing();
    await testDb.insert(notifikasi).values(isi).onConflictDoNothing();
    const r = await testDb.execute<{ n: number }>(sql`select count(*)::int as n from notifikasi where kunci = ${kunciUji}`);
    expect(Number(r[0].n)).toBe(1);
    await testDb.execute(sql`delete from notifikasi where kunci = ${kunciUji}`);
  });
});

describe("notifikasi: satu sumber baca", () => {
  it("badge setiap role = jumlah belum dibaca di daftar", async () => {
    for (const s of [admin, op, ptg, warga]) {
      const n = await hitungBelumDibaca(s);
      const belum = await listNotifikasi(s, { tab: "belum_dibaca", halaman: 1, ukuran: 500 });
      expect(belum.total).toBe(n);
      expect(belum.item.every((i) => !i.dibaca)).toBe(true);
    }
    expect((await ambilBadgeAdmin(admin)).jumlahNotifikasi).toBe(await hitungBelumDibaca(admin));
    expect((await ringkasShellOperator(op)).jumlahNotifikasi).toBe(await hitungBelumDibaca(op));
    expect((await ambilBadgeWarga(warga)).jumlahNotifikasi).toBe(await hitungBelumDibaca(warga));
  });

  it("paginasi di SQL: halaman tidak tumpang tindih, total konsisten, kategori menyaring", async () => {
    const h1 = await listNotifikasi(warga, { tab: "semua", halaman: 1, ukuran: 2 });
    const h2 = await listNotifikasi(warga, { tab: "semua", halaman: 2, ukuran: 2 });
    const [{ n }] = await testDb.execute<{ n: number }>(sql`select count(*)::int as n from notifikasi where penerima_id = ${warga.id}::uuid`);
    expect(h1.total).toBe(Number(n));
    expect(h1.item).toHaveLength(2);
    expect(h1.item.map((i) => i.id)).not.toContain(h2.item[0]?.id);
    expect(h1.item[0].dibuatPada >= h1.item[1].dibuatPada).toBe(true);
    const status = await listNotifikasi(warga, { tab: "semua", kategori: "status", halaman: 1, ukuran: 500 });
    expect(status.item.length).toBeGreaterThan(0);
    expect(status.item.every((i) => i.kategori === "status")).toBe(true);
  });

  it("tandai dibaca hanya milik sendiri; id orang lain = no-op", async () => {
    const [w] = (await baris(warga, "C")).filter((n) => !n.dibaca);
    expect(await tandaiDibaca(admin, w.id)).toBe(false);
    expect(await tandaiDibaca(ptg, "bukan-uuid")).toBe(false);
    expect((await testDb.select().from(notifikasi).where(eq(notifikasi.id, w.id)))[0].dibaca).toBe(false);
    m.sesi = ptg;
    const h = await tandaiDibacaPetugasAksi({ id: w.id });
    expect(h).toEqual({ ok: false, pesan: "Notifikasi tidak ditemukan." });
    m.sesi = warga;
    const hw = await tandaiSatuDibacaWargaAksi(`aduan-${idAduan.C}-masuk`);
    expect(hw.ok).toBe(false);
    expect((await testDb.select().from(notifikasi).where(eq(notifikasi.id, w.id)))[0].dibaca).toBe(false);
    expect(await tandaiDibaca(warga, w.id)).toBe(true);
  });

  it("tandai semua per kategori hanya menyentuh kategori itu", async () => {
    const sebelum = await baris(op, "A");
    expect(sebelum.filter((n) => !n.dibaca).map((n) => n.kategori).sort()).toEqual(["keputusan_admin", "tugas"]);
    await tandaiSemuaDibaca(op, "keputusan_admin");
    const sesudah = await baris(op, "A");
    expect(sesudah.find((n) => n.kategori === "keputusan_admin")!.dibaca).toBe(true);
    expect(sesudah.find((n) => n.kategori === "tugas")!.dibaca).toBe(false);
  });

  it("item sintetis hilang: warga, operator, admin hanya baris tersimpan; tandai semua tidak menyisipkan baris", async () => {
    const w = await muatNotifikasiWarga(warga);
    expect(w.every((i) => UUID.test(i.id) && i.tersimpanDb)).toBe(true);
    const kodeA = kodeAduan[0];
    expect(w.filter((i) => i.judul.includes(`(${kodeA})`) && i.jenis === "laporan_diteruskan" && i.waktu >= mulai.toISOString())).toHaveLength(1);
    const o = await muatNotifikasiOperator(op);
    expect(o.every((i) => UUID.test(i.id))).toBe(true);
    const adm = await muatNotifikasiAdmin(admin);
    expect(adm.tersimpan.every((i) => typeof i.kategori === "string")).toBe(true);

    const hitungBaris = async () =>
      Number((await testDb.execute<{ n: number }>(sql`select count(*)::int as n from notifikasi where penerima_id = ${warga.id}::uuid`))[0].n);
    const n0 = await hitungBaris();
    expect(await tandaiSatuDibacaWarga(warga, `aduan-${idAduan.A}-dikerjakan`)).toBe(false);
    await tandaiSemuaDibacaWarga(warga);
    expect(await hitungBaris()).toBe(n0);
    expect(await hitungBelumDibaca(warga)).toBe(0);
    expect((await ambilBadgeWarga(warga)).jumlahNotifikasi).toBe(0);
  });

  it("petugas: aksi daftar, tandai semua, prefs", async () => {
    m.sesi = ptg;
    const d = await muatNotifikasiPetugasAksi({ tab: "semua", halaman: 1, ukuran: 10 });
    expect(d.ok).toBe(true);
    if (!d.ok) return;
    expect(d.data.item.length).toBeGreaterThan(0);
    expect(d.data.belumDibaca).toBe(await hitungBelumDibaca(ptg));
    const h = await tandaiSemuaDibacaPetugasAksi({});
    expect(h.ok).toBe(true);
    expect(await hitungBelumDibaca(ptg)).toBe(0);

    expect(await simpanPrefNotifPetugasAksi({ tugasBaru: false, fotoUlang: true, hasilCek: true, batasWaktu: false })).toEqual({ ok: true });
    const p = await bacaPrefNotifPetugasAksi();
    expect(p).toEqual({ ok: true, data: { tugasBaru: true, fotoUlang: true, hasilCek: true, batasWaktu: false } });
    expect(await bacaPrefNotifikasi(ptg)).toEqual({ tugasBaru: true, fotoUlang: true, hasilCek: true, batasWaktu: false });
  });

  it("prefs operator & admin tetap kompatibel; simpan menggabungkan, bukan menimpa kunci lain", async () => {
    await aturPref(op, { tugasBaru: true, kunciLain: "tetap" });
    await simpanPrefNotifOperator(op, { tugasBaru: false, fotoUlang: true, hasilCek: true, batasWaktu: true, kendalaPetugas: false });
    expect(await bacaPrefNotifOperator(op)).toEqual({ tugasBaru: false, fotoUlang: true, hasilCek: true, batasWaktu: true, kendalaPetugas: false });
    const [p] = await testDb.select({ pref: profil.prefNotifikasi }).from(profil).where(eq(profil.id, op.id));
    expect(p.pref).toMatchObject({ kunciLain: "tetap", tugasBaru: false });
    await simpanPrefNotifikasi(admin, { perpanjangan: false, lewatBatas: false });
    expect(await bacaPrefNotifikasi(admin)).toMatchObject({ perpanjangan: true, lewatBatas: false, ringkasanHarian: false });
  });

  it("tidak ada baris untuk penerima yang bukan pemiliknya", async () => {
    for (const s of [admin, op, ptg, warga]) {
      const l = await listNotifikasi(s, { tab: "semua", halaman: 1, ukuran: 500 });
      const pemilik = await testDb
        .select({ p: notifikasi.penerimaId })
        .from(notifikasi)
        .where(inArray(notifikasi.id, l.item.map((i) => i.id).concat("00000000-0000-0000-0000-000000000000")));
      expect(pemilik.every((r) => r.p === s.id)).toBe(true);
    }
  });
});
