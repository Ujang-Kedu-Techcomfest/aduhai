import { z } from "zod";

/** String kosong atau spasi saja dianggap tidak diisi (undefined). */
const kosongJadiUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  GEMINI_API_KEY: z.preprocess(kosongJadiUndefined, z.string().optional()),
  GEMINI_MODEL: z.preprocess(kosongJadiUndefined, z.string().min(1).default("gemini-3.5-flash")),
  // Model cadangan (dipisah koma), dicoba berurutan bila GEMINI_MODEL sibuk (503), kuotanya habis (429), atau lambat.
  GEMINI_MODEL_CADANGAN: z.preprocess(
    kosongJadiUndefined,
    z.string().min(1).default("gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-2.5-flash"),
  ),
  CRON_SECRET: z.preprocess(kosongJadiUndefined, z.string().optional()),
  // Statistik pengunjung (Vercel Web Analytics API). Opsional: kosong -> bagian pengunjung disembunyikan.
  VERCEL_ANALYTICS_TOKEN: z.preprocess(kosongJadiUndefined, z.string().optional()),
  VERCEL_PROJECT_ID: z.preprocess(kosongJadiUndefined, z.string().optional()),
  VERCEL_TEAM_ID: z.preprocess(kosongJadiUndefined, z.string().optional()),
  DEMO_LOGIN_ENABLED: z.preprocess(
    kosongJadiUndefined,
    z
      .enum(["true", "false"])
      .optional()
      .transform((v) => v === "true"),
  ),
});

export type ServerEnv = z.infer<typeof schema>;

export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const detail = result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Environment tidak valid — ${detail}`);
  }
  return result.data;
}

let cached: ServerEnv | undefined;

/** Env server, diparse saat diakses pertama (lazy) lalu di-cache. */
export const serverEnv: ServerEnv = new Proxy({} as ServerEnv, {
  get(_target, prop) {
    cached ??= parseServerEnv(process.env);
    return cached[prop as keyof ServerEnv];
  },
});
