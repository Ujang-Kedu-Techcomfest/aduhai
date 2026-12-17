import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, kategori, kecamatan, opd, pengaturan, perpanjangan } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { jalankanAksi } from "@/server/aksi";
import { ajukanPerpanjangan, listPerpanjangan, putuskanPerpanjangan } from "@/server/dal/perpanjangan";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const K = { a: "ADH-PJG-001", b: "ADH-PJG-002", dpu: "ADH-PJG-003", salah: "ADH-PJG-004", tanpaTarget: "ADH-PJG-005", c: "ADH-PJG-006", batas: "ADH-PJG-007", hariMaks: "ADH-PJG-008", cekUlang: "ADH-PJG-009" };
const SEMUA = Object.values(K);
const id: Record<string, string> = {};
let admin: SesiPengguna;
let opDpu: SesiPengguna;
let opDishub: SesiPengguna;
const hari = hariIniJakarta();

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}
const target = async (k: string) =>
  (await testDb.select().from(aduan).where(eq(aduan.id, id[k])))[0].targetSelesai;

let aturAsli: { maksPerpanjangan: number; maksTambahanHari: number } | undefined;
const setAturan = (v: Partial<{ maksPerpanjangan: number; maksTambahanHari: number }>) =>
  testDb.update(pengaturan).set(v);

afterAll(async () => {
  try {
    if (aturAsli) await setAturan(aturAsli);
  } finally {
    try {
      await hapusAduanUji(SEMUA);
    } finally {
      await closeTestDb();
    }
  }
});

