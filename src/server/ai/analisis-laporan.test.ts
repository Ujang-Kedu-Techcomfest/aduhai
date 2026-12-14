import { describe, expect, it, vi } from "vitest";
import { KODE_KATEGORI } from "@/domain/kategori";
import type { FotoValid } from "@/server/foto";
import { analisisFotoLaporan, type GenerateFn } from "./analisis-laporan";

const foto: FotoValid = { data: new Uint8Array([0xff, 0xd8, 0xff]), mimeType: "image/jpeg" };

const valid = {
  relevan: true,
  alasanTolak: null,
  kategoriKode: "jalan_jembatan",
  jenisKerusakan: "Lubang di jalan",
  keparahan: 4,
  deskripsi: "Terdapat lubang besar di badan jalan.",
};

const balas = (obj: unknown): GenerateFn => vi.fn(async () => (typeof obj === "string" ? obj : JSON.stringify(obj)));
const gagal = (e: unknown): GenerateFn => vi.fn(async () => { throw e; });
const jalankan = (generate: GenerateFn) => analisisFotoLaporan(foto, { generate, model: "m" });

describe("analisisFotoLaporan", () => {
  it("JSON valid -> ok", async () => {
    expect(await jalankan(balas(valid))).toEqual({ status: "ok", hasil: valid });
  });
  it("relevan=false dengan alasanTolak tetap ok", async () => {
    const h = { ...valid, relevan: false, alasanTolak: "Foto buram." };
    expect(await jalankan(balas(h))).toEqual({ status: "ok", hasil: h });
  });
  it("kategori tidak dikenal -> format", async () => {
    expect(await jalankan(balas({ ...valid, kategoriKode: "jembatan_gantung" }))).toEqual({ status: "tidak_tersedia", alasan: "format" });
  });
  it("keparahan 7 -> format", async () => {
    expect(await jalankan(balas({ ...valid, keparahan: 7 }))).toEqual({ status: "tidak_tersedia", alasan: "format" });
  });
  it("bukan JSON -> format", async () => {
    expect(await jalankan(balas("bukan json"))).toEqual({ status: "tidak_tersedia", alasan: "format" });
  });
  it("status 429 -> kuota", async () => {
    expect(await jalankan(gagal({ status: 429 }))).toEqual({ status: "tidak_tersedia", alasan: "kuota" });
  });
  it("RESOURCE_EXHAUSTED -> kuota", async () => {
    expect(await jalankan(gagal(new Error("RESOURCE_EXHAUSTED")))).toEqual({ status: "tidak_tersedia", alasan: "kuota" });
  });
  it("error lain -> error", async () => {
    expect(await jalankan(gagal(new Error("boom")))).toEqual({ status: "tidak_tersedia", alasan: "error" });
  });
  it("TimeoutError dan AbortError -> waktu_habis", async () => {
    for (const name of ["TimeoutError", "AbortError"]) {
      const e = new Error("dibatalkan");
      e.name = name;
      expect(await jalankan(gagal(e))).toEqual({ status: "tidak_tersedia", alasan: "waktu_habis" });
      expect(await jalankan(gagal(new DOMException("dibatalkan", name)))).toEqual({ status: "tidak_tersedia", alasan: "waktu_habis" });
    }
  });
  it("timeout yang dibungkus SDK (cause) -> waktu_habis", async () => {
    const e = new Error("fetch gagal", { cause: new DOMException("habis", "TimeoutError") });
    expect(await jalankan(gagal(e))).toEqual({ status: "tidak_tersedia", alasan: "waktu_habis" });
  });
  it("tanpa kunci (kosong/spasi) -> tanpa_kunci, generate tidak dipanggil", async () => {
    for (const apiKey of [undefined, "", "  "]) {
      const generate = balas(valid);
      const r = await analisisFotoLaporan(foto, { generate, apiKey });
      expect(r).toEqual({ status: "tidak_tersedia", alasan: "tanpa_kunci" });
      expect(generate).not.toHaveBeenCalled();
    }
  });
  it("mengirim jsonSchema dengan enum 8 kategori, model, foto, dan prompt", async () => {
    const generate = vi.fn<GenerateFn>(async () => JSON.stringify(valid));
    await analisisFotoLaporan(foto, { generate, model: "model-uji" });
    const arg = generate.mock.calls[0][0];
    expect(arg.model).toBe("model-uji");
    expect(arg.foto).toBe(foto);
    expect(arg.prompt).toContain("relevan");
    const json = JSON.stringify(arg.jsonSchema);
    for (const k of KODE_KATEGORI) expect(json).toContain(`"${k}"`);
    expect(json).toContain('"enum"');
    expect(json).not.toContain("$schema");
  });
  it("console.warn sekali saat gagal", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await jalankan(gagal(new Error("boom")));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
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
    const r = await analisisFotoLaporan(foto, { generate, model: "m", modelCadangan: "c" });
    expect(r.status).toBe("ok");
    expect(generate.mock.calls.map((c) => c[0].model)).toEqual(["m", "c"]);
    warn.mockRestore();
  });
  it("utama dan cadangan sama-sama habis waktu -> waktu_habis", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const generate = vi.fn(async () => {
      throw new DOMException("habis", "TimeoutError");
    });
    expect(await analisisFotoLaporan(foto, { generate, model: "m", modelCadangan: "c" })).toEqual({ status: "tidak_tersedia", alasan: "waktu_habis" });
    expect(generate).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
