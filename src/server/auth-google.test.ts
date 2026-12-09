import { describe, expect, it, vi } from "vitest";
import type { Role } from "@/lib/role";
import { prosesCallbackGoogle } from "./auth-google";

function buatDeps(opsi: { userId?: string | null; profil?: { role: Role; aktif: boolean } }) {
  return {
    tukarKode: vi.fn(async () => (opsi.userId === undefined ? "user-1" : opsi.userId)),
    bacaProfil: vi.fn(async () => opsi.profil),
    keluar: vi.fn(async () => {}),
  };
}

describe("prosesCallbackGoogle", () => {
  it("kode null → /masuk?galat=google tanpa menukar kode", async () => {
    const deps = buatDeps({});
    expect(await prosesCallbackGoogle(null, deps)).toBe("/masuk?galat=google");
    expect(deps.tukarKode).not.toHaveBeenCalled();
  });

  it("penukaran kode gagal → /masuk?galat=google", async () => {
    const deps = buatDeps({ userId: null });
    expect(await prosesCallbackGoogle("kode", deps)).toBe("/masuk?galat=google");
    expect(deps.tukarKode).toHaveBeenCalledWith("kode");
    expect(deps.bacaProfil).not.toHaveBeenCalled();
  });

  it("warga aktif → /warga", async () => {
    const deps = buatDeps({ profil: { role: "warga", aktif: true } });
    expect(await prosesCallbackGoogle("kode", deps)).toBe("/warga");
    expect(deps.bacaProfil).toHaveBeenCalledWith("user-1");
    expect(deps.keluar).not.toHaveBeenCalled();
  });

  it("tanpa profil → /daftar?mode=google (sesi tetap)", async () => {
    const deps = buatDeps({});
    expect(await prosesCallbackGoogle("kode", deps)).toBe("/daftar?mode=google");
    expect(deps.keluar).not.toHaveBeenCalled();
  });

  it("profil admin → keluar sekali, /masuk?galat=google-dinas", async () => {
    const deps = buatDeps({ profil: { role: "admin", aktif: true } });
    expect(await prosesCallbackGoogle("kode", deps)).toBe("/masuk?galat=google-dinas");
    expect(deps.keluar).toHaveBeenCalledTimes(1);
  });

  it("bacaProfil melempar (mis. DB mati) → keluar, /masuk?galat=google", async () => {
    const deps = buatDeps({});
    deps.bacaProfil.mockRejectedValueOnce(new Error("DB mati"));
    expect(await prosesCallbackGoogle("kode", deps)).toBe("/masuk?galat=google");
    expect(deps.keluar).toHaveBeenCalledTimes(1);
  });

  it("tukarKode melempar → /masuk?galat=google tanpa keluar", async () => {
    const deps = buatDeps({});
    deps.tukarKode.mockRejectedValueOnce(new Error("jaringan"));
    expect(await prosesCallbackGoogle("kode", deps)).toBe("/masuk?galat=google");
    expect(deps.keluar).not.toHaveBeenCalled();
  });

  it("warga nonaktif → keluar, /masuk?galat=nonaktif", async () => {
    const deps = buatDeps({ profil: { role: "warga", aktif: false } });
    expect(await prosesCallbackGoogle("kode", deps)).toBe("/masuk?galat=nonaktif");
    expect(deps.keluar).toHaveBeenCalledTimes(1);
  });
});
