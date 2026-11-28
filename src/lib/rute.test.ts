import { describe, expect, it } from "vitest";
import { perluLogin } from "./rute";

describe("perluLogin", () => {
  it.each(["/warga", "/warga/aduan", "/admin", "/admin/x", "/opd", "/opd/a/b", "/petugas", "/petugas/1"])(
    "%s perlu login",
    (p) => expect(perluLogin(p)).toBe(true),
  );
  it.each(["/", "/masuk", "/daftar", "/administrasi", "/wargaku", "/opdx", "/publik"])(
    "%s tidak perlu login",
    (p) => expect(perluLogin(p)).toBe(false),
  );
});
