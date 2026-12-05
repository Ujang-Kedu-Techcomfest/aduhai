import { describe, expect, it } from "vitest";
import { hariBatasDisposisi } from "./batas-waktu";
import { statusTanpaSisa } from "./status";

describe("hariBatasDisposisi", () => {
  it("kritis (skor >= ambang): setengah dibulatkan ke atas, minimal 1", () => {
    expect(hariBatasDisposisi(7, 80, 80)).toBe(4);
    expect(hariBatasDisposisi(8, 95, 80)).toBe(4);
    expect(hariBatasDisposisi(1, 100, 80)).toBe(1);
    expect(hariBatasDisposisi(2, 80, 80)).toBe(1);
    expect(hariBatasDisposisi(0, 90, 80)).toBe(1);
  });
  it("tidak kritis: batas kategori penuh", () => {
    expect(hariBatasDisposisi(7, 79, 80)).toBe(7);
    expect(hariBatasDisposisi(1, 0, 80)).toBe(1);
  });
  it("mengikuti ambang kritis dari pengaturan", () => {
    expect(hariBatasDisposisi(6, 70, 70)).toBe(3);
    expect(hariBatasDisposisi(6, 70, 71)).toBe(6);
  });
});

describe("statusTanpaSisa", () => {
  it("saklar nyala: status dibekukan ikut dikecualikan", () => {
    expect([...statusTanpaSisa(true)].sort()).toEqual(
      ["ditolak", "menunggu_cek_bukti", "perlu_tinjau_bukti", "selesai", "selesai_terverifikasi"],
    );
  });
  it("saklar mati: hanya status akhir yang dikecualikan", () => {
    expect([...statusTanpaSisa(false)].sort()).toEqual(["ditolak", "selesai", "selesai_terverifikasi"]);
  });
});
