import { describe, expect, it } from "vitest";
import { bulanTerakhir, hitungKinerja, lewatBatasWaktu, ringkasKinerja, trenRespons, type FaktaKinerja } from "./kinerja-opd";

const dasar: FaktaKinerja = {
  id: "a",
  kode: "ADU-1",
  opdId: "dpu",
  kategoriNama: "Jalan",
  alamat: null,
  status: "dikerjakan",
  disposisiPada: "2026-11-01T01:00:00Z",
  mulaiDikerjakanPada: "2026-11-03T01:00:00Z",
  selesaiPada: null,
  targetSelesai: null,
  buktiPertama: null,
  rataBintang: null,
  jumlahBintang: 0,
  laporanUlangPada: null,
};

describe("lewatBatasWaktu", () => {
  it("aktif & target terlewati = lewat", () => {
    expect(lewatBatasWaktu({ ...dasar, targetSelesai: "2026-11-10" }, "2026-11-11")).toBe(true);
    expect(lewatBatasWaktu({ ...dasar, targetSelesai: "2026-11-10" }, "2026-11-10")).toBe(false);
  });
  it("selesai dinilai dari tanggal selesai (WIB)", () => {
    const f = { ...dasar, status: "selesai" as const, targetSelesai: "2026-11-10" };
    expect(lewatBatasWaktu({ ...f, selesaiPada: "2026-11-10T17:30:00Z" }, "2026-12-01")).toBe(true);
    expect(lewatBatasWaktu({ ...f, selesaiPada: "2026-11-10T10:00:00Z" }, "2026-12-01")).toBe(false);
  });
  it("ditolak tanpa tanggal selesai tidak dihitung", () => {
    expect(lewatBatasWaktu({ ...dasar, status: "ditolak", targetSelesai: "2026-11-01" }, "2026-12-01")).toBe(false);
  });
});

describe("hitungKinerja", () => {
  it("menghitung respons, % lolos, laporan ulang, dan kepuasan tertimbang", () => {
    const hasil = hitungKinerja(
      [
        { ...dasar, buktiPertama: "lolos", rataBintang: 5, jumlahBintang: 1 },
        { ...dasar, id: "b", mulaiDikerjakanPada: "2026-11-02T01:00:00Z", buktiPertama: "gagal", rataBintang: 2, jumlahBintang: 3, laporanUlangPada: "2026-11-20T00:00:00Z" },
        { ...dasar, id: "c", mulaiDikerjakanPada: null },
      ],
      "2026-12-01",
    ).get("dpu")!;
    expect(hasil.ditangani).toBe(3);
    expect(hasil.rataRespons).toBeCloseTo(1.5);
    expect(hasil.persenLolos).toBe(50);
    expect(hasil.laporanUlang).toBe(1);
    expect(hasil.kepuasan).toBeCloseTo(2.75);
  });

  it("null saat belum ada data", () => {
    const h = hitungKinerja([{ ...dasar, mulaiDikerjakanPada: null }], "2026-12-01").get("dpu")!;
    expect(h.rataRespons).toBeNull();
    expect(h.persenLolos).toBeNull();
    expect(h.kepuasan).toBeNull();
    expect(ringkasKinerja([], "2026-12-01").rataRespons).toBeNull();
  });
});

describe("tren", () => {
  it("bulanTerakhir melintasi tahun", () => {
    expect(bulanTerakhir("2026-02-15", 3)).toEqual(["2025-12", "2026-01", "2026-02"]);
  });
  it("rata-rata per bulan per OPD", () => {
    const t = trenRespons([dasar, { ...dasar, id: "b", mulaiDikerjakanPada: "2026-11-05T01:00:00Z" }], ["2026-10", "2026-11"]);
    expect(t.get("dpu")).toEqual([null, 3]);
  });
});
