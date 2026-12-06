import { describe, expect, it } from "vitest";
import { adalahDatabaseLokal } from "./db-lokal";

describe("adalahDatabaseLokal", () => {
  it("menerima 127.0.0.1, localhost, [::1]", () => {
    expect(adalahDatabaseLokal("postgresql://postgres:postgres@127.0.0.1:54322/postgres")).toBe(true);
    expect(adalahDatabaseLokal("postgresql://u:p@localhost:5432/db")).toBe(true);
    expect(adalahDatabaseLokal("postgresql://u:p@[::1]:5432/db")).toBe(true);
    expect(adalahDatabaseLokal("postgresql://u:p@localhost/db?sslmode=disable")).toBe(true);
  });
  it("menolak host jauh, tiruan, dan kosong", () => {
    for (const u of [
      "postgresql://u:p@db.abc.supabase.co:5432/postgres",
      "postgresql://u:p@127.0.0.1.evil.com:5432/db",
      "postgresql://u:p@evil.com/db?host=127.0.0.1",
      "bukan url",
      "",
      undefined,
    ]) expect(adalahDatabaseLokal(u as string | undefined)).toBe(false);
  });
  it("menolak parameter yang bisa mengalihkan koneksi (host, hostaddr, port, service)", () => {
    for (const q of ["host=db.x.supabase.co", "HOST=db.x.supabase.co", "hostaddr=1.2.3.4", "port=6543", "service=prod", "host=a&sslmode=require"])
      expect(adalahDatabaseLokal(`postgresql://u:p@localhost/db?${q}`)).toBe(false);
  });
});
