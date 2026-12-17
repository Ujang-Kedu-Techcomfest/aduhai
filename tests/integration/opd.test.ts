import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { aduan, kabupatenKota, kategori, opd, opdKategori, profil } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { disposisikanAduan, getDetailAduan } from "@/server/dal/admin-aduan";
import { AksesDitolakError } from "@/server/dal/aduan";
import { aturAktifOpd, buatOpd, listOpd, tambahOperatorOpd, ubahOpd } from "@/server/dal/opd";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const PASS = "sementara123";
const EM = (s: string) => `opd-uji-${s}@aduhai.test`;
const SING = ["UJX", "UJY", "UJZ"];
const KODE_ADUAN = "ADH-OPD-001";
let admin: SesiPengguna;

async function hapusSisa() {
  const { data } = await auth.listUsers({ perPage: 1000 });
  for (const u of data.users.filter((x) => x.email?.startsWith("opd-uji-"))) await auth.deleteUser(u.id);
  const ids = (await testDb.select({ id: opd.id }).from(opd).where(inArray(sql`lower(${opd.singkatan})`, SING.map((s) => s.toLowerCase())))).map(
    (o) => o.id,
  );
  if (ids.length) {
    await testDb.delete(profil).where(inArray(profil.opdId, ids));
    await testDb.update(aduan).set({ opdId: null }).where(inArray(aduan.opdId, ids));
    await testDb.delete(opd).where(inArray(opd.id, ids));
  }
}

const dataOpd = (s: string, email = EM(s)) => ({
  nama: `Dinas Uji ${s}`,
  singkatan: s,
  kategoriKode: ["jalan_jembatan", "drainase"] as ("jalan_jembatan" | "drainase")[],
  operator: { nama: "Operator Uji", email, password: PASS },
});

afterAll(async () => {
  await hapusAduanUji([KODE_ADUAN]);
  await hapusSisa();
  await closeTestDb();
});

