import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { profil } from "@/db/schema";
import { daftarWarga, petakanHasilSignUp } from "@/server/lapor/daftar";
import { adminAuthClient, anonClient, closeTestDb, testDb } from "./helpers";

const EMAIL = "daftar-test@aduhai.test";
const dibuat: string[] = [];

async function hapusSisa() {
  const { data } = await adminAuthClient().listUsers({ perPage: 1000 });
  for (const u of data.users.filter((x) => x.email === EMAIL)) {
    await adminAuthClient().deleteUser(u.id);
  }
}

// signUp nyata ke Supabase lokal (konfirmasi email off).
async function signUp(email: string, password: string) {
  const { data, error } = await anonClient().auth.signUp({ email, password });
  if (data?.user) dibuat.push(data.user.id);
  return petakanHasilSignUp(data, error);
}

afterAll(async () => {
  await hapusSisa();
  for (const id of dibuat) await adminAuthClient().deleteUser(id).catch(() => {});
  await closeTestDb();
});

describe("daftarWarga", () => {
  it("validasi tanpa memanggil signUp", async () => {
    const fn = vi.fn();
    const deps = { signUp: fn };
    expect(await daftarWarga({ nama: "A", email: "a@b.co", password: "12345678" }, deps)).toEqual({
      ok: false,
      pesan: "Nama minimal 2 karakter.",
    });
    expect(await daftarWarga({ nama: "Budi", email: "bukan-email", password: "12345678" }, deps)).toEqual({
      ok: false,
      pesan: "Format email tidak valid.",
    });
    expect(await daftarWarga({ nama: "Budi", email: "a@b.co", password: "1234567" }, deps)).toEqual({
      ok: false,
      pesan: "Password minimal 8 karakter.",
    });
    expect(fn).not.toHaveBeenCalled();
  });

  it("daftar baru membuat profil warga; daftar ulang → sudah terdaftar", async () => {
    await hapusSisa();
    const input = { nama: "  Warga Uji  ", email: EMAIL, password: "rahasia-123456" };
    const hasil = await daftarWarga(input, { signUp });
    expect(hasil).toEqual({ ok: true, perluKonfirmasi: false });
    const { data } = await adminAuthClient().listUsers({ perPage: 1000 });
    const user = data.users.find((u) => u.email === EMAIL)!;
    const [baris] = await testDb.select().from(profil).where(eq(profil.id, user.id));
    expect(baris).toMatchObject({ role: "warga", aktif: true, nama: "Warga Uji" });

    const lagi = await daftarWarga(input, { signUp });
    expect(lagi).toEqual({ ok: false, pesan: "Email sudah terdaftar. Silakan masuk." });
  });

  it("error lain → pesan umum", async () => {
    const hasil = await daftarWarga(
      { nama: "Budi", email: "a@b.co", password: "12345678" },
      { signUp: async () => ({ userId: null, sudahAda: false, perluKonfirmasi: false, error: "boom" }) },
    );
    expect(hasil).toEqual({ ok: false, pesan: "Pendaftaran gagal. Coba lagi." });
  });

  it("profil gagal dibuat: user auth dihapus dan pesan umum", async () => {
    await hapusSisa();
    const hapusUser = vi.fn((id: string) => adminAuthClient().deleteUser(id).then(() => {}));
    const hasil = await daftarWarga(
      { nama: "Budi", email: EMAIL, password: "rahasia-123456" },
      {
        signUp,
        hapusUser,
        buatProfil: async () => {
          throw new Error("db mati");
        },
      },
    );
    expect(hasil).toEqual({ ok: false, pesan: "Pendaftaran gagal. Coba lagi." });
    expect(hapusUser).toHaveBeenCalledTimes(1);
    const { data } = await adminAuthClient().listUsers({ perPage: 1000 });
    expect(data.users.some((u) => u.email === EMAIL)).toBe(false);
  });
});

describe("petakanHasilSignUp", () => {
  it("identities kosong → sudahAda", () => {
    expect(petakanHasilSignUp({ user: { id: "u", identities: [] }, session: null }, null)).toMatchObject({
      userId: null,
      sudahAda: true,
    });
  });
  it("user_already_exists → sudahAda", () => {
    expect(petakanHasilSignUp(null, { code: "user_already_exists", message: "x" })).toMatchObject({
      sudahAda: true,
    });
  });
  it("sukses tanpa sesi → perluKonfirmasi", () => {
    expect(petakanHasilSignUp({ user: { id: "u", identities: [{}] }, session: null }, null)).toEqual({
      userId: "u",
      sudahAda: false,
      perluKonfirmasi: true,
      error: null,
    });
  });
});
