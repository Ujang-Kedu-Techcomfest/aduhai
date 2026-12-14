import { ThinkingLevel } from "@google/genai";
import { describe, expect, it, vi } from "vitest";
import { daftarCadangan, opsiThinking, panggilDenganCadangan, perluCadangan } from "./opsi-gemini";

describe("opsiThinking", () => {
  it("gemini-3* -> thinkingLevel LOW", () => {
    expect(opsiThinking("gemini-3.5-flash")).toEqual({ thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } });
  });
  it("model lain -> kosong", () => {
    expect(opsiThinking("gemini-2.5-flash")).toEqual({});
  });
});

describe("perluCadangan", () => {
  const galatApi = (status: number, pesan: string) => Object.assign(new Error(pesan), { status });
  it("503/UNAVAILABLE, 429/RESOURCE_EXHAUSTED, 504, dan waktu habis -> true", () => {
    expect(perluCadangan(galatApi(503, '{"error":{"status":"UNAVAILABLE"}}'))).toBe(true);
    expect(perluCadangan(new Error("This model is currently experiencing high demand. UNAVAILABLE"))).toBe(true);
    expect(perluCadangan(galatApi(429, "quota"))).toBe(true);
    expect(perluCadangan(new Error("RESOURCE_EXHAUSTED"))).toBe(true);
    expect(perluCadangan(galatApi(504, "DEADLINE_EXCEEDED"))).toBe(true);
    expect(perluCadangan(new DOMException("habis", "TimeoutError"))).toBe(true);
    expect(perluCadangan(new DOMException("batal", "AbortError"))).toBe(true);
  });
  it("galat lain (400, kunci salah, bug) -> false", () => {
    expect(perluCadangan(galatApi(400, "INVALID_ARGUMENT"))).toBe(false);
    expect(perluCadangan(new Error("boom"))).toBe(false);
  });
});

describe("daftarCadangan", () => {
  it("pisah koma, buang kosong, spasi, duplikat, dan model utama", () => {
    expect(daftarCadangan(" a , b,,a, utama ", "utama")).toEqual(["a", "b"]);
    expect(daftarCadangan(undefined, "utama")).toEqual([]);
  });
});

describe("panggilDenganCadangan", () => {
  const sibuk = Object.assign(new Error("UNAVAILABLE"), { status: 503 });

  it("model utama berhasil -> cadangan tidak dipanggil", async () => {
    const panggil = vi.fn(async (m: string) => `ok:${m}`);
    expect(await panggilDenganCadangan("utama", ["c1"], panggil)).toBe("ok:utama");
    expect(panggil).toHaveBeenCalledTimes(1);
  });
  it("utama dan cadangan pertama sibuk -> cadangan kedua dipakai", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const panggil = vi.fn(async (m: string) => {
      if (m !== "c2") throw sibuk;
      return `ok:${m}`;
    });
    expect(await panggilDenganCadangan("utama", ["c1", "c2"], panggil)).toBe("ok:c2");
    expect(panggil.mock.calls.map((c) => c[0])).toEqual(["utama", "c1", "c2"]);
    warn.mockRestore();
  });
  it("galat bukan karena sibuk -> dilempar tanpa mencoba cadangan", async () => {
    const panggil = vi.fn(async () => {
      throw new Error("boom");
    });
    await expect(panggilDenganCadangan("utama", ["c1"], panggil)).rejects.toThrow("boom");
    expect(panggil).toHaveBeenCalledTimes(1);
  });
  it("tanpa cadangan -> galat utama dilempar", async () => {
    const panggil = vi.fn(async () => {
      throw sibuk;
    });
    await expect(panggilDenganCadangan("utama", [], panggil)).rejects.toBe(sibuk);
    expect(panggil).toHaveBeenCalledTimes(1);
  });
  it("semua gagal -> galat terakhir yang dilempar", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const habis = new DOMException("habis", "TimeoutError");
    const panggil = vi.fn(async (m: string) => {
      throw m === "c1" ? habis : sibuk;
    });
    await expect(panggilDenganCadangan("utama", ["c1"], panggil)).rejects.toBe(habis);
    warn.mockRestore();
  });
  it("tidak memulai cadangan baru setelah batasMulaiMs", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let jam = 0;
    const panggil = vi.fn(async () => {
      jam += 10_000; // tiap percobaan makan 10 dtk
      throw sibuk;
    });
    await expect(panggilDenganCadangan("utama", ["c1", "c2"], panggil, { batasMulaiMs: 15_000, sekarang: () => jam })).rejects.toBe(sibuk);
    // utama (0 dtk) dan c1 (mulai 10 dtk) dicoba; c2 akan mulai di 20 dtk > 15 dtk, jadi dilewati.
    expect(panggil).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
