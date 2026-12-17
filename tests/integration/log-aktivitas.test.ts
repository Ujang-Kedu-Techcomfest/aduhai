import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { aduan, kandidatDuplikat, kategori, opd, profil, riwayatPengaturan, riwayatStatus } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { koreksiAduan } from "@/server/dal/admin-aduan";
import { abaikanKandidatDuplikat } from "@/server/dal/duplikat";
import { ubahPetugas } from "@/server/dal/akun-dinas";
import { aturTangguhWarga } from "@/server/dal/admin-kelola";
import { ajukanPerpanjangan, putuskanPerpanjangan } from "@/server/dal/perpanjangan";
import { laporkanKendala, tindaklanjutiKendala } from "@/server/dal/kendala";
import { aturAktifOpd } from "@/server/dal/opd";
import { gantiPetugas } from "@/server/dal/opd-tugas";
import { bersihkanRincian, catatAktivitas, listLogAktivitas, listPelakuLog } from "@/server/dal/log-aktivitas";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

let sesiAktif: SesiPengguna;
vi.mock("@/server/auth", async (orig) => ({
  ...(await orig<typeof import("@/server/auth")>()),
  requireRole: vi.fn(async () => sesiAktif),
}));

const auth = adminAuthClient();
const K = { koreksi: "ADH-UJL-001", kerja: "ADH-UJL-002", dup: "ADH-UJL-003", dupB: "ADH-UJL-004" };
const id: Record<string, string> = {};
const OPD_UJI = "UJL";
let admin: SesiPengguna;
let opDpu: SesiPengguna;
let petDpu: SesiPengguna;
let warga: SesiPengguna;
let opdUjiId: string;
let petLain: SesiPengguna;
let opdDpuId: string;

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

async function logUji() {
  return testDb.execute<{ tindakan: string; pelaku_id: string | null; peran: string; objek_jenis: string; objek_id: string | null; objek_label: string | null; rincian: Record<string, unknown> | null }>(
    sql`select tindakan, pelaku_id, peran, objek_jenis, objek_id, objek_label, rincian from log_aktivitas
        where objek_label like 'ADH-UJL-%' or objek_label like 'UJL%' order by dibuat_pada, id`,
  );
}

async function bersihLog() {
  await testDb.transaction(async (tx) => {
    await tx.execute(sql`alter table log_aktivitas disable trigger log_aktivitas_append_only`);
    await tx.execute(sql`delete from log_aktivitas where objek_label like 'ADH-UJL-%' or objek_label like 'UJL%'`);
    // Baris akun/warga/OPD hasil aksi uji (label bukan berawalan UJL): hapus berdasar id yang dipakai uji.
    const ids = [petDpu?.id, warga?.id, opdUjiId].filter((x): x is string => !!x);
    if (ids.length > 0) await tx.execute(sql`delete from log_aktivitas where objek_id in (${sql.join(ids.map((x) => sql`${x}`), sql`, `)})`);
    await tx.execute(sql`alter table log_aktivitas enable trigger log_aktivitas_append_only`);
  });
  await testDb.execute(sql`delete from riwayat_pengaturan where ringkasan like 'UJL%'`);
}

beforeAll(async () => {
  await seed(testDb, auth);
  await bersihLog();
  await hapusAduanUji(Object.values(K));
  await testDb.delete(opd).where(eq(opd.singkatan, OPD_UJI));
  admin = await sesiDari(AKUN_DEMO.admin.email);
  opDpu = await sesiDari(AKUN_DEMO.operator.email);
  petDpu = await sesiDari(AKUN_DEMO.petugas.email);
  warga = await sesiDari(AKUN_DEMO.warga.email);
  petLain = await sesiDari("petugas.dishub@demo.aduhai.id");
  sesiAktif = admin;
  await bersihLog();
  const kats = await testDb.select().from(kategori);
  const jalan = kats.find((k) => k.kode === "jalan_jembatan")!;
  const lain = kats.find((k) => k.kode !== "jalan_jembatan")!;
  const dpu = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!;
  opdDpuId = dpu.id;
  const sisip = async (kode: string, v: Partial<typeof aduan.$inferInsert>) => {
    const [a] = await testDb
      .insert(aduan)
      .values({ kode, kategoriId: jalan.id, keparahan: 3, skorPrioritas: 10, status: "menunggu_verifikasi", lokasi: { x: 110.61, y: -7.61 }, ...v })
      .returning();
    id[kode] = a.id;
  };
  await sisip(K.koreksi, { lokasi: { x: 110.61, y: -7.61 } });
  await sisip(K.kerja, {
    status: "dikerjakan", opdId: dpu.id, petugasId: petDpu.id, targetSelesai: "2030-01-10", lokasi: { x: 110.62, y: -7.62 },
  });
  await sisip(K.dup, { lokasi: { x: 110.63, y: -7.63 } });
  await sisip(K.dupB, { lokasi: { x: 110.64, y: -7.64 }, kategoriId: lain.id });
  const [o] = await testDb
    .insert(opd)
    .values({ kabupatenKotaId: dpu.kabupatenKotaId, nama: "OPD Uji Log", singkatan: OPD_UJI, aktif: true })
    .returning();
  opdUjiId = o.id;
});

