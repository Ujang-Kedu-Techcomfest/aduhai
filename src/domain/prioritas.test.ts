import { describe, expect, it } from "vitest";
import { hitungSkorPrioritas, tingkatPrioritas } from "./prioritas";

const dasar = { keparahan: 3 as const, dekatLokasiPenting: false, jumlahPelapor: 1, umurHari: 0 };

describe("hitungSkorPrioritas", () => {
  it("menghitung skor dengan bobot bawaan", () => {
    expect(hitungSkorPrioritas({ keparahan: 1, dekatLokasiPenting: false, jumlahPelapor: 1, umurHari: 0 })).toBe(0);
    expect(hitungSkorPrioritas({ keparahan: 5, dekatLokasiPenting: true, jumlahPelapor: 5, umurHari: 14 })).toBe(100);
    expect(hitungSkorPrioritas({ keparahan: 5, dekatLokasiPenting: true, jumlahPelapor: 1, umurHari: 0 })).toBe(60);
    expect(hitungSkorPrioritas({ keparahan: 3, dekatLokasiPenting: false, jumlahPelapor: 3, umurHari: 7 })).toBe(40);
  });

  it("membatasi faktor pelapor dan umur maksimum 1", () => {
    expect(hitungSkorPrioritas({ keparahan: 5, dekatLokasiPenting: false, jumlahPelapor: 99, umurHari: 400 })).toBe(80);
  });

  it("menganggap umur negatif sebagai 0", () => {
    expect(hitungSkorPrioritas({ ...dasar, umurHari: -5 })).toBe(hitungSkorPrioritas(dasar));
  });

  it("memakai bobot kustom", () => {
    expect(
      hitungSkorPrioritas(
        { keparahan: 5, dekatLokasiPenting: false, jumlahPelapor: 1, umurHari: 0 },
        { keparahan: 1, lokasiPenting: 0, pelapor: 0, umur: 0 },
      ),
    ).toBe(100);
  });

  it("melempar jika jumlah bobot <= 0", () => {
    expect(() =>
      hitungSkorPrioritas(dasar, { keparahan: 0, lokasiPenting: 0, pelapor: 0, umur: 0 }),
    ).toThrow(/bobot/);
  });
});

describe("tingkatPrioritas", () => {
  it("memetakan batas tingkat", () => {
    expect(tingkatPrioritas(100)).toBe("kritis");
    expect(tingkatPrioritas(80)).toBe("kritis");
    expect(tingkatPrioritas(79)).toBe("tinggi");
    expect(tingkatPrioritas(60)).toBe("tinggi");
    expect(tingkatPrioritas(59)).toBe("sedang");
    expect(tingkatPrioritas(40)).toBe("sedang");
    expect(tingkatPrioritas(39)).toBe("rendah");
    expect(tingkatPrioritas(0)).toBe("rendah");
  });
});
