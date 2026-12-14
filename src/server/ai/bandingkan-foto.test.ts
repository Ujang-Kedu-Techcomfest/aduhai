import { describe, expect, it, vi } from "vitest";
import type { FotoValid } from "@/server/foto";
import { bandingkanFotoLaporan, type GenerateBandingFn } from "./bandingkan-foto";

const foto = (b: number): FotoValid => ({ data: new Uint8Array([0xff, 0xd8, 0xff, b]), mimeType: "image/jpeg" });
const kandidat = [
  { aduanId: "a1", foto: foto(1) },
  { aduanId: "a2", foto: foto(2) },
];
const valid = {
  hasil: [
    { aduanId: "a1", sama: true, keyakinan: 0.9, alasan: "Lubang yang sama." },
    { aduanId: "a2", sama: false, keyakinan: 0.2, alasan: "Lokasi berbeda." },
  ],
};
const balas = (o: unknown): GenerateBandingFn =>
  vi.fn(async () => (typeof o === "string" ? o : JSON.stringify(o)));
const gagal = (e: unknown): GenerateBandingFn =>
  vi.fn(async () => {
    throw e;
  });
const jalankan = (generate: GenerateBandingFn, k = kandidat) =>
  bandingkanFotoLaporan(foto(0), k, { generate, model: "m" });
const format = { status: "tidak_tersedia", alasan: "format" };

describe("bandingkanFotoLaporan", () => {
  it("JSON valid -> ok", async () => {
    expect(await jalankan(balas(valid))).toEqual({ status: "ok", hasil: valid.hasil });
  });
  it("jumlah hasil tidak cocok -> format", async () => {
    expect(await jalankan(balas({ hasil: [valid.hasil[0]] }))).toEqual(format);
  });
  it("aduanId tidak dikenal atau ganda -> format", async () => {
    expect(await jalankan(balas({ hasil: [valid.hasil[0], { ...valid.hasil[1], aduanId: "zzz" }] }))).toEqual(format);
    expect(await jalankan(balas({ hasil: [valid.hasil[0], valid.hasil[0]] }))).toEqual(format);
  });
  it("keyakinan di luar 0-1 atau alasan > 200 -> format", async () => {
    expect(await jalankan(balas({ hasil: [{ ...valid.hasil[0], keyakinan: 1.5 }, valid.hasil[1]] }))).toEqual(format);
    expect(await jalankan(balas({ hasil: [{ ...valid.hasil[0], alasan: "x".repeat(201) }, valid.hasil[1]] }))).toEqual(format);
  });
  it("bukan JSON -> format", async () => {
    expect(await jalankan(balas("bukan json"))).toEqual(format);
  });
  it("429 dan RESOURCE_EXHAUSTED -> kuota; lain -> error", async () => {
    const kuota = { status: "tidak_tersedia", alasan: "kuota" };
    expect(await jalankan(gagal({ status: 429 }))).toEqual(kuota);
    expect(await jalankan(gagal(new Error("RESOURCE_EXHAUSTED")))).toEqual(kuota);
    expect(await jalankan(gagal(new Error("boom")))).toEqual({ status: "tidak_tersedia", alasan: "error" });
  });
  it("TimeoutError/AbortError (juga lewat cause) -> waktu_habis", async () => {
    const waktuHabis = { status: "tidak_tersedia", alasan: "waktu_habis" };
    expect(await jalankan(gagal(new DOMException("habis", "TimeoutError")))).toEqual(waktuHabis);
    expect(await jalankan(gagal(new DOMException("batal", "AbortError")))).toEqual(waktuHabis);
    expect(await jalankan(gagal(new Error("x", { cause: new DOMException("habis", "TimeoutError") })))).toEqual(waktuHabis);
  });
  it("tanpa kunci -> tanpa_kunci, generate tidak dipanggil", async () => {
    for (const apiKey of [undefined, "", "  "]) {
      const generate = balas(valid);
      const r = await bandingkanFotoLaporan(foto(0), kandidat, { generate, apiKey });
      expect(r).toEqual({ status: "tidak_tersedia", alasan: "tanpa_kunci" });
      expect(generate).not.toHaveBeenCalled();
    }
  });
  it("tanpa kandidat -> ok kosong tanpa memanggil AI", async () => {
    const generate = balas(valid);
    expect(await jalankan(generate, [])).toEqual({ status: "ok", hasil: [] });
    expect(generate).not.toHaveBeenCalled();
  });
  it("mengirim foto beserta label FOTO BARU dan KANDIDAT n, berurutan", async () => {
    const generate = balas(valid);
    await jalankan(generate);
    const arg = vi.mocked(generate).mock.calls[0][0];
    expect(arg.model).toBe("m");
    expect(arg.bagian.map((b) => b.label)).toEqual(["FOTO BARU", "KANDIDAT 1 (aduanId: a1)", "KANDIDAT 2 (aduanId: a2)"]);
    expect(arg.bagian[1].foto).toEqual(kandidat[0].foto);
    expect(arg.prompt).toContain("lokasi yang sama");
    expect(JSON.stringify(arg.jsonSchema)).not.toContain("$schema");
  });
});

describe("model cadangan", () => {
  const sibuk = Object.assign(new Error("UNAVAILABLE"), { status: 503 });
  it("model utama sibuk -> hasil dari model cadangan", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const generate = vi.fn(async ({ model }: { model: string }) => {
      if (model === "m") throw sibuk;
      return JSON.stringify(valid);
    });
    const r = await bandingkanFotoLaporan(foto(0), kandidat, { generate, model: "m", modelCadangan: "c" });
    expect(r.status).toBe("ok");
    expect(generate.mock.calls.map((c) => c[0].model)).toEqual(["m", "c"]);
    warn.mockRestore();
  });
  it("utama dan cadangan sama-sama habis waktu -> waktu_habis", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const generate = vi.fn(async () => {
      throw new DOMException("habis", "TimeoutError");
    });
    expect(await bandingkanFotoLaporan(foto(0), kandidat, { generate, model: "m", modelCadangan: "c" })).toEqual({ status: "tidak_tersedia", alasan: "waktu_habis" });
    expect(generate).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