afterAll(async () => {
  await bersihLog();
  await testDb.update(profil).set({ aktif: true }).where(eq(profil.id, warga.id));
  await hapusAduanUji(Object.values(K));
  await testDb.delete(opd).where(eq(opd.singkatan, OPD_UJI));
  await closeTestDb();
});

describe("tabel log_aktivitas", () => {
  it("append-only: update, delete, truncate ditolak", async () => {
    await testDb.transaction((tx) =>
      catatAktivitas(tx, { pelaku: admin, tindakan: "koreksi_aduan", objek: { jenis: "aduan", id: id[K.koreksi], label: "UJL-append" } }),
    );
    await expect(testDb.execute(sql`update log_aktivitas set peran = 'x' where objek_label = 'UJL-append'`)).rejects.toThrow();
    await expect(testDb.execute(sql`delete from log_aktivitas where objek_label = 'UJL-append'`)).rejects.toThrow();
    await expect(testDb.execute(sql`truncate log_aktivitas`)).rejects.toThrow();
    const [r] = await testDb.execute<{ n: number }>(sql`select count(*)::int n from log_aktivitas where objek_label = 'UJL-append'`);
    expect(r.n).toBe(1);
  });

  it("rollback transaksi aksi = tidak ada log", async () => {
    await expect(
      testDb.transaction(async (tx) => {
        await catatAktivitas(tx, { pelaku: admin, tindakan: "koreksi_aduan", objek: { jenis: "aduan", id: id[K.koreksi], label: "UJL-rollback" } });
        throw new Error("gagal di tengah");
      }),
    ).rejects.toThrow("gagal di tengah");
    const [r] = await testDb.execute<{ n: number }>(sql`select count(*)::int n from log_aktivitas where objek_label = 'UJL-rollback'`);
    expect(r.n).toBe(0);
  });

  it("rincian: kunci data pribadi dibuang, string dipotong", async () => {
    await testDb.transaction((tx) =>
      catatAktivitas(tx, {
        pelaku: admin,
        tindakan: "buat_akun_dinas",
        objek: { jenis: "akun", label: "UJL-rincian" },
        rincian: { role: "petugas", email: "a@b.c", password: "rahasia", nik: "1", noHp: "08", catatan: "x".repeat(900) },
      }),
    );
    const [r] = await testDb.execute<{ rincian: Record<string, string> }>(sql`select rincian from log_aktivitas where objek_label = 'UJL-rincian'`);
    expect(Object.keys(r.rincian)).toEqual(["role", "catatan"]);
    expect(r.rincian.catatan.length).toBeLessThanOrEqual(300);
  });

  it("bersihkanRincian: cocokkan token kunci, bukan substring", () => {
    const r = bersihkanRincian({
      jumlahPelapor: 3, tahun: 2026, nik: "1", no_hp: "2", "no-telp": "3", userEmail: "a", NIK_pelapor: "x",
      noHP: "9", password_baru: "p", ApiKey: "k", hpPelapor: "h", otp: "1", keyword: 1, kategoriId: 4, tokenisasi: 2,
    });
    expect(r).toEqual({ jumlahPelapor: 3, tahun: 2026, keyword: 1, kategoriId: 4, tokenisasi: 2 });
  });

  it("bersihkanRincian: token KTP/WA/telpon dan token berakhiran angka ikut dibuang", () => {
    const r = bersihkanRincian({
      ktp: "1", nomorKtp: "1", nomorktp: "1", noKTP: "1", wa: "1", noWa: "1", nowa: "1", whatsapp: "1", telpon: "1",
      handphone: "1", nik2: "1", nik_3: "1", email1: "a", hp2: "1", ok: 1, waktu: "08:00", kategori2: 3,
    });
    expect(r).toEqual({ ok: 1, waktu: "08:00", kategori2: 3 });
  });

  it("bersihkanRincian: menyaring objek bersarang dan array, kunci tanpa pandang huruf", () => {
    const r = bersihkanRincian({
      role: "petugas",
      Detail: { NoHP: "08", alamat: "Jl. A", ok: "x".repeat(400), dalam: { Email: "a@b", nilai: 1 } },
      daftar: [{ telp: "1", nama: "A" }, "y".repeat(400), 5],
      phone: "1",
      apiKey: "k",
      kunci: "k",
      secret: "s",
    });
    expect(r).toEqual({
      role: "petugas",
      Detail: { ok: "x".repeat(300), dalam: { nilai: 1 } },
      daftar: [{ nama: "A" }, "y".repeat(300), 5],
    });
  });

  it("RLS aktif tanpa policy", async () => {
    const [r] = await testDb.execute<{ rls: boolean; n: number }>(sql`
      select c.relrowsecurity as rls, (select count(*)::int from pg_policies where tablename = 'log_aktivitas') as n
      from pg_class c where c.relname = 'log_aktivitas'`);
    expect(r).toEqual({ rls: true, n: 0 });
  });
});

