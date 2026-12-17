import { describe, expect, it } from "vitest";
import {
  bacaGalatMasuk,
  bangunRedirectGoogle,
  hostIzinDariEnv,
  originSah,
  PESAN_GALAT_MASUK,
  punyaIdentitasGoogle,
  tujuanSetelahOAuth,
} from "./oauth";

const SITE = "https://aduhai-tawny.vercel.app";

describe("oauth", () => {
  it("tujuanSetelahOAuth", () => {
    expect(tujuanSetelahOAuth(undefined)).toEqual({ jenis: "lengkapi" });
    expect(tujuanSetelahOAuth({ role: "warga", aktif: true })).toEqual({ jenis: "beranda" });
    expect(tujuanSetelahOAuth({ role: "warga", aktif: false })).toEqual({ jenis: "keluar", galat: "nonaktif" });
    for (const role of ["admin", "operator", "petugas"] as const) {
      expect(tujuanSetelahOAuth({ role, aktif: true })).toEqual({ jenis: "keluar", galat: "google-dinas" });
    }
  });

  it("pesan galat persis", () => {
    expect(PESAN_GALAT_MASUK.google).toBe("Masuk dengan Google gagal atau dibatalkan. Coba lagi.");
    expect(PESAN_GALAT_MASUK["google-dinas"]).toBe("Akun dinas masuk dengan email dan kata sandi, bukan Google.");
    expect(PESAN_GALAT_MASUK.nonaktif).toBe("Akun tidak aktif. Hubungi admin.");
  });

  it("bacaGalatMasuk", () => {
    expect(bacaGalatMasuk("google-dinas")).toBe("google-dinas");
    expect(bacaGalatMasuk("xyz")).toBeNull();
    expect(bacaGalatMasuk(undefined)).toBeNull();
    expect(bacaGalatMasuk(["google", "x"])).toBeNull();
    expect(bacaGalatMasuk(["google"])).toBe("google");
  });

  describe.each([
    ["originSah", originSah, ""],
    ["bangunRedirectGoogle", bangunRedirectGoogle, "/auth/callback"],
  ])("%s", (_n, fn, akhiran) => {
    it("localhost http", () => {
      expect(fn({ host: "localhost:3000", forwardedHost: null, forwardedProto: null })).toBe(`http://localhost:3000${akhiran}`);
      expect(fn({ host: "127.0.0.1:3000", forwardedHost: null, forwardedProto: null })).toBe(`http://127.0.0.1:3000${akhiran}`);
    });
    it("forwarded https", () => {
      expect(fn({ host: "x", forwardedHost: "aduhai-tawny.vercel.app", forwardedProto: "https" })).toBe(`${SITE}${akhiran}`);
    });
    it("non-localhost tanpa proto memakai https", () => {
      expect(fn({ host: "contoh.id", forwardedHost: null, forwardedProto: null })).toBe(`https://contoh.id${akhiran}`);
    });
    it("host tidak sah jatuh ke siteUrl", () => {
      for (const forwardedHost of ["evil.com/x", "a b", ""]) {
        expect(fn({ host: null, forwardedHost, forwardedProto: null, siteUrl: SITE })).toBe(`${SITE}${akhiran}`);
      }
    });
    it("produksi: host palsu di luar daftar izin jatuh ke siteUrl", () => {
      const hostIzin = ["aduhai-tawny.vercel.app"];
      expect(fn({ host: "aduhai-tawny.vercel.app", forwardedHost: "evil.example", forwardedProto: "https", siteUrl: SITE, hostIzin })).toBe(`${SITE}${akhiran}`);
      expect(fn({ host: "evil.example", forwardedHost: null, forwardedProto: null, siteUrl: SITE, hostIzin })).toBe(`${SITE}${akhiran}`);
      expect(fn({ host: "x", forwardedHost: "aduhai-tawny.vercel.app", forwardedProto: "https", hostIzin })).toBe(`${SITE}${akhiran}`);
    });
    it("host tidak sah tanpa siteUrl melempar galat", () => {
      expect(() => fn({ host: null, forwardedHost: "evil.com/x", forwardedProto: null })).toThrow("Host tidak sah");
    });
  });
});

describe("hostIzinDariEnv", () => {
  it("di luar Vercel tidak membatasi", () => {
    expect(hostIzinDariEnv({ NEXT_PUBLIC_SITE_URL: SITE })).toBeUndefined();
  });
  it("di Vercel: host situs + URL deployment", () => {
    expect(
      hostIzinDariEnv({ VERCEL_ENV: "production", VERCEL_URL: "aduhai-abc.vercel.app", VERCEL_PROJECT_PRODUCTION_URL: "aduhai-tawny.vercel.app", NEXT_PUBLIC_SITE_URL: SITE }),
    ).toEqual(["aduhai-abc.vercel.app", "aduhai-tawny.vercel.app", "aduhai-tawny.vercel.app"]);
  });
});

describe("punyaIdentitasGoogle", () => {
  it("hanya true bila ada identitas provider google", () => {
    expect(punyaIdentitasGoogle({ identities: [{ provider: "google" }] })).toBe(true);
    expect(punyaIdentitasGoogle({ identities: [{ provider: "email" }, { provider: "google" }] })).toBe(true);
    expect(punyaIdentitasGoogle({ identities: [{ provider: "email" }] })).toBe(false);
    expect(punyaIdentitasGoogle({ identities: [] })).toBe(false);
    expect(punyaIdentitasGoogle({})).toBe(false);
  });
});
