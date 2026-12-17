import { describe, expect, it } from "vitest";
import { laporanUlangAktif } from "./timeline-status-penanganan";

describe("laporanUlangAktif", () => {
  const ulang = { id: "x", kode: "ADH-000049" };
  it("aduan selesai yang dilaporkan ulang tampil Laporan Ulang Dibuka", () => {
    expect(laporanUlangAktif({ status: "selesai", laporanUlangBaru: ulang })).toBe(ulang);
    expect(laporanUlangAktif({ status: "selesai_terverifikasi", laporanUlangBaru: ulang })).toBe(ulang);
  });
  it("status lain atau tanpa laporan ulang: status asli", () => {
    expect(laporanUlangAktif({ status: "dikerjakan", laporanUlangBaru: ulang })).toBeNull();
    expect(laporanUlangAktif({ status: "selesai", laporanUlangBaru: null })).toBeNull();
  });
});
