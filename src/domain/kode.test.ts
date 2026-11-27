import { describe, expect, it } from "vitest";
import { formatKodeAduan, formatKodeLaporan } from "./kode";

describe("kode", () => {
  it("formatKodeAduan mengisi nol sampai 6 digit", () => {
    expect(formatKodeAduan(123)).toBe("ADH-000123");
  });
  it("formatKodeAduan tidak memotong angka lebih panjang", () => {
    expect(formatKodeAduan(1234567)).toBe("ADH-1234567");
  });
  it("formatKodeLaporan mengisi nol sampai 4 digit", () => {
    expect(formatKodeLaporan(2026, 391)).toBe("ADU-2026-0391");
  });
});
