import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { analisisFotoLaporan } from "@/server/ai/analisis-laporan";
import { bandingkanBukti } from "@/server/ai/bandingkan-bukti";
import { prosesBuktiMenungguAi } from "@/server/bukti/proses-ai";
import { unduhFoto, unduhFotoLaporan } from "@/server/foto";
import { prosesLaporanMenungguAi } from "@/server/lapor/proses-ai";
import { tutupMasaTanggapan } from "@/server/tanggapan/tutup";
import { kirimNotifikasiTerjadwal } from "@/server/dal/notifikasi";
import { hitungUlangSkorAktif } from "@/server/dal/laporan";
import { db } from "@/db";

const BATAS_PER_RUN = 10;
const BATAS_TUTUP_PER_RUN = 100;
/**
 * Tahap AI tidak memulai analisis baru setelah ini. Sisa ~32 dtk cukup untuk satu analisis terburuk:
 * percobaan model terakhir dimulai paling lambat 15 dtk, ditambah batas 10 dtk per percobaan (~25 dtk).
 */
const TENGGAT_AI_MS = 28_000;

// Penutupan masa tanggapan (hanya DB), lalu sampai 10 panggilan Gemini untuk laporan, lalu sampai 10 untuk bukti,
// dengan tenggat bersama TENGGAT_AI_MS sejak awal request agar run tidak terpotong di 60 dtk.
export const maxDuration = 60;

function samaAman(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Cron: tutup masa tanggapan, lalu proses laporan dan bukti yang menunggu AI. Wajib `Authorization: Bearer ${CRON_SECRET}`. */
export async function GET(request: Request): Promise<Response> {
  const mulai = Date.now();
  const masihSempat = () => Date.now() - mulai < TENGGAT_AI_MS;
  const rahasia = process.env.CRON_SECRET?.trim();
  if (!rahasia) return Response.json({ pesan: "CRON_SECRET belum diatur." }, { status: 503 });
  if (!samaAman(request.headers.get("authorization") ?? "", `Bearer ${rahasia}`)) {
    return Response.json({ pesan: "Tidak diizinkan." }, { status: 401 });
  }
  // Tiga tahap independen: kegagalan satu tidak menghalangi yang lain.
  let tanggapan: Awaited<ReturnType<typeof tutupMasaTanggapan>> | null = null;
  let laporan: Awaited<ReturnType<typeof prosesLaporanMenungguAi>> | null = null;
  let bukti: Awaited<ReturnType<typeof prosesBuktiMenungguAi>> | null = null;
  // Pertama: hanya DB, murah, dan tidak boleh tersingkir oleh tahap AI yang lambat atau berhenti di tengah.
  try {
    tanggapan = await tutupMasaTanggapan(BATAS_TUTUP_PER_RUN);
    if (tanggapan.ditutup > 0) revalidateTag("aduan-publik", "max");
  } catch (e) {
    console.error(`[cron proses-ai] tahap tanggapan gagal: ${e instanceof Error ? e.name : typeof e}`);
  }
  // Notifikasi terjadwal (lewat batas, pengingat OPD, ringkasan harian): hanya DB, idempoten.
  try {
    const n = await kirimNotifikasiTerjadwal();
    if (n.lewatBatas + n.pengingat + n.ringkasan + n.masaPenilaian > 0) console.info("[cron proses-ai] notifikasi", n);
  } catch (e) {
    console.error(`[cron proses-ai] tahap notifikasi gagal: ${e instanceof Error ? e.name : typeof e}`);
  }
  // Skor prioritas memuat umur laporan yang bertambah tiap hari; tanpa ini skor tercatat basi sampai ada laporan baru.
  try {
    const n = await db.transaction((tx) => hitungUlangSkorAktif(tx));
    if (n > 0) revalidateTag("aduan-publik", "max");
  } catch (e) {
    console.error(`[cron proses-ai] tahap skor gagal: ${e instanceof Error ? e.name : typeof e}`);
  }
  try {
    laporan = await prosesLaporanMenungguAi(BATAS_PER_RUN, {
      analisis: analisisFotoLaporan,
      unduhFoto: unduhFotoLaporan,
      masihSempat,
    });
    // Segera setelah tahap ini, supaya kegagalan/penghentian tahap berikutnya tidak melewatkannya.
    // Laporan yang ditolak otomatis juga mengubah total laporan publik.
    if (laporan.jadiAduan > 0 || laporan.ditolak > 0) revalidateTag("aduan-publik", "max");
  } catch (e) {
    console.error(`[cron proses-ai] tahap laporan gagal: ${e instanceof Error ? e.name : typeof e}`);
  }
  try {
    bukti = await prosesBuktiMenungguAi(BATAS_PER_RUN, {
      bandingkan: bandingkanBukti,
      unduhFotoBukti: (path) => unduhFoto("bukti", path),
      unduhFotoSebelum: unduhFotoLaporan,
      masihSempat,
    });
    if (bukti.diproses > 0) revalidateTag("aduan-publik", "max");
  } catch (e) {
    console.error(`[cron proses-ai] tahap bukti gagal: ${e instanceof Error ? e.name : typeof e}`);
  }
  // 500 bila ada tahap yang melempar (null di JSON) agar pemantau cron melihat kegagalan.
  return Response.json({ tanggapan, laporan, bukti }, { status: tanggapan && laporan && bukti ? 200 : 500 });
}
