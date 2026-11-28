import { describe, expect, it } from "vitest";
import { validasiFoto } from "./foto";

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46];
const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function berkas(bytes: number[], nama: string, type: string) {
  return new File([new Uint8Array(bytes)], nama, { type });
}

describe("validasiFoto", () => {
  it("menerima JPEG", async () => {
    const r = await validasiFoto(berkas(JPEG, "a.jpg", "image/jpeg"));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.foto.mimeType).toBe("image/jpeg");
  });

  it("menerima WebP", async () => {
    const r = await validasiFoto(berkas(WEBP, "a.webp", "image/webp"));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.foto.mimeType).toBe("image/webp");
  });

  it("mimeType dari magic bytes, bukan file.type", async () => {
    const r = await validasiFoto(berkas(WEBP, "a.jpg", "image/jpeg"));
    expect(r.ok && r.foto.mimeType).toBe("image/webp");
  });

  it("menolak PNG yang menyamar sebagai JPEG", async () => {
    const r = await validasiFoto(berkas(PNG, "a.jpg", "image/jpeg"));
    expect(r).toEqual({ ok: false, pesan: "Foto harus berformat JPEG atau WebP." });
  });

  it("menolak RIFF yang bukan WebP", async () => {
    const wav = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45];
    const r = await validasiFoto(berkas(wav, "a.webp", "image/webp"));
    expect(r).toEqual({ ok: false, pesan: "Foto harus berformat JPEG atau WebP." });
  });

  it("menolak > 2 MB", async () => {
    const besar = new Uint8Array(2 * 1024 * 1024 + 1);
    besar.set(JPEG);
    const r = await validasiFoto(new File([besar], "a.jpg", { type: "image/jpeg" }));
    expect(r).toEqual({ ok: false, pesan: "Ukuran foto maksimal 2 MB." });
  });

  it("menerima tepat 2 MB", async () => {
    const pas = new Uint8Array(2 * 1024 * 1024);
    pas.set(JPEG);
    const r = await validasiFoto(new File([pas], "a.jpg", { type: "image/jpeg" }));
    expect(r.ok).toBe(true);
  });

  it("menolak null dan file kosong", async () => {
    const wajib = { ok: false, pesan: "Foto wajib diunggah." };
    expect(await validasiFoto(null)).toEqual(wajib);
    expect(await validasiFoto(new File([], "a.jpg", { type: "image/jpeg" }))).toEqual(wajib);
  });

  it("menolak file terlalu pendek untuk punya header", async () => {
    const r = await validasiFoto(berkas([0xff, 0xd8], "a.jpg", "image/jpeg"));
    expect(r).toEqual({ ok: false, pesan: "Foto harus berformat JPEG atau WebP." });
  });
});
