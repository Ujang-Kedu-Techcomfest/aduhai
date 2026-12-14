import { describe, expect, it, vi } from "vitest";
import type { FotoValid } from "@/server/foto";
import { bandingkanBukti, type GenerateBuktiFn } from "./bandingkan-bukti";

const foto = (b: number): FotoValid => ({ data: new Uint8Array([0xff, 0xd8, 0xff, b]), mimeType: "image/jpeg" });
const valid = {
  perbaikanTerlihat: true,
  keyakinan: 0.9,
  indikasiEditan: false,
  jenisIndikasi: "tidak_ada",
  catatan: "Lubang sudah ditambal.",
};
const balas = (o: unknown): GenerateBuktiFn =>
  vi.fn(async () => (typeof o === "string" ? o : JSON.stringify(o)));
const gagal = (e: unknown): GenerateBuktiFn =>
  vi.fn(async () => {
    throw e;
  });
const jalankan = (generate: GenerateBuktiFn) =>
  bandingkanBukti(foto(1), foto(2), { generate, model: "m" });
const format = { status: "tidak_tersedia", alasan: "format" };

describe("bandingkanBukti", () => {
  it("JSON valid -> ok", async () => {
    expect(await jalankan(balas(valid))).toEqual({ status: "ok", hasil: valid });
  });
  it("indikasi editan dengan jenis konsisten -> ok", async () => {
    const h = { ...valid, indikasiEditan: true, jenisIndikasi: "foto_layar" };
    expect(await jalankan(balas(h))).toEqual({ status: "ok", hasil: h });
  });
  it("jenisIndikasi tidak konsisten -> format", async () => {
    expect(await jalankan(balas({ ...valid, indikasiEditan: true, jenisIndikasi: "tidak_ada" }))).toEqual(format);
    expect(await jalankan(balas({ ...valid, indikasiEditan: false, jenisIndikasi: "buatan_ai" }))).toEqual(format);
  });
  it("skema tidak valid -> format", async () => {
    expect(await jalankan(balas({ ...valid, keyakinan: 1.5 }))).toEqual(format);
    expect(await jalankan(balas({ ...valid, catatan: "" }))).toEqual(format);
    expect(await jalankan(balas({ ...valid, catatan: "x".repeat(201) }))).toEqual(format);
    expect(await jalankan(balas({ ...valid, jenisIndikasi: "lain" }))).toEqual(format);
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
      const r = await bandingkanBukti(foto(1), foto(2), { generate, apiKey });
      expect(r).toEqual({ status: "tidak_tersedia", alasan: "tanpa_kunci" });
      expect(generate).not.toHaveBeenCalled();
    }
  });
  it("mengirim foto berlabel FOTO SEBELUM dan FOTO SESUDAH, berurutan", async () => {
    const generate = balas(valid);
    await jalankan(generate);
    const arg = vi.mocked(generate).mock.calls[0][0];
    expect(arg.model).toBe("m");
    expect(arg.bagian.map((b) => b.label)).toEqual(["FOTO SEBELUM", "FOTO SESUDAH"]);
    expect(arg.bagian[0].foto).toEqual(foto(1));
    expect(arg.bagian[1].foto).toEqual(foto(2));
    expect(arg.prompt).toContain("lokasi yang sama");
    expect(arg.prompt).toContain("moiré");
    expect(arg.prompt).toContain("tempat yang berbeda");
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
    const r = await bandingkanBukti(foto(1), foto(2), { generate, model: "m", modelCadangan: "c" });
    expect(r.status).toBe("ok");
    expect(generate.mock.calls.map((c) => c[0].model)).toEqual(["m", "c"]);
    warn.mockRestore();
  });
  it("utama dan cadangan sama-sama habis waktu -> waktu_habis", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const generate = vi.fn(async () => {
      throw new DOMException("habis", "TimeoutError");
    });
    expect(await bandingkanBukti(foto(1), foto(2), { generate, model: "m", modelCadangan: "c" })).toEqual({ status: "tidak_tersedia", alasan: "waktu_habis" });
    expect(generate).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
