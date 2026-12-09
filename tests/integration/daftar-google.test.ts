import { afterEach, afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { profil } from "@/db/schema";
import { bacaProfil, providerAkunEmail } from "@/server/dal/profil";
import { lengkapiProfilGoogle } from "@/server/daftar-google";
import { adminAuthClient, closeTestDb, testDb } from "./helpers";

const dibuat: string[] = [];
let n = 0;
function acak() {
  n += 1;
  const r = `${Date.now()}${n}${Math.floor(Math.random() * 1e6)}`;
  return r;
}
function nikAcak() {
  return ("3374" + acak().padStart(12, "7")).slice(-16);
}
function hpAcak() {
  return "8" + acak().slice(-10);
}
async function buatUser() {
  const email = `google-${acak()}@aduhai.test`;
  const { data, error } = await adminAuthClient().createUser({ email, email_confirm: true });
  if (error) throw error;
  dibuat.push(data.user!.id);
  return { id: data.user!.id, email };
}
function input(over: Partial<Parameters<typeof lengkapiProfilGoogle>[1]> = {}) {
  return {
    nama: "Warga Google",
    nik: nikAcak(),
    noHp: hpAcak(),
    email: "ignored@example.com",
    kota: "Kota Semarang",
    kecamatan: "Pedurungan",
    kelurahan: "Tlogosari Kulon",
    setuju: true,
    ...over,
  };
}

afterEach(async () => {
  for (const id of dibuat.splice(0)) {
    await testDb.delete(profil).where(eq(profil.id, id));
    await adminAuthClient().deleteUser(id);
  }
});
afterAll(closeTestDb);

describe("lengkapiProfilGoogle", () => {
  it("membuat profil warga untuk user tanpa profil", async () => {
    const u = await buatUser();
    const i = input();
    expect(await lengkapiProfilGoogle(u, i)).toEqual({ ok: true });
    expect(await bacaProfil(u.id)).toMatchObject({ role: "warga", aktif: true });
    const [b] = await testDb.select().from(profil).where(eq(profil.id, u.id));
    expect(b).toMatchObject({ nik: i.nik, noHp: "62" + i.noHp, kelurahan: "Tlogosari Kulon" });
  });

  it("memakai email sesi, bukan input", async () => {
    const u = await buatUser();
    expect(await lengkapiProfilGoogle(u, input({ email: "lain@example.com" }))).toEqual({ ok: true });
    expect(await bacaProfil(u.id)).toBeDefined();
  });

  it("menolak bila profil sudah ada", async () => {
    const u = await buatUser();
    const i = input();
    const pesan = { ok: false, pesan: "Akun ini sudah terdaftar. Silakan masuk." };
    await lengkapiProfilGoogle(u, i);
    expect(await lengkapiProfilGoogle(u, i)).toEqual(pesan);
    const baris = await testDb.select().from(profil).where(eq(profil.id, u.id));
    expect(baris).toHaveLength(1);
  });

  it("NIK terpakai tidak menghapus user", async () => {
    const a = await buatUser();
    const b = await buatUser();
    const ia = input();
    expect(await lengkapiProfilGoogle(a, ia)).toEqual({ ok: true });
    expect(await lengkapiProfilGoogle(b, input({ nik: ia.nik }))).toMatchObject({ ok: false, field: "nik" });
    const { data } = await adminAuthClient().getUserById(b.id);
    expect(data.user).not.toBeNull();
    expect(await bacaProfil(b.id)).toBeUndefined();
  });
});

describe("providerAkunEmail", () => {
  it("berisi email untuk user admin; kosong untuk email tak dikenal", async () => {
    const u = await buatUser();
    expect(await providerAkunEmail(u.email.toUpperCase())).toContain("email");
    expect(await providerAkunEmail(`tidak-ada-${acak()}@aduhai.test`)).toEqual([]);
  });
});
