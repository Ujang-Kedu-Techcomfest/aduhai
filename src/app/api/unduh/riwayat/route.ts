import { unduhRiwayat } from "@/server/unduh";

/** CSV riwayat pekerjaan (operator, petugas). */
export async function GET(request: Request): Promise<Response> {
  return unduhRiwayat(request);
}