describe("aksi mencatat log di transaksi yang sama", () => {
  it("koreksi aduan, abaikan kandidat", async () => {
    const kat = (await testDb.select().from(kategori)).find((k) => k.kode !== "jalan_jembatan")!;
    expect(await koreksiAduan(admin, id[K.koreksi], { kategoriKode: kat.kode as never, keparahan: 4 })).toEqual({ ok: true });
    const [kd] = await testDb
      .insert(kandidatDuplikat)
      .values({ aduanId: id[K.dup], aduanMiripId: id[K.dupB], keyakinan: 0.8, alasan: "uji" })
      .returning();
    expect(await abaikanKandidatDuplikat(admin, kd.id)).toEqual({ ok: true });
    // aksi gagal tidak mencatat
    expect((await abaikanKandidatDuplikat(admin, kd.id)).ok).toBe(false);
    const log = await logUji();
    expect(log.map((l) => l.tindakan)).toEqual(expect.arrayContaining(["koreksi_aduan", "abaikan_kandidat_duplikat"]));
    expect(log.filter((l) => l.tindakan === "abaikan_kandidat_duplikat")).toHaveLength(1);
    const k = log.find((l) => l.tindakan === "koreksi_aduan" && l.objek_label === K.koreksi)!;
    expect(k).toMatchObject({ pelaku_id: admin.id, peran: "admin", objek_jenis: "aduan", objek_id: id[K.koreksi], objek_label: K.koreksi });
    expect(k.rincian).toMatchObject({ keparahan: 4 });
  });

  it("perpanjangan (operator mengajukan, admin memutuskan) dan kendala (petugas, operator)", async () => {
    const aju = await ajukanPerpanjangan(opDpu, id[K.kerja], { tambahanHari: 3, alasan: "Menunggu material" });
    expect(aju.ok).toBe(true);
    if (!aju.ok) return;
    const [p] = await testDb.execute<{ id: string }>(sql`select id from perpanjangan where aduan_id = ${id[K.kerja]} and status = 'diajukan'`);
    expect(await putuskanPerpanjangan(admin, p.id, { setujui: true, catatan: "oke" })).toEqual({ ok: true });
    const kd = await laporkanKendala(petDpu, { aduanId: id[K.kerja], alasan: "cuaca", catatan: "Hujan deras seharian" });
    expect(kd.ok).toBe(true);
    if (!kd.ok) return;
    expect(await tindaklanjutiKendala(opDpu, kd.id)).toEqual({ ok: true });
    const log = (await logUji()).filter((l) => l.objek_label === K.kerja);
    expect(log.map((l) => [l.tindakan, l.peran])).toEqual([
      ["ajukan_perpanjangan", "operator"],
      ["putuskan_perpanjangan", "admin"],
      ["laporkan_kendala", "petugas"],
      ["tindaklanjuti_kendala", "operator"],
    ]);
    expect(log[1].rincian).toMatchObject({ setujui: true, tambahanHari: 3 });
  });

  it("ganti petugas: tercatat hanya bila petugas berubah", async () => {
    await testDb.update(profil).set({ opdId: opdDpuId }).where(eq(profil.id, petLain.id));
    try {
      expect(await gantiPetugas(opDpu, id[K.kerja], petDpu.id)).toEqual({ ok: true }); // sama
      expect(await gantiPetugas(opDpu, id[K.kerja], petLain.id)).toEqual({ ok: true });
      const rows = await testDb.execute<{ tindakan: string; peran: string; rincian: Record<string, string> }>(
        sql`select tindakan, peran, rincian from log_aktivitas where tindakan = 'ganti_petugas' and objek_label = ${K.kerja}`,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0].peran).toBe("operator");
      expect(rows[0].rincian).toEqual({ petugasLama: petDpu.nama, petugasBaru: petLain.nama });
      // petugas tidak valid: tidak ada log tambahan
      expect((await gantiPetugas(opDpu, id[K.kerja], warga.id)).ok).toBe(false);
      const [n] = await testDb.execute<{ n: number }>(sql`select count(*)::int n from log_aktivitas where tindakan = 'ganti_petugas' and objek_label = ${K.kerja}`);
      expect(n.n).toBe(1);
    } finally {
      await testDb.update(profil).set({ opdId: petLain.opdId }).where(eq(profil.id, petLain.id));
      await testDb.update(aduan).set({ petugasId: petDpu.id }).where(eq(aduan.id, id[K.kerja]));
    }
  });

  it("akun petugas, tangguhkan warga, OPD", async () => {
    expect(await ubahPetugas(admin, petDpu.id, { nama: petDpu.nama })).toEqual({ ok: true });
    expect(await aturTangguhWarga(admin, warga.id, false, "UJL uji tangguh")).toEqual({ ok: true });
    expect(await aturTangguhWarga(admin, warga.id, true, "UJL pulih")).toEqual({ ok: true });
    expect(await aturAktifOpd(admin, opdUjiId, false)).toEqual({ ok: true });
    expect(await aturAktifOpd(admin, opdUjiId, true)).toEqual({ ok: true });
    const rows = await testDb.execute<{ tindakan: string; objek_label: string | null }>(
      sql`select tindakan, objek_label from log_aktivitas where objek_id in (${petDpu.id}, ${warga.id}, ${opdUjiId}) order by dibuat_pada, id`,
    );
    expect(rows.map((x) => x.tindakan)).toEqual(
      expect.arrayContaining(["ubah_petugas", "tangguhkan_warga", "pulihkan_warga", "nonaktifkan_opd", "aktifkan_opd"]),
    );
    // jangan ada NIK/HP/email di rincian
    const bocor = await testDb.execute(
      sql`select 1 from log_aktivitas where objek_id in (${petDpu.id}, ${warga.id}, ${opdUjiId}) and rincian::text ~* '(nik|email|password|no_?hp)'`,
    );
    expect(bocor).toHaveLength(0);
    // bersihkan baris uji berdasar id (label tidak berawalan UJL pada akun sungguhan)
    await testDb.transaction(async (tx) => {
      await tx.execute(sql`alter table log_aktivitas disable trigger log_aktivitas_append_only`);
      await tx.execute(sql`delete from log_aktivitas where objek_id in (${petDpu.id}, ${warga.id}, ${opdUjiId})`);
      await tx.execute(sql`alter table log_aktivitas enable trigger log_aktivitas_append_only`);
    });
  });
});

