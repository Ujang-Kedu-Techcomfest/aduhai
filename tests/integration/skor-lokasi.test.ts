import { eq, inArray, like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, laporan, lokasiPenting, pengaturan, profil } from "@/db/schema";
import type { SesiPengguna } from "@/server/auth";
import { db } from "@/db";
import {
  bacaPengaturanLengkap,
  hapusLokasiPenting,
  simpanPengaturan,
  tambahLokasiPenting,
  ubahLokasiPenting,
} from "@/server/dal/admin-kelola";
import { hitungUlangSkor, hitungUlangSkorAktif, buatLaporanBaru, tambahPendukungTx, type InputLaporan } from "@/server/dal/laporan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { hitungSkorPrioritas } from "@/domain/prioritas";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { getSesiDariUserId } from "@/server/auth";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, hapusLaporanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const P = "UJI-SKOR ";
// Titik uji di Kalimantan: jauh dari lokasi penting seed.
const TITIK = { lat: -1.5, lng: 113.5 };
const geser = (m: number) => ({ lat: TITIK.lat + m / 111_320, lng: TITIK.lng });
let admin: SesiPengguna;
let warga: SesiPengguna;
let awal: typeof pengaturan.$inferSelect;
const kodeAduan: string[] = [];
const kodeLaporan: string[] = [];

const hasilAi = {
  relevan: true, alasanTolak: null, kategoriKode: "jalan_jembatan" as const,
  jenisKerusakan: "lubang", keparahan: 3 as const, deskripsi: "Lubang di jalan",
};
function input(titik: { lat: number; lng: number }): InputLaporan {
  return { fotoPath: "uji/skor.jpg", titik, alamat: "Jl. Uji", deskripsi: "Lubang", kategoriKode: "jalan_jembatan", keparahan: 3, hasilAi };
}
async function aduanBaru(titik = TITIK) {
  const r = await buatLaporanBaru(warga, input(titik));
  kodeLaporan.push(r.laporanKode);
  kodeAduan.push(r.aduan!.kode);
  return r.aduan!.id;
}
const skor = async (id: string) => (await testDb.select({ s: aduan.skorPrioritas }).from(aduan).where(eq(aduan.id, id)))[0].s;
async function lokasi(nama: string, geserM: number, radiusM: number, tambahanSkor: number) {
  const p = geser(geserM);
  const [l] = await testDb.insert(lokasiPenting).values({ nama: P + nama, jenis: "lainnya", lokasi: { x: p.lng, y: p.lat }, radiusM, tambahanSkor }).returning({ id: lokasiPenting.id });
  return l.id;
}
async function ekspektasi(id: string, faktor: number) {
  const { bobot } = await bacaPengaturan();
  return hitungSkorPrioritas({ keparahan: 3, faktorLokasi: faktor, jumlahPelapor: 1, umurHari: 0 }, bobot);
}

beforeAll(async () => {
  await seed(testDb, auth);
  const [a] = await testDb.select({ id: profil.id, nama: profil.nama }).from(profil).where(eq(profil.role, "admin")).limit(1);
  admin = { id: a.id, role: "admin", opdId: null, nama: a.nama } as SesiPengguna;
  const { data } = await auth.listUsers({ perPage: 1000 });
  warga = (await getSesiDariUserId(data.users.find((x) => x.email === AKUN_DEMO.warga.email)!.id))!;
  [awal] = await testDb.select().from(pengaturan).limit(1);
});

afterAll(async () => {
  await testDb.update(pengaturan).set(awal).where(eq(pengaturan.id, true));
  await testDb.delete(lokasiPenting).where(like(lokasiPenting.nama, `${P}%`));
  await hapusAduanUji(kodeAduan);
  await hapusLaporanUji(kodeLaporan);
  await testDb.execute(sql`delete from riwayat_pengaturan where oleh = ${admin.id} and dibuat_pada > now() - interval '30 minutes'`);
  await closeTestDb();
});

