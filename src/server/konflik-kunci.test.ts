import { describe, expect, it } from "vitest";
import { adalahKonflikKunci, adalahPelanggaranUnik } from "@/server/konflik-kunci";

describe("adalahKonflikKunci", () => {
  it("mengenali deadlock dan kegagalan serialisasi, juga lewat cause", () => {
    expect(adalahKonflikKunci({ code: "40P01" })).toBe(true);
    expect(adalahKonflikKunci({ code: "40001" })).toBe(true);
    expect(adalahKonflikKunci(Object.assign(new Error("gagal"), { cause: { code: "40P01" } }))).toBe(true);
  });
  it("mengabaikan error lain", () => {
    expect(adalahKonflikKunci({ code: "23505" })).toBe(false);
    expect(adalahKonflikKunci(new Error("x"))).toBe(false);
    expect(adalahKonflikKunci(null)).toBe(false);
  });
});

describe("adalahPelanggaranUnik", () => {
  it("hanya 23505 pada constraint yang dimaksud, juga lewat cause", () => {
    const e = { code: "23505", constraint_name: "tanggapan_aduan_warga_unik" };
    expect(adalahPelanggaranUnik(e, "tanggapan_aduan_warga_unik")).toBe(true);
    expect(adalahPelanggaranUnik(new Error("x", { cause: e }), "tanggapan_aduan_warga_unik")).toBe(true);
    expect(adalahPelanggaranUnik(e, "laporan_kode_unique")).toBe(false);
    expect(adalahPelanggaranUnik({ ...e, code: "23503" }, "tanggapan_aduan_warga_unik")).toBe(false);
    expect(adalahPelanggaranUnik(null, "x")).toBe(false);
  });
});
