import { describe, expect, it } from "vitest";
import { EMAIL_DEMO, adalahDatabaseLokal } from "./bersihkan-lokal";

describe("bersihkan:lokal", () => {
  it("hanya host 127.0.0.1 / localhost yang diizinkan", () => {
    expect(adalahDatabaseLokal("postgresql://postgres:postgres@127.0.0.1:54322/postgres")).toBe(true);
    expect(adalahDatabaseLokal("postgresql://u:p@localhost:5432/db")).toBe(true);
    expect(adalahDatabaseLokal("postgresql://u:p@db.abc.supabase.co:5432/postgres")).toBe(false);
    expect(adalahDatabaseLokal("postgresql://u:p@aws-0.pooler.supabase.com:6543/postgres")).toBe(false);
    expect(adalahDatabaseLokal("postgresql://u:p@127.0.0.1.evil.com:5432/db")).toBe(false);
    expect(adalahDatabaseLokal("postgresql://u:p@evil.com/db?host=127.0.0.1")).toBe(false);
    expect(adalahDatabaseLokal("bukan url")).toBe(false);
    expect(adalahDatabaseLokal(undefined)).toBe(false);
  });
  it("hanya email akun demo", () => {
    expect(EMAIL_DEMO.length).toBeGreaterThanOrEqual(5);
    expect(EMAIL_DEMO.every((e) => e.endsWith("@demo.aduhai.id"))).toBe(true);
  });
});