describe("faktor lokasi = max(tambahan_skor) / 30", () => {
  it("dua lokasi tumpang tindih (10 dan 15): faktor 15/30; di luar radius: 0", async () => {
    await lokasi("A", 0, 300, 10);
    await lokasi("B", 50, 300, 15);
    const dekat = await aduanBaru(geser(100));
    expect(await skor(dekat)).toBe(await ekspektasi(dekat, 15 / 30));
    const jauh = await aduanBaru(geser(5000));
    expect(await skor(jauh)).toBe(await ekspektasi(jauh, 0));
    expect(await skor(dekat)).toBeGreaterThan(await skor(jauh));
  });

  it("hitungUlangSkor dan hitungUlangSkorAktif menghasilkan skor yang sama dengan rumus domain", async () => {
    const ids = await testDb.select({ id: aduan.id }).from(aduan).where(inArray(aduan.kode, kodeAduan));
    await db.transaction(async (tx) => {
      await tx.update(aduan).set({ skorPrioritas: 1 }).where(inArray(aduan.kode, kodeAduan));
      await hitungUlangSkorAktif(tx);
    });
    const setBased = new Map<string, number>();
    for (const { id } of ids) setBased.set(id, (await skor(id))!);
    await db.transaction(async (tx) => {
      for (const { id } of ids) expect(await hitungUlangSkor(tx, id)).toBe(setBased.get(id));
    });
    for (const k of kodeAduan) {
      const [r] = await testDb.select({ id: aduan.id, s: aduan.skorPrioritas, lat: sql<number>`ST_Y(lokasi)` }).from(aduan).where(eq(aduan.kode, k));
      expect(r.s).toBe(await ekspektasi(r.id, Math.abs(Number(r.lat) - TITIK.lat) < 0.002 ? 15 / 30 : 0));
    }
  });

  it("ubah bobot menghitung ulang aduan aktif, bukan yang selesai", async () => {
    const aktif = await aduanBaru(geser(100));
    const selesai = await aduanBaru(geser(100));
    await testDb.execute(sql`alter table aduan disable trigger user`);
    await testDb.update(aduan).set({ status: "selesai", skorPrioritas: 7 }).where(eq(aduan.id, selesai));
    await testDb.execute(sql`alter table aduan enable trigger user`);
    const a = await bacaPengaturanLengkap(admin);
    const h = await simpanPengaturan(admin, "prioritas", { bobotKeparahan: 20, bobotLokasiPenting: 40, bobotPelapor: 20, bobotUmur: 20 }, a.versi);
    expect(h.ok).toBe(true);
    const { bobot } = await bacaPengaturan();
    expect(bobot.lokasiPenting).toBe(40);
    expect(await skor(aktif)).toBe(await ekspektasi(aktif, 15 / 30));
    expect(await skor(selesai)).toBe(7);
  });

  it("ubah lokasi dan hapus lokasi menghitung ulang aduan aktif", async () => {
    const id = await aduanBaru(geser(100));
    const [b] = await testDb.select({ id: lokasiPenting.id }).from(lokasiPenting).where(eq(lokasiPenting.nama, `${P}B`));
    const [a] = await testDb.select({ id: lokasiPenting.id }).from(lokasiPenting).where(eq(lokasiPenting.nama, `${P}A`));
    const pB = geser(50);
    const r1 = await ubahLokasiPenting(admin, b.id, { nama: `${P}B`, jenis: "lainnya", lat: pB.lat, lng: pB.lng, radiusM: 300, tambahanSkor: 30 });
    expect(r1.ok).toBe(true);
    expect(await skor(id)).toBe(await ekspektasi(id, 1));
    const r2 = await hapusLokasiPenting(admin, b.id);
    expect(r2.ok).toBe(true);
    expect(await skor(id)).toBe(await ekspektasi(id, 10 / 30));
    await hapusLokasiPenting(admin, a.id);
    expect(await skor(id)).toBe(await ekspektasi(id, 0));
  });

  it("tambah lokasi menghitung ulang dan mengembalikan jumlah yang berubah", async () => {
    const id = await aduanBaru(geser(100));
    const p = geser(100);
    const h = await tambahLokasiPenting(admin, [{ nama: `${P}C`, jenis: "sekolah", lat: p.lat, lng: p.lng, radiusM: 50, tambahanSkor: 30 }]);
    expect(h.ok).toBe(true);
    if (h.ok) expect(h.dihitungUlang).toBeGreaterThanOrEqual(1);
    expect(await skor(id)).toBe(await ekspektasi(id, 1));
  });
});

