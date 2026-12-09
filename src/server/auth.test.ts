import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  sub: undefined as string | undefined,
  profil: undefined as { id: string; role: string; aktif: boolean; opdId: string | null; nama: string } | undefined,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: async () => ({ data: m.sub ? { claims: { sub: m.sub } } : null }) },
  }),
}));
vi.mock("@/server/dal/profil", () => ({ bacaProfil: vi.fn(async () => m.profil) }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

import { requireRole, statusAkun } from "./auth";

const WARGA = { id: "u-1", role: "warga", aktif: true, opdId: null, nama: "Sumiyati" };

beforeEach(() => {
  m.sub = undefined;
  m.profil = undefined;
});

describe("statusAkun", () => {
  it("tanpa klaim → tamu", async () => {
    expect(await statusAkun()).toBe("tamu");
  });
  it("login tanpa profil → tanpa-profil", async () => {
    m.sub = "u-1";
    expect(await statusAkun()).toBe("tanpa-profil");
  });
  it("profil nonaktif → nonaktif", async () => {
    m.sub = "u-1";
    m.profil = { ...WARGA, aktif: false };
    expect(await statusAkun()).toBe("nonaktif");
  });
  it("profil aktif → sesi", async () => {
    m.sub = "u-1";
    m.profil = WARGA;
    expect(await statusAkun()).toEqual({ id: "u-1", role: "warga", opdId: null, nama: "Sumiyati" });
  });
});

describe("requireRole", () => {
  it("tamu → /masuk", async () => {
    await expect(requireRole("warga")).rejects.toThrow("REDIRECT:/masuk");
  });
  it("tanpa profil → /daftar?mode=google", async () => {
    m.sub = "u-1";
    await expect(requireRole("warga")).rejects.toThrow("REDIRECT:/daftar?mode=google");
  });
  it("nonaktif → /masuk", async () => {
    m.sub = "u-1";
    m.profil = { ...WARGA, aktif: false };
    await expect(requireRole("warga")).rejects.toThrow("REDIRECT:/masuk");
  });
  it("role salah → beranda role-nya", async () => {
    m.sub = "u-1";
    m.profil = { ...WARGA, role: "petugas" };
    await expect(requireRole("warga", "admin")).rejects.toThrow("REDIRECT:/petugas");
  });
  it("role cocok → sesi", async () => {
    m.sub = "u-1";
    m.profil = WARGA;
    await expect(requireRole("warga")).resolves.toMatchObject({ id: "u-1", role: "warga" });
  });
});
