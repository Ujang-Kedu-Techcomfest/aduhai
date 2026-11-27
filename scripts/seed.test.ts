import { describe, expect, it } from "vitest";
import { PASSWORD_DEMO_BAWAAN } from "../src/lib/akun-demo";
import { bolehSeedDenganPassword } from "./seed";

describe("bolehSeedDenganPassword", () => {
  it("lokal boleh dengan password apa pun", () => {
    expect(bolehSeedDenganPassword("http://127.0.0.1:54321", undefined)).toBe(true);
    expect(bolehSeedDenganPassword("http://localhost:54321", PASSWORD_DEMO_BAWAAN)).toBe(true);
  });

  it("cloud ditolak tanpa password atau dengan password bawaan", () => {
    const url = "https://abc.supabase.co";
    expect(bolehSeedDenganPassword(url, undefined)).toBe(false);
    expect(bolehSeedDenganPassword(url, "")).toBe(false);
    expect(bolehSeedDenganPassword(url, PASSWORD_DEMO_BAWAAN)).toBe(false);
  });

  it("cloud boleh dengan password sendiri; URL rusak ditolak", () => {
    expect(bolehSeedDenganPassword("https://abc.supabase.co", "rahasia-kuat-123")).toBe(true);
    expect(bolehSeedDenganPassword("bukan-url", "rahasia-kuat-123")).toBe(false);
  });
});