describe("admin: kelola OPD", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    await hapusAduanUji([KODE_ADUAN]);
    await hapusSisa();
    const { data } = await auth.listUsers({ perPage: 1000 });
    const u = data.users.find((x) => x.email === AKUN_DEMO.admin.email)!;
    admin = (await getSesiDariUserId(u.id))!;
  });

  it("buat OPD + kategori + operator yang bisa dipakai", async () => {
    const h = await buatOpd(admin, dataOpd("UJX"));
    expect(h.ok).toBe(true);
    if (!h.ok) return;
    const sesi = await getSesiDariUserId(h.operatorId);
    expect(sesi?.role).toBe("operator");
    expect(sesi?.opdId).toBe(h.opdId);
    const [o] = await testDb.select().from(opd).where(eq(opd.id, h.opdId));
    expect(o.aktif).toBe(true);
    const daftar = await listOpd(admin);
    const baris = daftar.find((x) => x.id === h.opdId)!;
    expect(baris.kategori.map((k) => k.kode).sort()).toEqual(["drainase", "jalan_jembatan"]);
    expect(baris.jumlahOperator).toBe(1);
    expect(baris.jumlahPetugas).toBe(0);
    expect(baris.aduanAktif).toBe(0);
  });

  it("keunikan singkatan per kabupaten/kota: kota lain boleh sama, kota sama ditolak indeks", async () => {
    const [kota] = await testDb.insert(kabupatenKota).values({ nama: "Kota Uji Singkatan" }).returning();
    try {
      const [a] = await testDb.insert(opd).values({ kabupatenKotaId: kota.id, nama: "Dinas PU Kota Uji", singkatan: "DPU" }).returning();
      expect(a.singkatan).toBe("DPU");
      await expect(
        testDb.insert(opd).values({ kabupatenKotaId: kota.id, nama: "Dobel", singkatan: "dpu" }),
      ).rejects.toMatchObject({ cause: { code: "23505" } });
    } finally {
      await testDb.delete(opd).where(eq(opd.kabupatenKotaId, kota.id));
      await testDb.delete(kabupatenKota).where(eq(kabupatenKota.id, kota.id));
    }
  });

  it("singkatan duplikat (tanpa membedakan huruf besar) ditolak", async () => {
    const h = await buatOpd(admin, { ...dataOpd("ujx", EM("dup")), singkatan: "ujx" });
    expect(h).toEqual({ ok: false, pesan: "Singkatan OPD sudah dipakai." });
    const h2 = await buatOpd(admin, { ...dataOpd("dpu", EM("dup2")), singkatan: "dpu" });
    expect(h2).toEqual({ ok: false, pesan: "Singkatan OPD sudah dipakai." });
    const { data } = await auth.listUsers({ perPage: 1000 });
    expect(data.users.some((u) => u.email === EM("dup"))).toBe(false);
  });

  it("akun gagal: OPD baru dihapus lagi dan pesan akun dikembalikan", async () => {
    const h = await buatOpd(admin, dataOpd("UJY", EM("sama")), {
      buatAkun: async () => ({ ok: false, pesan: "Email sudah dipakai akun lain." }),
    });
    expect(h).toEqual({ ok: false, pesan: "Email sudah dipakai akun lain." });
    expect(await testDb.select().from(opd).where(eq(opd.singkatan, "UJY"))).toHaveLength(0);
  });

  it("akun gagal sungguhan (email sudah ada) tidak menyisakan OPD", async () => {
    const h = await buatOpd(admin, { ...dataOpd("UJY"), operator: { nama: "Op", email: AKUN_DEMO.admin.email, password: PASS } });
    expect(h).toEqual({ ok: false, pesan: "Email sudah dipakai akun lain." });
    expect(await testDb.select().from(opd).where(eq(opd.singkatan, "UJY"))).toHaveLength(0);
  });

  it("ubah OPD: nama, singkatan, kategori diganti penuh", async () => {
    const [o] = await testDb.select().from(opd).where(eq(opd.singkatan, "UJX"));
    expect(await ubahOpd(admin, o.id, { kategoriKode: ["pohon_taman"] })).toEqual({ ok: true });
    let baris = (await listOpd(admin)).find((x) => x.id === o.id)!;
    expect(baris.kategori.map((k) => k.kode)).toEqual(["pohon_taman"]);
    expect(await ubahOpd(admin, o.id, { nama: "Dinas Uji Baru", singkatan: "UJZ" })).toEqual({ ok: true });
    baris = (await listOpd(admin)).find((x) => x.id === o.id)!;
    expect(baris.nama).toBe("Dinas Uji Baru");
    expect(baris.singkatan).toBe("UJZ");
    // singkatan sendiri boleh dipakai ulang; milik OPD lain tidak
    expect(await ubahOpd(admin, o.id, { singkatan: "ujz" })).toEqual({ ok: true });
    expect(await ubahOpd(admin, o.id, { singkatan: "UJZ" })).toEqual({ ok: true });
    expect(await ubahOpd(admin, o.id, { singkatan: "Dishub" })).toEqual({ ok: false, pesan: "Singkatan OPD sudah dipakai." });
    expect(await ubahOpd(admin, "00000000-0000-4000-8000-000000000000", { nama: "Xyz" })).toEqual({
      ok: false,
      pesan: "OPD tidak ditemukan.",
    });
    const kats = await testDb.select().from(opdKategori).where(eq(opdKategori.opdId, o.id));
    expect(kats).toHaveLength(1);
  });

  it("tambah operator ke OPD", async () => {
    const [o] = await testDb.select().from(opd).where(eq(opd.singkatan, "UJZ"));
    const h = await tambahOperatorOpd(admin, o.id, { nama: "Operator Dua", email: EM("dua"), password: PASS });
    expect(h.ok).toBe(true);
    if (h.ok) expect((await getSesiDariUserId(h.userId))?.opdId).toBe(o.id);
    expect((await listOpd(admin)).find((x) => x.id === o.id)!.jumlahOperator).toBe(2);
    expect(await tambahOperatorOpd(admin, "00000000-0000-4000-8000-000000000000", { nama: "Op", email: EM("tiga"), password: PASS })).toEqual({
      ok: false,
      pesan: "OPD tidak ditemukan.",
    });
  });

  it("nonaktif OPD dengan aduan aktif ditolak; tanpa aduan berhasil dan hilang dari saran/disposisi", async () => {
    const dpu = (await testDb.select().from(opd).where(eq(opd.singkatan, "DPU")))[0];
    const n = (await listOpd(admin)).find((x) => x.id === dpu.id)!.aduanAktif;
    expect(n).toBeGreaterThan(0);
    expect(await aturAktifOpd(admin, dpu.id, false)).toEqual({ ok: false, pesan: `OPD masih menangani ${n} aduan aktif.` });
    expect((await testDb.select().from(opd).where(eq(opd.id, dpu.id)))[0].aktif).toBe(true);

    const [o] = await testDb.select().from(opd).where(eq(opd.singkatan, "UJZ"));
    // OPD uji menangani pohon_taman; buat aduan uji menunggu verifikasi dengan kategori itu
    const [kat] = await testDb.select().from(kategori).where(eq(kategori.kode, "pohon_taman"));
    await testDb.execute(sql`insert into aduan (kode, kategori_id, keparahan, skor_prioritas, status, lokasi)
      values (${KODE_ADUAN}, ${kat.id}, 3, 10, 'menunggu_verifikasi', ST_SetSRID(ST_MakePoint(110.42, -6.99), 4326))`);
    const [ad] = await testDb.select().from(aduan).where(eq(aduan.kode, KODE_ADUAN));
    expect((await getDetailAduan(admin, ad.id))!.saranOpd.some((s) => s.id === o.id)).toBe(true);

    expect(await aturAktifOpd(admin, o.id, false)).toEqual({ ok: true });
    expect((await getDetailAduan(admin, ad.id))!.saranOpd.some((s) => s.id === o.id)).toBe(false);
    expect(await disposisikanAduan(admin, ad.id, { opdId: o.id })).toEqual({
      ok: false,
      pesan: "OPD tidak ditemukan atau nonaktif.",
    });
    expect(await aturAktifOpd(admin, o.id, true)).toEqual({ ok: true });
    expect((await getDetailAduan(admin, ad.id))!.saranOpd.some((s) => s.id === o.id)).toBe(true);
    expect(await aturAktifOpd(admin, "00000000-0000-4000-8000-000000000000", false)).toEqual({
      ok: false,
      pesan: "OPD tidak ditemukan.",
    });
  });

  it("OPD nonaktif saat transaksi disposisi ditolak (pra-cek dilewati)", async () => {
    const [o] = await testDb.select().from(opd).where(eq(opd.singkatan, "UJZ"));
    const [ad] = await testDb.select().from(aduan).where(eq(aduan.kode, KODE_ADUAN));
    await testDb.update(opd).set({ aktif: false }).where(eq(opd.id, o.id));
    // Simulasi pra-cek lolos lalu OPD dinonaktifkan: pra-cek membaca OPD aktif.
    const spy = vi.spyOn(db, "select").mockImplementationOnce(
      (() => ({ from: () => ({ where: () => ({ limit: async () => [{ aktif: true }] }) }) })) as never,
    );
    const h = await disposisikanAduan(admin, ad.id, { opdId: o.id });
    spy.mockRestore();
    expect(h).toEqual({ ok: false, pesan: "OPD tidak ditemukan atau nonaktif." });
    const [sesudah] = await testDb.select().from(aduan).where(eq(aduan.id, ad.id));
    expect(sesudah.status).toBe("menunggu_verifikasi");
    expect(sesudah.opdId).toBeNull();
    await testDb.update(opd).set({ aktif: true }).where(eq(opd.id, o.id));
  });

  it("buatOpd: OPD hasil akhir aktif; setelah akun gagal tidak tersisa", async () => {
    const [o] = await testDb.select().from(opd).where(eq(opd.singkatan, "UJX"));
    expect(o).toBeUndefined(); // sudah diganti nama jadi UJZ
    const [z] = await testDb.select().from(opd).where(eq(opd.singkatan, "UJZ"));
    expect(z.aktif).toBe(true);
  });

  it("non-admin ditolak di semua fungsi DAL OPD", async () => {
    const { data } = await auth.listUsers({ perPage: 1000 });
    const u = data.users.find((x) => x.email === AKUN_DEMO.operator.email)!;
    const op = (await getSesiDariUserId(u.id))!;
    const id = "00000000-0000-4000-8000-000000000000";
    await expect(listOpd(op)).rejects.toThrow(AksesDitolakError);
    await expect(buatOpd(op, dataOpd("UJY"))).rejects.toThrow(AksesDitolakError);
    await expect(ubahOpd(op, id, { nama: "Xyz" })).rejects.toThrow(AksesDitolakError);
    await expect(aturAktifOpd(op, id, false)).rejects.toThrow(AksesDitolakError);
    await expect(tambahOperatorOpd(op, id, { nama: "Op", email: EM("x"), password: PASS })).rejects.toThrow(AksesDitolakError);
    expect(await testDb.select().from(opd).where(eq(opd.singkatan, "UJY"))).toHaveLength(0);
  });
});
