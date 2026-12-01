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
  it("GEMINI_MODEL default gemini-3.5-flash dan bisa diganti", () => {
    expect(parseServerEnv(valid).GEMINI_MODEL).toBe("gemini-3.5-flash");
    expect(parseServerEnv({ ...valid, GEMINI_MODEL: "x" }).GEMINI_MODEL).toBe("x");
  });
  it("CRON_SECRET opsional", () => {
    expect(parseServerEnv(valid).CRON_SECRET).toBeUndefined();
    expect(parseServerEnv({ ...valid, CRON_SECRET: "s" }).CRON_SECRET).toBe("s");
  });
  it("string kosong atau spasi untuk var opsional dianggap tidak diisi", () => {
    const e = parseServerEnv({
      ...valid,
      GEMINI_MODEL: "",
      GEMINI_API_KEY: "  ",
      CRON_SECRET: "",
      DEMO_LOGIN_ENABLED: "",
    });
    expect(e.GEMINI_MODEL).toBe("gemini-3.5-flash");
    expect(e.GEMINI_API_KEY).toBeUndefined();
    expect(e.CRON_SECRET).toBeUndefined();
    expect(e.DEMO_LOGIN_ENABLED).toBe(false);
  });
});

describe("env analitik Vercel (opsional)", () => {
  it("tidak wajib dan string kosong dianggap tidak diisi", () => {
    const e = parseServerEnv({ ...valid, VERCEL_ANALYTICS_TOKEN: "", VERCEL_PROJECT_ID: " ", VERCEL_TEAM_ID: undefined });
    expect(e.VERCEL_ANALYTICS_TOKEN).toBeUndefined();
    expect(e.VERCEL_PROJECT_ID).toBeUndefined();
    expect(e.VERCEL_TEAM_ID).toBeUndefined();
  });
  it("terbaca bila diisi", () => {
    const e = parseServerEnv({ ...valid, VERCEL_ANALYTICS_TOKEN: "t", VERCEL_PROJECT_ID: "p", VERCEL_TEAM_ID: "m" });
    expect([e.VERCEL_ANALYTICS_TOKEN, e.VERCEL_PROJECT_ID, e.VERCEL_TEAM_ID]).toEqual(["t", "p", "m"]);
  });
});
