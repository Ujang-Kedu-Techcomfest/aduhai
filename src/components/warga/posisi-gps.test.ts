import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ambilPosisiTerbaik, type GeolokasiMinimal } from "./posisi-gps";

type Sukses = (p: GeolocationPosition) => void;
type Gagal = (e: GeolocationPositionError) => void;

function posisi(lat: number, lng: number, akurasi: number): GeolocationPosition {
  return { coords: { latitude: lat, longitude: lng, accuracy: akurasi } } as GeolocationPosition;
}

/** Geolokasi palsu: simpan callback watchPosition agar test bisa mengirim titik kapan saja. */
function geoPalsu() {
  let sukses: Sukses = () => {};
  let gagal: Gagal = () => {};
  const clearWatch = vi.fn();
  const geo: GeolokasiMinimal = {
    watchPosition: vi.fn((s: Sukses, g?: Gagal | null) => {
      sukses = s;
      gagal = g ?? (() => {});
      return 7;
    }),
    clearWatch,
  };
  return {
    geo,
    clearWatch,
    kirim: (lat: number, lng: number, akurasi: number) => sukses(posisi(lat, lng, akurasi)),
    tolak: (code: number) => gagal({ code } as GeolocationPositionError),
  };
}

describe("ambilPosisiTerbaik", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("titik pertama sudah akurat -> langsung selesai dan watch dihentikan", async () => {
    const g = geoPalsu();
    const p = ambilPosisiTerbaik(g.geo, { targetAkurasiM: 100, batasMs: 15_000 });
    g.kirim(-7.05, 110.41, 20);
    await expect(p).resolves.toEqual({ lat: -7.05, lng: 110.41, akurasiM: 20 });
    expect(g.clearWatch).toHaveBeenCalledWith(7);
  });

  it("titik kasar dulu lalu akurat -> pakai yang akurat", async () => {
    const g = geoPalsu();
    const p = ambilPosisiTerbaik(g.geo, { targetAkurasiM: 100, batasMs: 15_000 });
    g.kirim(-7.13, 110.4, 3000);
    g.kirim(-6.96, 110.47, 30);
    await expect(p).resolves.toEqual({ lat: -6.96, lng: 110.47, akurasiM: 30 });
  });

  it("tidak pernah akurat -> saat batas waktu pakai titik terbaik sejauh ini", async () => {
    const g = geoPalsu();
    const p = ambilPosisiTerbaik(g.geo, { targetAkurasiM: 100, batasMs: 15_000 });
    g.kirim(-7.13, 110.4, 5000);
    g.kirim(-6.97, 110.46, 800);
    g.kirim(-7.2, 110.3, 9000);
    vi.advanceTimersByTime(15_000);
    await expect(p).resolves.toEqual({ lat: -6.97, lng: 110.46, akurasiM: 800 });
    expect(g.clearWatch).toHaveBeenCalledWith(7);
  });

  it("izin ditolak -> gagal dengan alasan izin_ditolak", async () => {
    const g = geoPalsu();
    const p = ambilPosisiTerbaik(g.geo, { targetAkurasiM: 100, batasMs: 15_000 });
    g.tolak(1);
    await expect(p).rejects.toMatchObject({ alasan: "izin_ditolak" });
    expect(g.clearWatch).toHaveBeenCalledWith(7);
  });

  it("galat sementara setelah ada titik -> tetap menunggu, lalu pakai titik terbaik", async () => {
    const g = geoPalsu();
    const p = ambilPosisiTerbaik(g.geo, { targetAkurasiM: 100, batasMs: 15_000 });
    g.kirim(-6.97, 110.46, 400);
    g.tolak(2);
    vi.advanceTimersByTime(15_000);
    await expect(p).resolves.toEqual({ lat: -6.97, lng: 110.46, akurasiM: 400 });
  });

  it("tidak ada titik sama sekali sampai batas waktu -> gagal tidak_terbaca", async () => {
    const g = geoPalsu();
    const p = ambilPosisiTerbaik(g.geo, { targetAkurasiM: 100, batasMs: 15_000 });
    vi.advanceTimersByTime(15_000);
    await expect(p).rejects.toMatchObject({ alasan: "tidak_terbaca" });
  });

  it("geolokasi tidak tersedia -> gagal tidak_didukung", async () => {
    await expect(ambilPosisiTerbaik(undefined)).rejects.toMatchObject({ alasan: "tidak_didukung" });
  });
});
