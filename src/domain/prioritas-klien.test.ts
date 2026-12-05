import { describe, expect, it } from "vitest";
import { AMBANG_BAWAAN } from "./prioritas";
import { aturAmbangAktif, ambangPrioritasAktif, tingkatPrioritasKlien } from "./prioritas-klien";

describe("ambang sisi klien", () => {
  it("di server (tanpa window) aturAmbangAktif tidak mengubah state", () => {
    expect(typeof window).toBe("undefined");
    aturAmbangAktif({ kritis: 90, tinggi: 70, sedang: 50 });
    expect(ambangPrioritasAktif()).toEqual(AMBANG_BAWAAN);
    expect(tingkatPrioritasKlien(85)).toBe("kritis");
  });
  it("di browser menerima ambang sah dan menolak yang tidak berurutan", () => {
    const g = globalThis as Record<string, unknown>;
    g.window = {};
    try {
      aturAmbangAktif({ kritis: 90, tinggi: 70, sedang: 50 });
      expect(tingkatPrioritasKlien(85)).toBe("tinggi");
      aturAmbangAktif({ kritis: 10, tinggi: 70, sedang: 50 });
      expect(ambangPrioritasAktif()).toEqual({ kritis: 90, tinggi: 70, sedang: 50 });
    } finally {
      delete g.window;
      // pulihkan bawaan
      g.window = {};
      aturAmbangAktif(AMBANG_BAWAAN);
      delete g.window;
    }
  });
});
