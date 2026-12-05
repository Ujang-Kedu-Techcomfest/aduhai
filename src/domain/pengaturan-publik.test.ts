import { describe, expect, it } from "vitest";
import { memengaruhiTampilanPublik } from "./pengaturan-publik";

describe("memengaruhiTampilanPublik", () => {
  it("ambang, bobot, jam berhenti memengaruhi publik", () => {
    for (const k of ["ambangKritis", "ambangTinggi", "ambangSedang", "bobotKeparahan", "bobotUmur", "jamBerhentiSaatCek"] as const)
      expect(memengaruhiTampilanPublik([k])).toBe(true);
  });
  it("radius, AI, notifikasi tidak", () => {
    expect(memengaruhiTampilanPublik(["radiusBuktiM", "ambangKeyakinanAi", "notifPelaporSelesai"])).toBe(false);
    expect(memengaruhiTampilanPublik([])).toBe(false);
  });
});
