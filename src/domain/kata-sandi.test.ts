import { describe, expect, it } from "vitest";
import { validasiKataSandi } from "./kata-sandi";

describe("validasiKataSandi", () => {
  it("menolak yang terlalu pendek, tanpa angka, atau konfirmasi beda", () => {
    expect(validasiKataSandi("ab1").ok).toBe(false);
    expect(validasiKataSandi("abcdefgh").ok).toBe(false);
    expect(validasiKataSandi("12345678").ok).toBe(false);
    expect(validasiKataSandi("rahasia123", "rahasia124").ok).toBe(false);
  });
  it("menerima huruf+angka ≥ 8 karakter", () => {
    expect(validasiKataSandi("rahasia123", "rahasia123")).toEqual({ ok: true });
  });
});
