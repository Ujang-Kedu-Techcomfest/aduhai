import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { analisisFotoLaporan } from "@/server/ai/analisis-laporan";
import { bandingkanBukti } from "@/server/ai/bandingkan-bukti";
import { prosesBuktiMenungguAi } from "@/server/bukti/proses-ai";
import { unduhFoto, unduhFotoLaporan } from "@/server/foto";
import { prosesLaporanMenungguAi } from "@/server/lapor/proses-ai";

const BATAS_PER_RUN = 10;

// Sampai 10 panggilan Gemini untuk laporan, lalu sampai 10 untuk bukti, berurutan.
export const maxDuration = 60;

function samaAman(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Cron: proses laporan lalu bukti yang menunggu AI. Wajib `Authorization: Bearer ${CRON_SECRET}`. */
export async function GET(request: Request): Promise<Response> {
  const rahasia = process.env.CRON_SECRET?.trim();
  if (!rahasia) return Response.json({ pesan: "CRON_SECRET belum diatur." }, { status: 503 });
  if (!samaAman(request.headers.get("authorization") ?? "", `Bearer ${rahasia}`)) {
    return Response.json({ pesan: "Tidak diizinkan." }, { status: 401 });
  }
  // Dua tahap independen: kegagalan satu tidak menghalangi yang lain.
  let laporan: Awaited<ReturnType<typeof prosesLaporanMenungguAi>> | null = null;
  let bukti: Awaited<ReturnType<typeof prosesBuktiMenungguAi>> | null = null;
  try {
    laporan = await prosesLaporanMenungguAi(BATAS_PER_RUN, {
      analisis: analisisFotoLaporan,
      unduhFoto: unduhFotoLaporan,
    });
    // Segera setelah tahap ini, supaya kegagalan/penghentian tahap berikutnya tidak melewatkannya.
    if (laporan.jadiAduan > 0) revalidateTag("aduan-publik", "max");
  } catch (e) {
    console.error(`[cron proses-ai] tahap laporan gagal: ${e instanceof Error ? e.name : typeof e}`);
  }
  try {
    bukti = await prosesBuktiMenungguAi(BATAS_PER_RUN, {
      bandingkan: bandingkanBukti,
      unduhFotoBukti: (path) => unduhFoto("bukti", path),
      unduhFotoSebelum: unduhFotoLaporan,
    });
    if (bukti.diproses > 0) revalidateTag("aduan-publik", "max");
  } catch (e) {
    console.error(`[cron proses-ai] tahap bukti gagal: ${e instanceof Error ? e.name : typeof e}`);
  }
  // 500 bila ada tahap yang melempar (null di JSON) agar pemantau cron melihat kegagalan.
  return Response.json({ laporan, bukti }, { status: laporan && bukti ? 200 : 500 });
}
