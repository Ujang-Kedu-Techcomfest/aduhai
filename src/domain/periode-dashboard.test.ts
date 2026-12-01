import { describe, expect, it } from "vitest";
import { hitungJendela, pesanPeriodeTidakSah, perubahanPersen, periodeBulanKinerja, rencanaTren } from "./periode-dashboard";

describe("periode dashboard", () => {
  it("preset N hari = hari ini dan N-1 sebelumnya; pembanding sama panjang", () => {
    expect(hitungJendela({ hari: 7 }, "2031-03-15")).toEqual({
      dari: "2031-03-09", sampai: "2031-03-15", panjang: 7, sebelumnya: { dari: "2031-03-02", sampai: "2031-03-08" },
    });
    expect(hitungJendela({ hari: null }, "2031-03-15")).toMatchObject({ dari: null, sebelumnya: null, panjang: null });
  });
  it("validasi rentang", () => {
    expect(pesanPeriodeTidakSah({ dari: "2031-03-10", sampai: "2031-03-09" })).toMatch(/sebelum/);
    expect(pesanPeriodeTidakSah({ dari: "2031-02-30", sampai: "2031-03-09" })).toMatch(/tidak valid/);
    expect(pesanPeriodeTidakSah({ dari: "2030-03-14", sampai: "2031-03-15" })).toMatch(/366/);
    expect(pesanPeriodeTidakSah({ dari: "2030-03-15", sampai: "2031-03-15" })).toBeNull();
    expect(pesanPeriodeTidakSah({ hari: 5 })).not.toBeNull();
    expect(pesanPeriodeTidakSah({ hari: null })).toBeNull();
  });
  it("tren: satuan menurut panjang dan maksimal 12 titik", () => {
    const j = (hari: number) => rencanaTren(hitungJendela({ hari }, "2031-03-15"));
    expect([j(1).satuan, j(12).bucket.length, j(30).satuan, j(84).satuan, j(84).bucket.length, j(90).satuan]).toEqual(["hari", 12, "minggu", "minggu", 12, "bulan"]);
    expect(rencanaTren(hitungJendela({ dari: "2030-03-15", sampai: "2031-03-15" }, "2031-03-15")).bucket).toHaveLength(12);
  });
  it("tren bulan: 13 bulan membuang bulan paling awal tanpa menimpa awal bucket pertama", () => {
    const b = rencanaTren(hitungJendela({ dari: "2030-03-15", sampai: "2031-03-15" }, "2031-03-15")).bucket;
    expect([b[0].kunci, b[0].awal, b[11].kunci, b[11].akhir]).toEqual(["2030-04", "2030-04-01", "2031-03", "2031-03-15"]);
    const c = rencanaTren(hitungJendela({ dari: "2030-04-15", sampai: "2031-03-15" }, "2031-03-15")).bucket;
    expect([c[0].kunci, c[0].awal]).toEqual(["2030-04", "2030-04-15"]);
  });
  it("perubahan persen null bila pembanding 0/null", () => {
    expect([perubahanPersen(5, 0), perubahanPersen(5, null), perubahanPersen(6, 4)]).toEqual([null, null, 50]);
  });
  it("periode bulan kinerja", () => {
    expect([1, 7, 30, 31, 90, 93, 150, 366, null].map((n) => periodeBulanKinerja(n))).toEqual([1, 1, 1, 1, 3, 3, 6, 12, 12]);
  });
});
