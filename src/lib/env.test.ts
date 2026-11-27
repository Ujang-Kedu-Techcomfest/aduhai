import { describe, it, expect } from "vitest";
import { parseServerEnv } from "./env";

const valid = {
  DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
  SUPABASE_SECRET_KEY: "sb_secret_x",
};

describe("parseServerEnv", () => {
  it("menerima env lengkap dan DEMO_LOGIN_ENABLED default false", () => {
    expect(parseServerEnv(valid).DEMO_LOGIN_ENABLED).toBe(false);
  });
  it("mengubah 'true' menjadi boolean", () => {
    expect(parseServerEnv({ ...valid, DEMO_LOGIN_ENABLED: "true" }).DEMO_LOGIN_ENABLED).toBe(true);
  });
  it("menolak DATABASE_URL kosong dengan pesan yang menyebut nama variabel", () => {
    expect(() => parseServerEnv({ ...valid, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });
});
