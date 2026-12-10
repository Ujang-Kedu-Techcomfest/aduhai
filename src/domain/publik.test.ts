import { describe, expect, it } from "vitest";
import {
  bentukKodePublik,
  kodeAduanValid,
  escapeLike,
  normalisasiCari,
  normalisasiFilterPublik,
  normalisasiHalaman,
  normalisasiUrut,
} from "./publik";

const UUID = "3F2504E0-4F89-41D3-9A0C-0305E82C3301";

describe("bentukKodePublik", () => {
  it("menerima kode aduan dan laporan, huruf besar, dipangkas", () => {
    expect(bentukKodePublik(" adh-000042 ")).toBe("ADH-000042");
    expect(bentukKodePublik("ADU-2026-0391")).toBe("ADU-2026-0391");
  });
  it("menolak format lain", () => {
    for (const k of ["", "ADH-1", "ADH-0000420000000", "ADH-00004x", "ADU-26-0391", "ADH-000042; drop", "../ADH-000042", "adh_000042"]) {
      expect(bentukKodePublik(k)).toBeNull();
    }
    expect(bentukKodePublik(undefined)).toBeNull();
  });
});

describe("kodeAduanValid (route foto)", () => {
  it("ketat: tanpa pemangkasan, huruf kecil, atau kode laporan", () => {
    expect(kodeAduanValid("ADH-000042")).toBe(true);
    for (const k of ["adh-000042", " ADH-000042", "ADH-000042\n", "ADU-2026-0391", "ADH-00004", 42, null]) expect(kodeAduanValid(k)).toBe(false);
  });
});

describe("normalisasiFilterPublik", () => {
  it("kosong dan nilai absen menjadi objek kosong", () => {
    expect(normalisasiFilterPublik({})).toEqual({});
    expect(normalisasiFilterPublik({ status: "", kategoriId: undefined, kecamatanId: null })).toEqual({});
  });
  it("uuid dijadikan huruf kecil, status valid dipertahankan", () => {
    expect(normalisasiFilterPublik({ status: "dikerjakan", kategoriId: UUID })).toEqual({
      status: "dikerjakan",
      kategoriId: UUID.toLowerCase(),
    });
  });
  it("status tidak dikenal, ditolak, atau uuid rusak = null (hasil kosong)", () => {
    expect(normalisasiFilterPublik({ status: "ditolak" })).toBeNull();
    expect(normalisasiFilterPublik({ status: "x" })).toBeNull();
    expect(normalisasiFilterPublik({ kategoriId: "bukan-uuid" })).toBeNull();
    expect(normalisasiFilterPublik({ kecamatanId: `${UUID}'--` })).toBeNull();
  });
});

describe("normalisasiUrut", () => {
  it("menerima urutan yang dikenal dan selain itu terbaru", () => {
    expect(normalisasiUrut("prioritas")).toBe("prioritas");
    expect(normalisasiUrut("pelapor")).toBe("pelapor");
    expect(normalisasiUrut("terbaru")).toBe("terbaru");
    expect(normalisasiUrut("a.id; drop table aduan")).toBe("terbaru");
    expect(normalisasiUrut(undefined)).toBe("terbaru");
  });
});

describe("normalisasiHalaman", () => {
  it("memotong ke batas", () => {
    expect(normalisasiHalaman(0, 10)).toEqual({ halaman: 1, ukuran: 10 });
    expect(normalisasiHalaman(5_000_000, 25)).toEqual({ halaman: 1000, ukuran: 25 });
    expect(normalisasiHalaman(2.9, 50)).toEqual({ halaman: 2, ukuran: 50 });
    expect(normalisasiHalaman(Number.NaN, 100)).toEqual({ halaman: 1, ukuran: 100 });
  });
  it("ukuran di luar 10/25/50/100 jatuh ke 10", () => {
    expect(normalisasiHalaman(1, 7)).toEqual({ halaman: 1, ukuran: 10 });
    expect(normalisasiHalaman(1, 100000)).toEqual({ halaman: 1, ukuran: 10 });
  });
});

describe("escapeLike dan normalisasiCari", () => {
  it("meng-escape wildcard", () => {
    expect(escapeLike("100%_a\\b")).toBe("100\\%\\_a\\\\b");
  });
  it("cari kosong", () => {
    expect(normalisasiCari(undefined)).toEqual({ kosong: true });
    expect(normalisasiCari("   ")).toEqual({ kosong: true });
  });
  it("kode dikenali dan alamat dibuat pola ter-escape", () => {
    expect(normalisasiCari("adh-000042")).toMatchObject({ kosong: false, kode: "ADH-000042" });
    expect(normalisasiCari("Jl. 100%")).toEqual({ kosong: false, kode: null, polaAlamat: "%Jl. 100\\%%" });
  });
  it("karakter kontrol (termasuk NUL) dibuang", () => {
    const p = normalisasiCari("Jl.\u0000 Mawar\u0007\n\t7\u007f");
    expect(p).toEqual({ kosong: false, kode: null, polaAlamat: "%Jl. Mawar 7%" });
    expect(normalisasiCari("\u0000\u0001")).toEqual({ kosong: true });
    expect(normalisasiCari("ADH-\u0000000042")).toMatchObject({ kode: "ADH-000042" });
  });
  it("terlalu pendek (bukan kode) tidak mencari alamat; panjang dipotong 100", () => {
    expect(normalisasiCari("ab")).toEqual({ kosong: false, kode: null, polaAlamat: null });
    const p = normalisasiCari("x".repeat(500));
    expect(p.kosong === false && p.polaAlamat?.length).toBe(102);
  });
});
