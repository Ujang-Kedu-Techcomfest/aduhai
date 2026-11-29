import { describe, expect, it } from "vitest";
import { periksaSistemBukti } from "./periksa";

const dasar = {
  mobile: true,
  akurasiM: 8,
  jarakM: 6.2,
  akurasiMaksM: 50,
  radiusM: 30,
  // 07:05 UTC = 14.05 WIB
  sekarang: new Date("2026-11-29T07:05:00Z"),
};

describe("periksaSistemBukti", () => {
  it("semua lolos, urutan cek tetap", () => {
    const h = periksaSistemBukti(dasar);
    expect(h.lolos).toBe(true);
    expect(h.cek).toEqual([
      { kode: "perangkat", lolos: true, pesan: "Perangkat HP" },
      { kode: "akurasi", lolos: true, pesan: "Akurasi GPS 8 m" },
      { kode: "lokasi", lolos: true, pesan: "6 m dari titik aduan (maks. 30 m)" },
      { kode: "waktu", lolos: true, pesan: "14.05 WIB, dicatat server" },
    ]);
  });

  it("perangkat bukan mobile gagal", () => {
    const h = periksaSistemBukti({ ...dasar, mobile: false });
    expect(h.lolos).toBe(false);
    expect(h.cek[0]).toEqual({ kode: "perangkat", lolos: false, pesan: "Kirim bukti hanya bisa lewat HP." });
    expect(h.cek.slice(1).every((c) => c.lolos)).toBe(true);
  });

  it("akurasi dibandingkan setelah dibulatkan: 50,4 lolos, 50,6 gagal", () => {
    expect(periksaSistemBukti({ ...dasar, akurasiM: 50 }).cek[1].lolos).toBe(true);
    expect(periksaSistemBukti({ ...dasar, akurasiM: 50.4 }).cek[1]).toEqual({
      kode: "akurasi",
      lolos: true,
      pesan: "Akurasi GPS 50 m",
    });
    expect(periksaSistemBukti({ ...dasar, akurasiM: 50.6 }).cek[1]).toEqual({
      kode: "akurasi",
      lolos: false,
      pesan: "Akurasi GPS terlalu rendah (51 m, maksimal 50 m). Tunggu sinyal GPS lebih baik lalu foto ulang.",
    });
    const h = periksaSistemBukti({ ...dasar, akurasiM: 72.4 });
    expect(h.lolos).toBe(false);
    expect(h.cek[1]).toEqual({
      kode: "akurasi",
      lolos: false,
      pesan: "Akurasi GPS terlalu rendah (72 m, maksimal 50 m). Tunggu sinyal GPS lebih baik lalu foto ulang.",
    });
  });

  it("jarak dibandingkan setelah dibulatkan: 30,4 lolos, 30,6 gagal", () => {
    expect(periksaSistemBukti({ ...dasar, jarakM: 30 }).cek[2].lolos).toBe(true);
    expect(periksaSistemBukti({ ...dasar, jarakM: 30.4 }).cek[2]).toEqual({
      kode: "lokasi",
      lolos: true,
      pesan: "30 m dari titik aduan (maks. 30 m)",
    });
    expect(periksaSistemBukti({ ...dasar, jarakM: 30.6 }).cek[2]).toEqual({
      kode: "lokasi",
      lolos: false,
      pesan: "Lokasi foto 31 m dari titik aduan (maksimal 30 m). Pastikan Anda berada di lokasi kerusakan, lalu foto ulang.",
    });
    const h = periksaSistemBukti({ ...dasar, jarakM: 140.4 });
    expect(h.cek[2]).toEqual({
      kode: "lokasi",
      lolos: false,
      pesan: "Lokasi foto 140 m dari titik aduan (maksimal 30 m). Pastikan Anda berada di lokasi kerusakan, lalu foto ulang.",
    });
  });

  it("semua cek dievaluasi (tidak short-circuit) dan waktu selalu lolos", () => {
    const h = periksaSistemBukti({ ...dasar, mobile: false, akurasiM: 90, jarakM: 500 });
    expect(h.lolos).toBe(false);
    expect(h.cek.map((c) => c.lolos)).toEqual([false, false, false, true]);
  });

  it("waktu memakai zona Asia/Jakarta", () => {
    const h = periksaSistemBukti({ ...dasar, sekarang: new Date("2026-11-29T18:03:00Z") });
    expect(h.cek[3].pesan).toBe("01.03 WIB, dicatat server");
  });
});