describe("pembaca gabungan", () => {
  const FILTER = { cari: "UJL", hari: null } as const;

  beforeAll(async () => {
    await testDb.insert(riwayatPengaturan).values({ bagian: "kategori", oleh: admin.id, ringkasan: "UJL ubah pengaturan" });
  });

  it("menyatukan riwayat status, pengaturan, dan log aktivitas; urutan stabil", async () => {
    const { baris, total } = await listLogAktivitas(admin, FILTER, { nomor: 1, ukuran: 100 });
    const tindakan = baris.map((b) => b.tindakan);
    expect(tindakan).toContain("UJL ubah pengaturan");
    expect(tindakan).toContain("Mengajukan perpanjangan 3 hari");
    expect(baris.some((b) => b.aduan?.kode === K.koreksi)).toBe(true);
    expect(total).toBe(baris.length);
    const waktu = baris.map((b) => b.waktu);
    expect([...waktu].sort().reverse()).toEqual(waktu);
    const lagi = await listLogAktivitas(admin, FILTER, { nomor: 1, ukuran: 100 });
    expect(lagi.baris.map((b) => b.id)).toEqual(baris.map((b) => b.id));
    for (const b of baris) expect(b.objek).toBeTruthy();
  });

  it("paginasi di SQL: total tetap, halaman tidak tumpang tindih", async () => {
    const semua = await listLogAktivitas(admin, FILTER, { nomor: 1, ukuran: 100 });
    const h1 = await listLogAktivitas(admin, FILTER, { nomor: 1, ukuran: 3 });
    const h2 = await listLogAktivitas(admin, FILTER, { nomor: 2, ukuran: 3 });
    expect(h1.total).toBe(semua.total);
    expect(h1.baris).toHaveLength(3);
    expect([...h1.baris, ...h2.baris].map((b) => b.id)).toEqual(semua.baris.slice(0, 6).map((b) => b.id));
  });

  it("filter peran, pengguna, jenis, periode", async () => {
    const op = await listLogAktivitas(admin, { ...FILTER, peran: "operator" }, { nomor: 1, ukuran: 100 });
    expect(op.baris.length).toBeGreaterThan(0);
    expect(op.baris.every((b) => b.pelaku.peran === "operator")).toBe(true);
    const pet = await listLogAktivitas(admin, { ...FILTER, pengguna: petDpu.id }, { nomor: 1, ukuran: 100 });
    expect(pet.baris.every((b) => b.pelaku.id === petDpu.id)).toBe(true);
    expect(pet.baris.length).toBeGreaterThan(0);
    const pjg = await listLogAktivitas(admin, { ...FILTER, jenis: "perpanjangan" }, { nomor: 1, ukuran: 100 });
    expect(pjg.baris.length).toBe(4);
    const pgr = await listLogAktivitas(admin, { ...FILTER, jenis: "pengaturan" }, { nomor: 1, ukuran: 100 });
    expect(pgr.baris.map((b) => b.tindakan)).toEqual(["UJL ubah pengaturan"]);
    // periode Jakarta inklusif: hari ini mencakup semua baris uji; rentang kemarin saja kosong
    const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const dalam = await listLogAktivitas(admin, { cari: "UJL", dari: hariIni, sampai: hariIni }, { nomor: 1, ukuran: 100 });
    expect(dalam.total).toBe((await listLogAktivitas(admin, FILTER, { nomor: 1, ukuran: 100 })).total);
    const kemarin = new Date(Date.now() - 86_400_000 * 2).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const luar = await listLogAktivitas(admin, { cari: "UJL", dari: kemarin, sampai: kemarin }, { nomor: 1, ukuran: 100 });
    expect(luar.total).toBe(0);
    const h1 = await listLogAktivitas(admin, { cari: "UJL", hari: 1 }, { nomor: 1, ukuran: 100 });
    expect(h1.total).toBe(dalam.total);
  });

  it("cari: wildcard % dan _ di-escape", async () => {
    const a = await listLogAktivitas(admin, { cari: "%", hari: null }, { nomor: 1, ukuran: 5 });
    const b = await listLogAktivitas(admin, { cari: "UJL_%zzz", hari: null }, { nomor: 1, ukuran: 5 });
    expect(b.total).toBe(0);
    expect(a.total).toBeLessThan((await listLogAktivitas(admin, { hari: null }, { nomor: 1, ukuran: 5 })).total);
  });

  it("hanya admin; daftar pelaku mencakup pelaku log aktivitas dan tanpa warga", async () => {
    await expect(listLogAktivitas(opDpu, {}, { nomor: 1, ukuran: 5 })).rejects.toThrow();
    const pel = await listPelakuLog(admin);
    expect(pel.map((p) => p.id)).toEqual(expect.arrayContaining([admin.id, opDpu.id, petDpu.id]));
    expect(pel.some((p) => p.id === warga.id)).toBe(false);
  });

  it("CSV: baris sama dengan pembaca, formula dinetralkan, hanya admin", async () => {
    const { GET } = await import("@/app/admin/log/csv/route");
    sesiAktif = admin;
    await testDb.insert(riwayatStatus).values({ aduanId: id[K.dup], dari: null, ke: "menunggu_verifikasi", oleh: admin.id, catatan: "=CMD() UJL" });
    const res = await GET(new Request("http://x/admin/log/csv?q=UJL&hari=semua"));
    expect(res.headers.get("content-type")).toContain("text/csv");
    const teks = (await res.text()).replace(/^﻿/, "");
    const barisCsv = teks.split("\r\n");
    const { baris, total } = await listLogAktivitas(admin, { cari: "UJL", hari: null }, { nomor: 1, ukuran: 10_000 });
    expect(barisCsv.length - 1).toBe(total);
    expect(barisCsv.length - 1).toBe(baris.length);
    expect(teks).toContain(`"'=CMD() UJL"`);
    expect(teks).not.toContain(`"=CMD()`);
  });
});
