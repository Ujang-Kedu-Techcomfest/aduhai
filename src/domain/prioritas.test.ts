import { describe, expect, it } from "vitest";
import { AMBANG_BAWAAN, hitungSkorPrioritas, tingkatPrioritas } from "./prioritas";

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
    expect(tingkatPrioritas(100, AMBANG_BAWAAN)).toBe("kritis");
    expect(tingkatPrioritas(80, AMBANG_BAWAAN)).toBe("kritis");
    expect(tingkatPrioritas(79, AMBANG_BAWAAN)).toBe("tinggi");
    expect(tingkatPrioritas(60, AMBANG_BAWAAN)).toBe("tinggi");
    expect(tingkatPrioritas(59, AMBANG_BAWAAN)).toBe("sedang");
    expect(tingkatPrioritas(40, AMBANG_BAWAAN)).toBe("sedang");
    expect(tingkatPrioritas(39, AMBANG_BAWAAN)).toBe("rendah");
    expect(tingkatPrioritas(0, AMBANG_BAWAAN)).toBe("rendah");
  });
});

describe("tingkatPrioritas dengan ambang eksplisit", () => {
  it("memakai ambang yang diberikan", () => {
    const a = { kritis: 90, tinggi: 70, sedang: 50 };
    expect(tingkatPrioritas(85, a)).toBe("tinggi");
    expect(tingkatPrioritas(90, a)).toBe("kritis");
    expect(tingkatPrioritas(49, a)).toBe("rendah");
  });
});

describe("hitungSkorPrioritas: faktorLokasi pecahan", () => {
  const b = { keparahan: 1 as const, jumlahPelapor: 1, umurHari: 0 };
  it("faktorLokasi 15/30 dengan bobot lokasi 20 memberi skor 10", () => {
    expect(hitungSkorPrioritas({ ...b, faktorLokasi: 15 / 30 })).toBe(10);
  });
  it("faktorLokasi mengalahkan dekatLokasiPenting dan dibatasi 0..1", () => {
    expect(hitungSkorPrioritas({ ...b, dekatLokasiPenting: true, faktorLokasi: 0 })).toBe(0);
    expect(hitungSkorPrioritas({ ...b, faktorLokasi: 5 })).toBe(20);
    expect(hitungSkorPrioritas({ ...b, faktorLokasi: -1 })).toBe(0);
  });
  it("dekatLokasiPenting boolean tetap dipakai bila faktorLokasi kosong", () => {
    expect(hitungSkorPrioritas({ ...b, dekatLokasiPenting: true })).toBe(20);
  });
});
