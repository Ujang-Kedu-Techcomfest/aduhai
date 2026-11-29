import { describe, expect, it } from "vitest";
import { selisihHari, tambahHari } from "./tanggal";

describe("tanggal", () => {
  it("tambahHari melewati batas bulan dan tahun", () => {
    expect(tambahHari("2026-12-31", 1)).toBe("2027-01-01");
    expect(tambahHari("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("selisihHari positif, nol, dan negatif", () => {
    expect(selisihHari("2026-12-05", "2026-11-29")).toBe(6);
    expect(selisihHari("2026-11-29", "2026-11-29")).toBe(0);
    expect(selisihHari("2026-11-27", "2026-11-29")).toBe(-2);
  });
});