describe("perpanjangan batas waktu", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    const [a0] = await testDb.select().from(pengaturan).limit(1);
    aturAsli = { maksPerpanjangan: a0.maksPerpanjangan, maksTambahanHari: a0.maksTambahanHari };
    await setAturan({ maksPerpanjangan: 2, maksTambahanHari: 7 });
    await hapusAduanUji(SEMUA);
    admin = await sesiDari(AKUN_DEMO.admin.email);
    opDpu = await sesiDari(AKUN_DEMO.operator.email);
    opDishub = await sesiDari("operator.dishub@demo.aduhai.id");
    const opdDpuId = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!.id;
    const [kat] = await testDb.select().from(kategori).orderBy(kategori.kode).limit(1);
    const [{ id: kecId }] = await testDb.select({ id: kecamatan.id }).from(kecamatan).orderBy(kecamatan.id).limit(1);
    let y = 0;
    const sisip = async (kode: string, v: Partial<typeof aduan.$inferInsert>) => {
      y++;
      const [a] = await testDb
        .insert(aduan)
        .values({
          kode, kategoriId: kat.id, keparahan: 3, skorPrioritas: 10, status: "dikerjakan", opdId: opdDpuId,
          kecamatanId: kecId, targetSelesai: tambahHari(hari, 5), lokasi: { x: 110.7, y: -7.7 - y / 100 }, ...v,
        })
        .returning();
      id[kode] = a.id;
    };
    for (const k of [K.a, K.b, K.dpu, K.c, K.batas, K.hariMaks, K.cekUlang]) await sisip(k, {});
    await sisip(K.salah, { status: "menunggu_cek_bukti" });
    await sisip(K.tanpaTarget, { targetSelesai: null });
  }, 60000);

  it("ajukan membuat baris diajukan; pengajuan kedua ditolak", async () => {
    const r = await ajukanPerpanjangan(opDpu, id[K.a], { tambahanHari: 3, alasan: "Menunggu material" });
    expect(r).toEqual({ ok: true, id: expect.any(String) });
    const baris = await testDb.select().from(perpanjangan).where(eq(perpanjangan.aduanId, id[K.a]));
    expect(baris).toHaveLength(1);
    expect(baris[0]).toMatchObject({ status: "diajukan", tambahanHari: 3, diajukanOleh: opDpu.id });
    const dua = await ajukanPerpanjangan(opDpu, id[K.a], { tambahanHari: 2, alasan: "Lagi ya" });
    expect(dua).toEqual({ ok: false, pesan: "Masih ada pengajuan perpanjangan yang menunggu keputusan." });
  });

  it("pengajuan serentak: hanya satu berhasil", async () => {
    const hasil = await Promise.all([
      ajukanPerpanjangan(opDpu, id[K.c], { tambahanHari: 2, alasan: "Serentak 1" }),
      ajukanPerpanjangan(opDpu, id[K.c], { tambahanHari: 2, alasan: "Serentak 2" }),
    ]);
    expect(hasil.filter((h) => h.ok)).toHaveLength(1);
    expect((await testDb.select().from(perpanjangan).where(eq(perpanjangan.aduanId, id[K.c])))).toHaveLength(1);
  });

  it("status salah atau tanpa target ditolak", async () => {
    const pesan = "Perpanjangan hanya untuk aduan yang sedang dikerjakan.";
    expect(await ajukanPerpanjangan(opDpu, id[K.salah], { tambahanHari: 2, alasan: "Alasan ok" })).toEqual({ ok: false, pesan });
    expect(await ajukanPerpanjangan(opDpu, id[K.tanpaTarget], { tambahanHari: 2, alasan: "Alasan ok" })).toEqual({ ok: false, pesan });
  });

  it("operator OPD lain ditolak (aksi memetakan ke ok:false)", async () => {
    const h = await jalankanAksi(() => ajukanPerpanjangan(opDishub, id[K.dpu], { tambahanHari: 2, alasan: "Bukan milik saya" }));
    expect(h.ok).toBe(false);
    expect((await testDb.select().from(perpanjangan).where(eq(perpanjangan.aduanId, id[K.dpu])))).toHaveLength(0);
    await expect(ajukanPerpanjangan(admin, id[K.dpu], { tambahanHari: 2, alasan: "Admin tidak boleh" })).rejects.toThrow();
  });

  it("list: admin semua, operator OPD-nya, filter status", async () => {
    const a = await listPerpanjangan(admin, { status: "diajukan" });
    const item = a.find((x) => x.aduan.kode === K.a)!;
    expect(item).toMatchObject({ tambahanHari: 3, alasan: "Menunggu material", status: "diajukan", opdSingkatan: "DPU", targetSaatIni: tambahHari(hari, 5) });
    expect(item.aduan.kategoriNama).toBeTruthy();
    expect((await listPerpanjangan(opDpu)).map((x) => x.aduan.kode)).toContain(K.a);
    expect((await listPerpanjangan(opDishub)).map((x) => x.aduan.kode)).not.toContain(K.a);
    expect(await listPerpanjangan({ ...opDpu, role: "warga" })).toEqual([]);
  });

  it("setujui memajukan target tepat n hari; keputusan kedua ditolak", async () => {
    const [p] = await testDb.select().from(perpanjangan).where(eq(perpanjangan.aduanId, id[K.a]));
    expect(await putuskanPerpanjangan(admin, p.id, { setujui: true, catatan: "Silakan" })).toEqual({ ok: true });
    expect(await target(K.a)).toBe(tambahHari(hari, 8));
    const [after] = await testDb.select().from(perpanjangan).where(eq(perpanjangan.id, p.id));
    expect(after).toMatchObject({ status: "disetujui", diputuskanOleh: admin.id, catatanKeputusan: "Silakan" });
    expect(after.diputuskanPada).toBeTruthy();
    expect(await putuskanPerpanjangan(admin, p.id, { setujui: false })).toEqual({ ok: false, pesan: "Pengajuan ini sudah diputuskan." });
    expect(await target(K.a)).toBe(tambahHari(hari, 8));
    // setelah diputuskan, bisa mengajukan lagi
    expect((await ajukanPerpanjangan(opDpu, id[K.a], { tambahanHari: 1, alasan: "Tambah lagi" })).ok).toBe(true);
  });

  it("tolak membiarkan target tetap; hanya admin yang memutuskan", async () => {
    const r = await ajukanPerpanjangan(opDpu, id[K.b], { tambahanHari: 4, alasan: "Cuaca buruk" });
    if (!r.ok) throw new Error("gagal");
    await expect(putuskanPerpanjangan(opDpu, r.id, { setujui: true })).rejects.toThrow();
    expect(await putuskanPerpanjangan(admin, r.id, { setujui: false, catatan: "Tidak cukup alasan" })).toEqual({ ok: true });
    expect(await target(K.b)).toBe(tambahHari(hari, 5));
    const [p] = await testDb.select().from(perpanjangan).where(eq(perpanjangan.id, r.id));
    expect(p.status).toBe("ditolak");
  });

  it("putuskan serentak: hanya satu berhasil, target bergeser sekali", async () => {
    const [p] = await testDb.select().from(perpanjangan).where(eq(perpanjangan.aduanId, id[K.c]));
    const hasil = await Promise.all([
      putuskanPerpanjangan(admin, p.id, { setujui: true }),
      putuskanPerpanjangan(admin, p.id, { setujui: true }),
    ]);
    expect(hasil.filter((h) => h.ok)).toHaveLength(1);
    expect(await target(K.c)).toBe(tambahHari(hari, 7));
  });

  it("aduan tidak lagi dikerjakan: setujui ditolak, tolak tetap boleh", async () => {
    const r = await ajukanPerpanjangan(opDpu, id[K.dpu], { tambahanHari: 3, alasan: "Menunggu material" });
    if (!r.ok) throw new Error("gagal");
    await testDb.update(aduan).set({ status: "menunggu_cek_bukti" }).where(eq(aduan.id, id[K.dpu]));
    expect(await putuskanPerpanjangan(admin, r.id, { setujui: true })).toEqual({
      ok: false,
      pesan: "Aduan sudah tidak dalam pengerjaan; pengajuan tidak dapat disetujui.",
    });
    expect(await target(K.dpu)).toBe(tambahHari(hari, 5));
    const [masihDiajukan] = await testDb.select().from(perpanjangan).where(eq(perpanjangan.id, r.id));
    expect(masihDiajukan.status).toBe("diajukan");
    expect(await putuskanPerpanjangan(admin, r.id, { setujui: false })).toEqual({ ok: true });
    const [p] = await testDb.select().from(perpanjangan).where(eq(perpanjangan.id, r.id));
    expect(p.status).toBe("ditolak");
  });

  it("id tidak dikenal", async () => {
    const nol = "00000000-0000-4000-8000-000000000000";
    expect(await putuskanPerpanjangan(admin, nol, { setujui: true })).toEqual({ ok: false, pesan: "Pengajuan tidak ditemukan." });
  });

  it("batas jumlah perpanjangan tercapai: pengajuan ditolak dengan pesan batas", async () => {
    await setAturan({ maksPerpanjangan: 1 });
    try {
      const r = await ajukanPerpanjangan(opDpu, id[K.batas], { tambahanHari: 1, alasan: "Pertama" });
      if (!r.ok) throw new Error("gagal");
      expect(await putuskanPerpanjangan(admin, r.id, { setujui: true })).toEqual({ ok: true });
      expect(await ajukanPerpanjangan(opDpu, id[K.batas], { tambahanHari: 1, alasan: "Kedua" })).toEqual({
        ok: false,
        pesan: "Aduan ini sudah mencapai batas 1 kali perpanjangan.",
      });
    } finally {
      await setAturan({ maksPerpanjangan: 2 });
    }
  });

  it("total tambahan hari melebihi batas: ditolak dengan sisa hari", async () => {
    const r = await ajukanPerpanjangan(opDpu, id[K.hariMaks], { tambahanHari: 5, alasan: "Pertama" });
    if (!r.ok) throw new Error("gagal");
    expect(await putuskanPerpanjangan(admin, r.id, { setujui: true })).toEqual({ ok: true });
    expect(await ajukanPerpanjangan(opDpu, id[K.hariMaks], { tambahanHari: 3, alasan: "Kedua" })).toEqual({
      ok: false,
      pesan: "Total tambahan waktu maksimal 7 hari; sisa 2 hari.",
    });
    expect((await ajukanPerpanjangan(opDpu, id[K.hariMaks], { tambahanHari: 2, alasan: "Pas sisa" })).ok).toBe(true);
  });

  it("batas dicek ulang saat disetujui jika persetujuan lain terjadi sementara itu", async () => {
    const r = await ajukanPerpanjangan(opDpu, id[K.cekUlang], { tambahanHari: 1, alasan: "Menunggu" });
    if (!r.ok) throw new Error("gagal");
    // persetujuan lain terjadi setelah pengajuan ini dibuat
    await testDb.insert(perpanjangan).values({
      aduanId: id[K.cekUlang], tambahanHari: 1, alasan: "Lain", status: "disetujui", diajukanOleh: opDpu.id,
    });
    await setAturan({ maksPerpanjangan: 1 });
    try {
      expect(await putuskanPerpanjangan(admin, r.id, { setujui: true })).toEqual({
        ok: false,
        pesan: "Aduan ini sudah mencapai batas 1 kali perpanjangan.",
      });
      expect(await target(K.cekUlang)).toBe(tambahHari(hari, 5));
      const [p] = await testDb.select().from(perpanjangan).where(eq(perpanjangan.id, r.id));
      expect(p.status).toBe("diajukan");
    } finally {
      await setAturan({ maksPerpanjangan: 2 });
    }
  });
});
