import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { analisisFotoLaporan } from "@/server/ai/analisis-laporan";
import { unduhFotoLaporan } from "@/server/foto";
import { prosesLaporanMenungguAi } from "@/server/lapor/proses-ai";

const BATAS_PER_RUN = 10;

// Sampai 10 panggilan Gemini berurutan.
export const maxDuration = 60;

function samaAman(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Cron: proses laporan yang menunggu AI. Wajib `Authorization: Bearer ${CRON_SECRET}`. */
export async function GET(request: Request): Promise<Response> {
  const rahasia = process.env.CRON_SECRET?.trim();
  if (!rahasia) return Response.json({ pesan: "CRON_SECRET belum diatur." }, { status: 503 });
  if (!samaAman(request.headers.get("authorization") ?? "", `Bearer ${rahasia}`)) {
    return Response.json({ pesan: "Tidak diizinkan." }, { status: 401 });
  }
  const hasil = await prosesLaporanMenungguAi(BATAS_PER_RUN, {
    analisis: analisisFotoLaporan,
    unduhFoto: unduhFotoLaporan,
  });
  if (hasil.jadiAduan > 0) revalidateTag("aduan-publik", "max");
  return Response.json(hasil);
}
