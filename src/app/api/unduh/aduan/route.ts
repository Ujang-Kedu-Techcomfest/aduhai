import { unduhAduan } from "@/server/unduh";

/** CSV Daftar Aduan (admin). Dinamis: membaca sesi dari cookie, tidak pernah di-cache. */
export async function GET(request: Request): Promise<Response> {
  return unduhAduan(request);
}
