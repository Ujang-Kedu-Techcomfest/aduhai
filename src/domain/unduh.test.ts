import { describe, expect, it } from "vitest";
import { AMBANG_BAWAAN as A } from "./prioritas";
import { filterAduanDariQuery, FilterUnduhTidakSahError, rentangSkor } from "./unduh";

const q = (s: string) => new URLSearchParams(s);
const OPD = "123e4567-e89b-42d3-a456-426614174000";

describe("filterAduanDariQuery", () => {
  it("kosong atau nilai kosong = tanpa filter", () => {
    expect(filterAduanDariQuery(q(""))).toEqual({});
    expect(filterAduanDariQuery(q("status=&opd=&cari=%20&kategori="))).toEqual({});
  });
  it("menerima semua filter Daftar Aduan", () => {
    expect(
      filterAduanDariQuery(q(`status=dikerjakan&opd=${OPD}&kategori=Jalan%20Rusak&kecamatan=Tembalang&prioritas=tinggi&dari=2031-03-01&sampai=2031-03-31&cari=%20Mawar%20%20Raya%20`)),
    ).toEqual({ status: "dikerjakan", opd: OPD, kategori: "Jalan Rusak", kecamatan: "Tembalang", prioritas: "tinggi", dari: "2031-03-01", sampai: "2031-03-31", cari: "Mawar Raya" });
    expect(filterAduanDariQuery(q("opd=belum")).opd).toBe("belum");
  });
  it.each([
    "status=bukan", "opd=abc", "prioritas=super", "dari=2031-02-30", "dari=31-03-2031", "sampai=x",
    "dari=2031-03-10&sampai=2031-03-09", `kategori=${"a".repeat(101)}`,
  ])("filter tidak sah %s melempar FilterUnduhTidakSahError", (s) => {
    expect(() => filterAduanDariQuery(q(s))).toThrow(FilterUnduhTidakSahError);
  });
  it("hari: preset 1/7/30/90, tidak bersama dari/sampai", () => {
    for (const n of [1, 7, 30, 90]) expect(filterAduanDariQuery(q(`hari=${n}`)).hari).toBe(n);
    for (const bad of ["hari=5", "hari=abc", "hari=7.5", "hari=-7", "hari=7&dari=2031-03-01", "hari=7&sampai=2031-03-01"]) {
      expect(() => filterAduanDariQuery(q(bad))).toThrow(FilterUnduhTidakSahError);
    }
    expect(filterAduanDariQuery(q("hari="))).toEqual({});
  });
  it("cari dipotong 100 karakter dan karakter kontrol dibuang", () => {
    expect(filterAduanDariQuery(q(`cari=${"a".repeat(150)}`)).cari).toHaveLength(100);
    expect(filterAduanDariQuery(q("cari=a%00b%0Ac")).cari).toBe("a b c");
  });
  it("rentang skor sama dengan tingkatPrioritas", () => {
    expect([rentangSkor("kritis", A), rentangSkor("tinggi", A), rentangSkor("sedang", A), rentangSkor("rendah", A)]).toEqual([
      { min: 80, max: null }, { min: 60, max: 79 }, { min: 40, max: 59 }, { min: null, max: 39 },
    ]);
  });
  it("rentang skor mengikuti ambang yang diberikan", () => {
    expect(rentangSkor("tinggi", { kritis: 90, tinggi: 70, sedang: 50 })).toEqual({ min: 70, max: 89 });
  });
});