describe("import CSV divalidasi di server, semua-atau-tidak", () => {
  const baris = (i: number) => ({ nama: `${P}Impor ${i}`, jenis: "sekolah" as const, lat: -1.6 - i * 0.0005, lng: 113.6, radiusM: 100, tambahanSkor: 5 });
  const hitung = async () => (await testDb.select({ n: sql<number>`count(*)::int` }).from(lokasiPenting).where(like(lokasiPenting.nama, `${P}Impor%`)))[0].n;

  it("baris 37 rusak: pesan menyebut baris 37 dan tidak ada yang tersimpan", async () => {
    const daftar = Array.from({ length: 40 }, (_, i) => baris(i));
    daftar[36] = { ...daftar[36], lat: 45 };
    const h = await tambahLokasiPenting(admin, daftar);
    expect(h.ok).toBe(false);
    if (!h.ok) expect(h.pesan).toMatch(/Baris 37\b/);
    expect(await hitung()).toBe(0);
  });

  it("501 baris ditolak; duplikat dalam berkas ditolak; nama rumus dinetralkan", async () => {
    expect((await tambahLokasiPenting(admin, Array.from({ length: 501 }, (_, i) => baris(i)))).ok).toBe(false);
    expect((await tambahLokasiPenting(admin, [baris(1), baris(1)])).ok).toBe(false);
    expect(await hitung()).toBe(0);
    const h = await tambahLokasiPenting(admin, [{ ...baris(2), nama: `=${P}Impor 2x` }]);
    expect(h.ok).toBe(true);
    const [l] = await testDb.select({ nama: lokasiPenting.nama }).from(lokasiPenting).where(like(lokasiPenting.nama, `%Impor 2x`));
    expect(l.nama.startsWith("=")).toBe(false);
  });

  it("ubah lokasi di luar Indonesia ditolak di server", async () => {
    const [l] = await testDb.select().from(lokasiPenting).where(like(lokasiPenting.nama, `${P}Impor%`)).limit(1);
    const h = await ubahLokasiPenting(admin, l.id, { nama: "Valid nama", jenis: "lainnya", lat: 50, lng: 10, radiusM: 100, tambahanSkor: 5 });
    expect(h.ok).toBe(false);
  });
});

async function tambahPendukung(tx: Parameters<typeof tambahPendukungTx>[0], aduanId: string, pelaporId: string) {
  const l = await tambahPendukungTx(tx, {
    aduanId, pelaporId, lokasi: { x: TITIK.lng, y: TITIK.lat }, alamat: null, deskripsi: "Dukungan", fotoPath: "uji/skor.jpg", hasilAi: null,
  });
  kodeLaporan.push(l.kode);
}

