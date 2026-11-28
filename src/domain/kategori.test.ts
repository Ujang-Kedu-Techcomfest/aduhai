import { describe, expect, it } from "vitest";
import { KODE_KATEGORI } from "./kategori";

describe("kategori", () => {
  it("memuat 8 kode unik", () => {
    expect(KODE_KATEGORI).toHaveLength(8);
    expect(new Set(KODE_KATEGORI).size).toBe(8);
  });
  it("memuat kode yang dipakai spec", () => {
    expect(KODE_KATEGORI).toContain("jalan_jembatan");
    expect(KODE_KATEGORI).toContain("taman_bermain");
  });
});
