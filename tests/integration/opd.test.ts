import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, kategori, opd, opdKategori, profil } from "@/db/schema";
import { AKUN_DEMO } from "@/lib/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { disposisikanAduan, getDetailAduan } from "@/server/dal/admin-aduan";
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
    const h = await buatOpd(dataOpd("UJX"));
    expect(h.ok).toBe(true);
    if (!h.ok) return;
    const sesi = await getSesiDariUserId(h.operatorId);
    expect(sesi?.role).toBe("operator");
    expect(sesi?.opdId).toBe(h.opdId);
    const [o] = await testDb.select().from(opd).where(eq(opd.id, h.opdId));
    expect(o.aktif).toBe(true);
    const daftar = await listOpd();
    const baris = daftar.find((x) => x.id === h.opdId)!;
    expect(baris.kategori.map((k) => k.kode).sort()).toEqual(["drainase", "jalan_jembatan"]);
    expect(baris.jumlahOperator).toBe(1);
    expect(baris.jumlahPetugas).toBe(0);
    expect(baris.aduanAktif).toBe(0);
  });

  it("singkatan duplikat (tanpa membedakan huruf besar) ditolak", async () => {
    const h = await buatOpd({ ...dataOpd("ujx", EM("dup")), singkatan: "ujx" });
    expect(h).toEqual({ ok: false, pesan: "Singkatan OPD sudah dipakai." });
    const h2 = await buatOpd({ ...dataOpd("dpu", EM("dup2")), singkatan: "dpu" });
    expect(h2).toEqual({ ok: false, pesan: "Singkatan OPD sudah dipakai." });
    const { data } = await auth.listUsers({ perPage: 1000 });
    expect(data.users.some((u) => u.email === EM("dup"))).toBe(false);
  });

  it("akun gagal: OPD baru dihapus lagi dan pesan akun dikembalikan", async () => {
    const h = await buatOpd(dataOpd("UJY", EM("sama")), {
      buatAkun: async () => ({ ok: false, pesan: "Email sudah dipakai akun lain." }),
    });
    expect(h).toEqual({ ok: false, pesan: "Email sudah dipakai akun lain." });
    expect(await testDb.select().from(opd).where(eq(opd.singkatan, "UJY"))).toHaveLength(0);
  });

  it("akun gagal sungguhan (email sudah ada) tidak menyisakan OPD", async () => {
    const h = await buatOpd({ ...dataOpd("UJY"), operator: { nama: "Op", email: AKUN_DEMO.admin.email, password: PASS } });
    expect(h).toEqual({ ok: false, pesan: "Email sudah dipakai akun lain." });
    expect(await testDb.select().from(opd).where(eq(opd.singkatan, "UJY"))).toHaveLength(0);
  });

  it("ubah OPD: nama, singkatan, kategori diganti penuh", async () => {
    const [o] = await testDb.select().from(opd).where(eq(opd.singkatan, "UJX"));
    expect(await ubahOpd(o.id, { kategoriKode: ["pohon_taman"] })).toEqual({ ok: true });
    let baris = (await listOpd()).find((x) => x.id === o.id)!;
    expect(baris.kategori.map((k) => k.kode)).toEqual(["pohon_taman"]);
    expect(await ubahOpd(o.id, { nama: "Dinas Uji Baru", singkatan: "UJZ" })).toEqual({ ok: true });
    baris = (await listOpd()).find((x) => x.id === o.id)!;
    expect(baris.nama).toBe("Dinas Uji Baru");
    expect(baris.singkatan).toBe("UJZ");
    // singkatan sendiri boleh dipakai ulang; milik OPD lain tidak
    expect(await ubahOpd(o.id, { singkatan: "ujz" })).toEqual({ ok: true });
    expect(await ubahOpd(o.id, { singkatan: "UJZ" })).toEqual({ ok: true });
    expect(await ubahOpd(o.id, { singkatan: "Dishub" })).toEqual({ ok: false, pesan: "Singkatan OPD sudah dipakai." });
    expect(await ubahOpd("00000000-0000-4000-8000-000000000000", { nama: "Xyz" })).toEqual({
      ok: false,
      pesan: "OPD tidak ditemukan.",
    });
    const kats = await testDb.select().from(opdKategori).where(eq(opdKategori.opdId, o.id));
    expect(kats).toHaveLength(1);
  });

  it("tambah operator ke OPD", async () => {
    const [o] = await testDb.select().from(opd).where(eq(opd.singkatan, "UJZ"));
    const h = await tambahOperatorOpd(o.id, { nama: "Operator Dua", email: EM("dua"), password: PASS });
    expect(h.ok).toBe(true);
    if (h.ok) expect((await getSesiDariUserId(h.userId))?.opdId).toBe(o.id);
    expect((await listOpd()).find((x) => x.id === o.id)!.jumlahOperator).toBe(2);
    expect(await tambahOperatorOpd("00000000-0000-4000-8000-000000000000", { nama: "Op", email: EM("tiga"), password: PASS })).toEqual({
      ok: false,
      pesan: "OPD tidak ditemukan.",
    });
  });

  it("nonaktif OPD dengan aduan aktif ditolak; tanpa aduan berhasil dan hilang dari saran/disposisi", async () => {
    const dpu = (await testDb.select().from(opd).where(eq(opd.singkatan, "DPU")))[0];
    const n = (await listOpd()).find((x) => x.id === dpu.id)!.aduanAktif;
    expect(n).toBeGreaterThan(0);
    expect(await aturAktifOpd(dpu.id, false)).toEqual({ ok: false, pesan: `OPD masih menangani ${n} aduan aktif.` });
    expect((await testDb.select().from(opd).where(eq(opd.id, dpu.id)))[0].aktif).toBe(true);

    const [o] = await testDb.select().from(opd).where(eq(opd.singkatan, "UJZ"));
    // OPD uji menangani pohon_taman; buat aduan uji menunggu verifikasi dengan kategori itu
    const [kat] = await testDb.select().from(kategori).where(eq(kategori.kode, "pohon_taman"));
    await testDb.execute(sql`insert into aduan (kode, kategori_id, keparahan, skor_prioritas, status, lokasi)
      values (${KODE_ADUAN}, ${kat.id}, 3, 10, 'menunggu_verifikasi', ST_SetSRID(ST_MakePoint(110.42, -6.99), 4326))`);
    const [ad] = await testDb.select().from(aduan).where(eq(aduan.kode, KODE_ADUAN));
    expect((await getDetailAduan(admin, ad.id))!.saranOpd.some((s) => s.id === o.id)).toBe(true);

    expect(await aturAktifOpd(o.id, false)).toEqual({ ok: true });
    expect((await getDetailAduan(admin, ad.id))!.saranOpd.some((s) => s.id === o.id)).toBe(false);
    expect(await disposisikanAduan(admin, ad.id, { opdId: o.id })).toEqual({
      ok: false,
      pesan: "OPD tidak ditemukan atau nonaktif.",
    });
    expect(await aturAktifOpd(o.id, true)).toEqual({ ok: true });
    expect((await getDetailAduan(admin, ad.id))!.saranOpd.some((s) => s.id === o.id)).toBe(true);
    expect(await aturAktifOpd("00000000-0000-4000-8000-000000000000", false)).toEqual({
      ok: false,
      pesan: "OPD tidak ditemukan.",
    });
  });
});