describe("parity set-based vs per aduan vs rumus domain", () => {
  it("banyak pelapor, umur 3 dan 20 hari, keparahan 1 dan 5", async () => {
    await testDb.delete(lokasiPenting).where(like(lokasiPenting.nama, `${P}%`));
    await lokasi("PAR", 0, 300, 20);
    const pelapor = (await testDb.select({ id: profil.id }).from(profil).limit(8)).map((p) => p.id);
    expect(pelapor.length).toBeGreaterThanOrEqual(6);
    const ids: { id: string; kep: 1 | 5; umur: number; n: number }[] = [];
    for (const kep of [1, 5] as const) {
      for (const umur of [3, 20]) {
        const id = await aduanBaru(geser(120));
        await testDb.execute(sql`alter table aduan disable trigger user`);
        await testDb.update(aduan).set({ keparahan: kep, dibuatPada: new Date(Date.now() - umur * 86_400_000 - 3_600_000) }).where(eq(aduan.id, id));
        await testDb.execute(sql`alter table aduan enable trigger user`);
        await db.transaction(async (tx) => {
          for (const p of pelapor.slice(0, 6)) await tambahPendukung(tx, id, p);
        });
        ids.push({ id, kep, umur, n: 0 });
      }
    }
    const { bobot } = await bacaPengaturan();
    const perAduan = new Map<string, number>();
    await db.transaction(async (tx) => {
      for (const { id } of ids) perAduan.set(id, await hitungUlangSkor(tx, id));
      await tx.update(aduan).set({ skorPrioritas: 0 }).where(inArray(aduan.id, ids.map((x) => x.id)));
      await hitungUlangSkorAktif(tx);
    });
    for (const { id, kep, umur } of ids) {
      const [{ n }] = await testDb.select({ n: sql<number>`count(distinct pelapor_id)::int` }).from(laporan).where(eq(laporan.aduanId, id));
      expect(n).toBeGreaterThanOrEqual(5);
      const domain = hitungSkorPrioritas({ keparahan: kep, faktorLokasi: 20 / 30, jumlahPelapor: n, umurHari: umur }, bobot);
      expect(await skor(id)).toBe(perAduan.get(id));
      expect(perAduan.get(id)).toBe(domain);
    }
  });
});

describe("konkurensi hitung ulang massal", () => {
  it("hitung ulang massal yang berpacu dengan dukungan pada aduan yang sama berakhir dengan skor terbaru", async () => {
    await testDb.delete(lokasiPenting).where(like(lokasiPenting.nama, `${P}%`));
    await lokasi("RACE", 0, 300, 20);
    const id = await aduanBaru(geser(120));
    const pelapor = (await testDb.select({ id: profil.id }).from(profil).limit(8)).map((p) => p.id);
    // Skor sengaja tidak sama dengan hasil hitung supaya hitung ulang massal ingin menulis baris ini (dan menunggu kunci).
    await testDb.update(aduan).set({ skorPrioritas: 0 }).where(eq(aduan.id, id));
    let bulk: Promise<number> | undefined;
    await db.transaction(async (tx) => {
      await tx.execute(sql`select id from aduan where id = ${id} for update`);
      bulk = db.transaction((t2) => hitungUlangSkorAktif(t2));
      await new Promise((r) => setTimeout(r, 400));
      for (const p of pelapor.slice(0, 5)) await tambahPendukung(tx, id, p);
    });
    await bulk;
    const [{ n }] = await testDb.select({ n: sql<number>`count(distinct pelapor_id)::int` }).from(laporan).where(eq(laporan.aduanId, id));
    expect(n).toBeGreaterThanOrEqual(5);
    const { bobot } = await bacaPengaturan();
    const [r] = await testDb.select({ k: aduan.keparahan, t: sql<number>`floor(extract(epoch from now()-dibuat_pada)/86400)` }).from(aduan).where(eq(aduan.id, id));
    expect(await skor(id)).toBe(hitungSkorPrioritas({ keparahan: r.k as 3, faktorLokasi: 20 / 30, jumlahPelapor: n, umurHari: Number(r.t) }, bobot));
  });

  it("dua gabungkanAduan silang dan hitung ulang massal tidak deadlock", async () => {
    const [x, y] = [await aduanBaru(geser(7000)), await aduanBaru(geser(7100))];
    const { gabungkanAduan } = await import("@/server/dal/duplikat");
    const hasil = await Promise.all([
      gabungkanAduan(admin, x, y),
      gabungkanAduan(admin, y, x),
      db.transaction((tx) => hitungUlangSkorAktif(tx)).then(() => ({ ok: true })),
    ]);
    expect(hasil.filter((h) => h.ok).length).toBeGreaterThanOrEqual(2);
  });
});
