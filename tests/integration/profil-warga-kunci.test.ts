import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { kecamatan, profil } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, testDb } from "./helpers";

const m = vi.hoisted(() => ({
  sesi: null as unknown,
  updateUserById: vi.fn(async () => ({ error: null })),
  getUserById: vi.fn(async (): Promise<{ data: { user: { user_metadata: Record<string, unknown> } | null }; error: null }> => ({
    data: { user: { user_metadata: {} } },
    error: null,
  })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("@/server/auth", async (impor) => ({
  ...(await impor<typeof import("@/server/auth")>()),
  requireRole: vi.fn(async () => m.sesi),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ auth: { admin: { updateUserById: m.updateUserById, getUserById: m.getUserById } } }),
}));

import { perbaruiProfilWargaAksi } from "@/app/warga/profil/actions";
import { perbaruiProfilWarga } from "@/server/dal/profil";

const auth = adminAuthClient();
const PESAN = "Email, nomor HP, dan NIK belum bisa diubah. Hubungi admin.";
const NIK = "3374010101010001";
const HP = "6281200000077";
let sesi: SesiPengguna;
let asli: typeof profil.$inferSelect;
let kecId: string;

const input = (o: Record<string, string> = {}) => ({
  nama: "Warga Uji",
  nik: NIK,
  noHp: HP,
  email: AKUN_DEMO.warga.email,
  kota: "Kota Semarang" as const,
  kecamatan: "Gayamsari" as const,
  kelurahan: "Kelurahan Uji",
  ...o,
});
const baca = async () => (await testDb.select().from(profil).where(eq(profil.id, sesi.id)))[0];

beforeAll(async () => {
  await seed(testDb, auth);
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === AKUN_DEMO.warga.email)!;
  sesi = (await getSesiDariUserId(u.id))!;
  m.sesi = sesi;
  asli = await baca();
  kecId = (await testDb.select().from(kecamatan).where(eq(kecamatan.nama, "Gayamsari")))[0].id;
}, 60000);

beforeEach(async () => {
  m.updateUserById.mockClear();
  m.getUserById.mockClear();
  await testDb.update(profil).set({ nama: asli.nama, nik: NIK, noHp: HP, kecamatanId: asli.kecamatanId, kelurahan: asli.kelurahan }).where(eq(profil.id, sesi.id));
});

afterAll(async () => {
  await testDb
    .update(profil)
    .set({ nama: asli.nama, nik: asli.nik, noHp: asli.noHp, kecamatanId: asli.kecamatanId, kelurahan: asli.kelurahan })
    .where(eq(profil.id, sesi.id));
  await closeTestDb();
});

describe("profil warga: identitas terkunci (aksi langsung)", () => {
  it.each([
    ["email", { email: "lain@contoh.id" }],
    ["noHp", { noHp: "6281299999999" }],
    ["nik", { nik: "3374019999999999" }],
  ])("%s berbeda ditolak tanpa menyentuh Auth dan tanpa mengubah profil", async (_f, ubah) => {
    const h = await perbaruiProfilWargaAksi(input({ ...ubah, nama: "Nama Baru" }));
    expect(h).toEqual({ ok: false, pesan: PESAN });
    expect(m.updateUserById).not.toHaveBeenCalled();
    const p = await baca();
    expect(p.nama).toBe(asli.nama);
    expect(p.nik).toBe(NIK);
    expect(p.noHp).toBe(HP);
  });

  it("nilai sama dengan format berbeda diterima; nama dan wilayah bisa diubah", async () => {
    const h = await perbaruiProfilWargaAksi(
      input({
        nik: "3374 0101 0101 0001",
        noHp: "+62 812-0000-0077",
        email: ` ${AKUN_DEMO.warga.email.toUpperCase()} `,
        nama: "Nama Baru",
        kelurahan: "Kelurahan Baru",
      }),
    );
    expect(h.ok).toBe(true);
    const p = await baca();
    expect(p).toMatchObject({ nama: "Nama Baru", kelurahan: "Kelurahan Baru", kecamatanId: kecId, nik: NIK, noHp: HP });
    const email = m.updateUserById.mock.calls.flatMap((c) => Object.keys((c as unknown[])[1] as object));
    expect(email).not.toContain("email");
    expect(email).not.toContain("phone");
  });
});

describe("sinkron nama ke Auth dibandingkan dengan user_metadata Auth", () => {
  const metadata = (nama?: string) =>
    m.getUserById.mockResolvedValueOnce({ data: { user: { user_metadata: nama ? { nama } : {} } }, error: null });

  it("nama profil tidak berubah tetapi metadata Auth usang -> disinkronkan", async () => {
    metadata("Nama Usang");
    expect((await perbaruiProfilWargaAksi(input({ nama: asli.nama }))).ok).toBe(true);
    expect(m.updateUserById).toHaveBeenCalledWith(sesi.id, { user_metadata: { nama: asli.nama } });
  });

  it("metadata Auth sudah sama -> tidak ada panggilan tulis", async () => {
    metadata("Nama Baru");
    expect((await perbaruiProfilWargaAksi(input({ nama: "Nama Baru" }))).ok).toBe(true);
    expect(m.updateUserById).not.toHaveBeenCalled();
  });
});

describe("perbaruiProfilWarga (DAL) menegakkan kunci sendiri", () => {
  it("menolak NIK/HP/email berbeda walau dipanggil langsung", async () => {
    const d = { nama: "X Y", nik: NIK, noHp: HP, email: AKUN_DEMO.warga.email, kecamatanId: kecId, kelurahan: "K1" };
    for (const ubah of [{ nik: "3374019999999999" }, { noHp: "6281299999999" }, { email: "lain@contoh.id" }]) {
      expect(await perbaruiProfilWarga(sesi, { ...d, ...ubah })).toEqual({ ok: false, pesan: PESAN });
    }
    expect((await baca()).nama).toBe(asli.nama);
    expect(await perbaruiProfilWarga(sesi, d)).toEqual({ ok: true });
  });

  it("NIK/HP tidak sah dijawab 'tidak valid', bukan 'terkunci'", async () => {
    const d = { nama: "X Y", nik: NIK, noHp: HP, email: AKUN_DEMO.warga.email, kecamatanId: kecId, kelurahan: "K1" };
    expect(await perbaruiProfilWarga(sesi, { ...d, nik: "123" })).toEqual({ ok: false, pesan: "NIK tidak valid." });
    expect(await perbaruiProfilWarga(sesi, { ...d, noHp: "abc" })).toEqual({ ok: false, pesan: "Nomor HP tidak valid." });
  });
});
