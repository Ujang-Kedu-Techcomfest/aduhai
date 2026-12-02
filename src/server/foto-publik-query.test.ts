import { describe, expect, it } from "vitest";
import { queryFotoTerlarang } from "./foto-publik";

const K = "ADH-000123";
describe("queryFotoTerlarang", () => {
  it("tanpa query = boleh; query bawaan Vercel dengan nilai sama = boleh", () => {
    expect(queryFotoTerlarang("", K, "sebelum")).toBe(false);
    expect(queryFotoTerlarang(`?nxtPkode=${K}&nxtPjenis=sebelum`, K, "sebelum")).toBe(false);
    expect(queryFotoTerlarang(`?nxtPjenis=sebelum`, K, "sebelum")).toBe(false);
    expect(queryFotoTerlarang(`?nxtPkode=${K}`, K, "sebelum")).toBe(false);
  });
  it.each([
    "?", "?x=1", "?v=2&w=3", "?%00", "?nxtPkode=ADH-999999", "?nxtPjenis=sesudah", "?nxtPkode=ADH-000123&x=1",
    "?nxtPkode=ADH-000123&nxtPkode=ADH-000123", "?nxtpkode=ADH-000123", "?nxtPkode", "?nxtPkode=ADH-000123&", "?nxtPkode=ADH-000123&&nxtPjenis=sebelum", "?nxtPkode=",
  ])("%s = terlarang", (q) => {
    expect(queryFotoTerlarang(q, K, "sebelum")).toBe(true);
  });
});
