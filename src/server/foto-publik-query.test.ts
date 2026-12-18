import { describe, expect, it } from "vitest";
import { urlMentahFotoTerlarang, jenisFotoPublikValid } from "./foto-publik";

const K = "ADH-000123";
const dasar = `http://localhost/api/foto-publik/${K}/sebelum`;
const t = (path: string, query = "", kode = K, jenis = "sebelum") => urlMentahFotoTerlarang(`http://localhost${path}${query}`, kode, jenis);

describe("urlMentahFotoTerlarang (URL mentah, tanpa decode)", () => {
  it("tanpa query atau query Vercel byte-exact = boleh, urutan bebas", () => {
    expect(urlMentahFotoTerlarang(dasar, K, "sebelum")).toBe(false);
    expect(urlMentahFotoTerlarang(`${dasar}?nxtPkode=${K}&nxtPjenis=sebelum`, K, "sebelum")).toBe(false);
    expect(urlMentahFotoTerlarang(`${dasar}?nxtPjenis=sebelum&nxtPkode=${K}`, K, "sebelum")).toBe(false);
    expect(urlMentahFotoTerlarang(`${dasar}?nxtPjenis=sebelum`, K, "sebelum")).toBe(false);
  });
  it.each([
    "?", "?x=1", "?%00", "?nxtP%6Bode=ADH-000123", "?nxtPkode=AD%48-000123", "?nxtPkode=ADH%2D000123", "?nxtpkode=ADH-000123",
    "?nxtPkode=adh-000123", "?nxtPkode=ADH-000123&nxtPkode=ADH-000123", "?nxtPkode=ADH-000123&", "?nxtPkode=ADH-000123&&nxtPjenis=sebelum",
    "?nxtPkode=ADH-000123&x=1", "?nxtPjenis=sesudah", "?nxtPkode", "?nxtPkode=", "?nxtPkode=ADH-000123#a=b&x", "?nxtPkode=ADH-000123+",
  ])("query %s = terlarang", (q) => {
    expect(urlMentahFotoTerlarang(`${dasar}${q}`, K, "sebelum")).toBe(true);
  });
  it("path mentah harus byte-exact /api/foto-publik/kode/jenis", () => {
    expect(t("/api/foto-publik/ADH-00012%30/sebelum")).toBe(true);
    expect(t("/api/foto-publik/ADH-000123/sebelu%6D")).toBe(true);
    expect(t("/api/foto-publik/ADH-000123/sebelum/")).toBe(true);
    expect(t("//api/foto-publik/ADH-000123/sebelum")).toBe(true);
    expect(t("/api/Foto-publik/ADH-000123/sebelum")).toBe(true);
    expect(t("/api/foto-publik/ADH-000123/sebelum")).toBe(false);
  });
});

describe("jenisFotoPublikValid", () => {
  it("menerima sebelum, sesudah, dan pendukung-1..50 saja", () => {
    for (const j of ["sebelum", "sesudah", "pendukung-1", "pendukung-50"]) expect(jenisFotoPublikValid(j)).toBe(true);
    for (const j of ["pendukung-", "pendukung-0", "pendukung-01", "pendukung-51", "pendukung-1.5", "pendukung--1", "bukti", null])
      expect(jenisFotoPublikValid(j)).toBe(false);
  });
});
