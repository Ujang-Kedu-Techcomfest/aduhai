import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { aduan, kategori, kecamatan, opd, profil } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { buatAkunDinas } from "@/server/akun-dinas";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { aturAktifPetugas, listPetugasOpd, tambahPetugasOpd, ubahPetugas } from "@/server/dal/akun-dinas";
import { seed } from "../../scripts/seed";
import { adminAuthClient, anonClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const EMAIL = (s: string) => `akun-dinas-${s}@aduhai.test`;
const PASS = "sementara123";
const K = { aktif: "ADH-UAD-001", lewat: "ADH-UAD-002", selesai: "ADH-UAD-003", cek: "ADH-UAD-004", tinjau: "ADH-UAD-005" };
const dibuat: string[] = [];
let admin: SesiPengguna;
let opDpu: SesiPengguna;
let opDishub: SesiPengguna;
let opdDpuId: string;
let opdDishubId: string;
let kecId: string;

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

async function buatPetugas(s: string, opdId: string, nama = "Petugas Uji") {
  const r = await buatAkunDinas({ nama, email: EMAIL(s), password: PASS, role: "petugas", opdId, kecamatanId: kecId });
  if (!r.ok) throw new Error(r.pesan);
  dibuat.push(r.userId);
  return r.userId;
}

async function hapusSisa() {
  const { data } = await auth.listUsers({ perPage: 1000 });
  for (const u of data.users.filter((x) => x.email?.startsWith("akun-dinas-"))) await auth.deleteUser(u.id);
}

afterAll(async () => {
  await hapusAduanUji(Object.values(K));
  await hapusSisa();
  await closeTestDb();
});

describe("akun dinas: tim petugas", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    await hapusAduanUji(Object.values(K));
    await hapusSisa();
    admin = await sesiDari(AKUN_DEMO.admin.email);
    opDpu = await sesiDari(AKUN_DEMO.operator.email);
    opDishub = await sesiDari("operator.dishub@demo.aduhai.id");
    const opds = await testDb.select().from(opd);
    opdDpuId = opds.find((o) => o.singkatan === "DPU")!.id;
    opdDishubId = opds.find((o) => o.singkatan === "Dishub")!.id;
    kecId = (await testDb.select().from(kecamatan))[0].id;
  }, 60000);

  it("validasi input tanpa menyentuh deps", async () => {
    const deps = { buatUser: vi.fn(), hapusUser: vi.fn(), buatProfil: vi.fn() };
    const dasar = { nama: "Budi", email: "b@x.co", password: PASS, role: "petugas" as const, opdId: opdDpuId };
    expect(await buatAkunDinas({ ...dasar, nama: "B" }, deps)).toEqual({ ok: false, pesan: "Nama 2–80 karakter." });
    expect(await buatAkunDinas({ ...dasar, email: "x" }, deps)).toEqual({ ok: false, pesan: "Format email tidak valid." });
    expect(await buatAkunDinas({ ...dasar, password: "1234567" }, deps)).toEqual({
      ok: false,
      pesan: "Password sementara minimal 8 karakter.",
    });
    expect(deps.buatUser).not.toHaveBeenCalled();
  });

  it("tambah petugas: bisa masuk dan sesinya petugas di OPD-nya", async () => {
    const uid = await buatPetugas("a", opdDpuId, "Petugas A");
    const { data, error } = await anonClient().auth.signInWithPassword({ email: EMAIL("a"), password: PASS });
    expect(error).toBeNull();
    expect(data.user?.id).toBe(uid);
    const s = await getSesiDariUserId(uid);
    expect(s).toMatchObject({ role: "petugas", opdId: opdDpuId, nama: "Petugas A" });
  });

  it("email duplikat ditolak dengan pesan", async () => {
    const r = await buatAkunDinas({
      nama: "Lain",
      email: EMAIL("a"),
      password: PASS,
      role: "petugas",
      opdId: opdDpuId,
    });
    expect(r).toEqual({ ok: false, pesan: "Email sudah dipakai akun lain." });
  });

  it("profil gagal dibuat: user auth dihapus lagi", async () => {
    let userId = "";
    const r = await buatAkunDinas(
      { nama: "Gagal", email: EMAIL("gagal"), password: PASS, role: "petugas", opdId: opdDpuId },
      {
        buatProfil: async (v) => {
          userId = v.id;
          throw new Error("boom");
        },
      },
    );
    expect(r).toEqual({ ok: false, pesan: "Akun gagal dibuat. Coba lagi." });
    expect(userId).not.toBe("");
    const { data } = await auth.getUserById(userId);
    expect(data.user).toBeNull();
  });

  it("listPetugasOpd: cakupan, email, beban kerja", async () => {
    const uidB = await buatPetugas("b", opdDpuId, "Petugas B");
    await buatPetugas("dishub", opdDishubId, "Petugas Dishub");
    const [kat] = await testDb.select().from(kategori);
    const hari = hariIniJakarta();
    const isi = async (kode: string, y: number, v: Partial<typeof aduan.$inferInsert>) =>
      testDb.insert(aduan).values({
        kode,
        kategoriId: kat.id,
        keparahan: 3,
        status: "dikerjakan",
        opdId: opdDpuId,
        petugasId: uidB,
        targetSelesai: tambahHari(hari, 3),
        lokasi: { x: 110.6, y: -7.7 - y / 100 },
        ...v,
      });
    await isi(K.aktif, 1, {});
    await isi(K.lewat, 2, { status: "foto_ulang", targetSelesai: tambahHari(hari, -2) });
    await isi(K.selesai, 3, { status: "selesai", targetSelesai: tambahHari(hari, -5) });
    // Menunggu cek / perlu tinjau: tetap tugas aktif tetapi sisa harinya dibekukan, tidak dihitung lewat batas.
    await isi(K.cek, 4, { status: "menunggu_cek_bukti", targetSelesai: tambahHari(hari, -4) });
    await isi(K.tinjau, 5, { status: "perlu_tinjau_bukti", targetSelesai: tambahHari(hari, -4) });

    const d = await listPetugasOpd(opDpu);
    const emails = d.map((x) => x.email);
    expect(emails).toContain(EMAIL("a"));
    expect(emails).not.toContain(EMAIL("dishub"));
    const b = d.find((x) => x.id === uidB)!;
    expect(b).toMatchObject({ nama: "Petugas B", email: EMAIL("b"), aktif: true, tugasAktif: 4, lewatBatas: 1 });
    expect(b.kecamatanNama).toBeTruthy();
    expect(d.find((x) => x.email === EMAIL("a"))).toMatchObject({ tugasAktif: 0, lewatBatas: 0 });

    const adm = await listPetugasOpd(admin);
    expect(adm.map((x) => x.email)).toEqual(expect.arrayContaining([EMAIL("a"), EMAIL("dishub")]));
    expect(adm.find((x) => x.email === EMAIL("dishub"))!.opdSingkatan).toBe("Dishub");
    expect(await listPetugasOpd({ ...opDpu, opdId: null })).toEqual([]);
    expect(await listPetugasOpd({ ...opDpu, role: "petugas" })).toEqual([]);
  });

  it("operator tidak bisa mengubah atau menonaktifkan petugas OPD lain", async () => {
    const [p] = await testDb.select().from(profil).where(inArray(profil.nama, ["Petugas Dishub"]));
    const pesan = "Petugas tidak ditemukan atau bukan wewenang Anda.";
    expect(await ubahPetugas(opDpu, p.id, { nama: "Diretas" })).toEqual({ ok: false, pesan });
    expect(await aturAktifPetugas(opDpu, p.id, false)).toEqual({ ok: false, pesan });
    const [sesudah] = await testDb.select().from(profil).where(eq(profil.id, p.id));
    expect(sesudah).toMatchObject({ nama: "Petugas Dishub", aktif: true });
    // Operator Dishub boleh.
    expect(await ubahPetugas(opDishub, p.id, { nama: "Petugas Dishub 2" })).toEqual({ ok: true });
  });

  it("ubahPetugas: nama dan kecamatan", async () => {
    const [p] = await testDb.select().from(profil).where(eq(profil.nama, "Petugas A"));
    expect(await ubahPetugas(opDpu, p.id, { nama: "Petugas A Baru", kecamatanId: null })).toEqual({ ok: true });
    const [s] = await testDb.select().from(profil).where(eq(profil.id, p.id));
    expect(s).toMatchObject({ nama: "Petugas A Baru", kecamatanId: null });
    expect(await ubahPetugas(opDpu, p.id, { kecamatanId: "00000000-0000-4000-8000-000000000000" })).toEqual({
      ok: false,
      pesan: "Kecamatan tidak ditemukan.",
    });
    // Bukan petugas (operator demo) tidak bisa diubah lewat jalur ini.
    expect(await ubahPetugas(opDpu, opDpu.id, { nama: "X" })).toMatchObject({ ok: false });
  });

  it("nonaktif dengan tugas aktif ditolak dengan jumlah", async () => {
    const [p] = await testDb.select().from(profil).where(eq(profil.nama, "Petugas B"));
    expect(await aturAktifPetugas(opDpu, p.id, false)).toEqual({
      ok: false,
      pesan: "Petugas masih memiliki 4 tugas aktif. Alihkan dulu ke petugas lain.",
    });
    const [s] = await testDb.select().from(profil).where(eq(profil.id, p.id));
    expect(s.aktif).toBe(true);
  });

  it("nonaktif tanpa tugas: aktif=false, tidak ada sesi; aktifkan lagi memulihkan", async () => {
    const [p] = await testDb.select().from(profil).where(eq(profil.nama, "Petugas A Baru"));
    expect(await aturAktifPetugas(opDpu, p.id, false)).toEqual({ ok: true });
    expect(await getSesiDariUserId(p.id)).toBeNull();
    expect((await listPetugasOpd(opDpu)).find((x) => x.id === p.id)!.aktif).toBe(false);
    // Admin boleh mengaktifkan kembali.
    expect(await aturAktifPetugas(admin, p.id, true)).toEqual({ ok: true });
    expect(await getSesiDariUserId(p.id)).not.toBeNull();
  });

  it("aturAktifPetugas: bukan petugas / id tak ada ditolak", async () => {
    const pesan = "Petugas tidak ditemukan atau bukan wewenang Anda.";
    expect(await aturAktifPetugas(admin, opDpu.id, false)).toEqual({ ok: false, pesan });
    expect(await aturAktifPetugas(admin, "00000000-0000-4000-8000-000000000000", false)).toEqual({ ok: false, pesan });
  });

  it("OPD nonaktif: operator tidak bisa menambah/mengubah petugas", async () => {
    const [p] = await testDb.select().from(profil).where(eq(profil.nama, "Petugas B"));
    const buatAkun = vi.fn();
    await testDb.update(opd).set({ aktif: false }).where(eq(opd.id, opdDpuId));
    try {
      const pesan = "OPD Anda sedang nonaktif.";
      expect(
        await tambahPetugasOpd(opDpu, { nama: "Baru", email: EMAIL("nonaktif"), password: PASS }, { buatAkun }),
      ).toEqual({ ok: false, pesan });
      expect(buatAkun).not.toHaveBeenCalled();
      expect(await ubahPetugas(opDpu, p.id, { nama: "Diubah" })).toEqual({ ok: false, pesan });
      // Admin tidak terikat status OPD operator.
      expect(await ubahPetugas(admin, p.id, { nama: "Petugas B" })).toEqual({ ok: true });
    } finally {
      await testDb.update(opd).set({ aktif: true }).where(eq(opd.id, opdDpuId));
    }
    const [s2] = await testDb.select().from(profil).where(eq(profil.id, p.id));
    expect(s2.nama).toBe("Petugas B");
    // OPD aktif lagi: jalan normal.
    expect(
      await tambahPetugasOpd(opDpu, { nama: "Baru", email: EMAIL("nonaktif"), password: PASS }, { buatAkun: async () => ({ ok: true, userId: "x" }) }),
    ).toEqual({ ok: true, userId: "x" });
  });
});
