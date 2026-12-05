import { describe, expect, it } from "vitest";
import { AMBANG_AI, ambangAiSah, labelAmbangAi, nilaiAmbangAi, tingkatAmbangAi } from "./ambang-ai";

describe("ambang AI tiga tingkat", () => {
  it("hanya 0,65 / 0,75 / 0,85 yang sah (toleransi float)", () => {
    expect(AMBANG_AI.map((a) => a.nilai)).toEqual([0.65, 0.75, 0.85]);
    for (const n of [0.65, 0.75, 0.85, Math.fround(0.65)]) expect(ambangAiSah(n)).toBe(true);
    for (const n of [0.6, 0.7, 0.8, 0.9, 0.5, 0.95, NaN, Infinity]) expect(ambangAiSah(n)).toBe(false);
  });
  it("nilai <-> tingkat <-> label", () => {
    expect(tingkatAmbangAi(0.65)).toBe("sedang");
    expect(tingkatAmbangAi(0.75)).toBe("tinggi");
    expect(tingkatAmbangAi(0.85)).toBe("sangat_tinggi");
    expect(nilaiAmbangAi("sangat_tinggi")).toBe(0.85);
    expect(labelAmbangAi(0.65)).toBe("Sedang");
    expect(labelAmbangAi(0.75)).toBe("Tinggi");
    expect(labelAmbangAi(0.85)).toBe("Sangat tinggi");
  });
  it("nilai lama di luar himpunan dipetakan ke tingkat terdekat (seri: lebih ketat)", () => {
    expect(tingkatAmbangAi(0.6)).toBe("sedang");
    expect(tingkatAmbangAi(0.5)).toBe("sedang");
    expect(tingkatAmbangAi(0.7)).toBe("tinggi");
    expect(tingkatAmbangAi(0.8)).toBe("sangat_tinggi");
    expect(tingkatAmbangAi(0.9)).toBe("sangat_tinggi");
    expect(labelAmbangAi(0.9)).toBe("Sangat tinggi");
  });
});
