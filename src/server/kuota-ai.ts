import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { hariIniJakarta } from "@/lib/tanggal";

/**
 * Batas analisis AI (Gemini) per akun warga per hari Asia/Jakarta. Kunci Gemini memakai free tier yang kuotanya
 * dibagi semua pengguna, jadi satu akun tidak boleh menghabiskannya. Mencakup analisis foto saat melapor, cek aduan
 * serupa, dan analisis ulang di server saat laporan/dukungan dikirim.
 */
export const KUOTA_AI_WARGA_PER_HARI = 20;

export const PESAN_KUOTA_AI = `Batas analisis AI harian akun Anda (${KUOTA_AI_WARGA_PER_HARI} kali) sudah tercapai. Silakan isi data laporan secara manual; analisis AI aktif lagi besok.`;

/**
 * Pakai satu jatah AI hari ini. `true` bila masih ada jatah (penghitung bertambah atomik), `false` bila habis.
 * Gagal membaca/menulis kuota dianggap habis (fail closed): alur tetap jalan tanpa AI, tidak membuka kuota tanpa batas.
 */
export async function ambilKuotaAi(
  profilId: string,
  batas: number = KUOTA_AI_WARGA_PER_HARI,
  sekarang: Date = new Date(),
): Promise<boolean> {
  try {
    const rows = await db.execute<{ jumlah: number }>(sql`
      insert into pemakaian_ai (profil_id, tanggal, jumlah)
      values (${profilId}::uuid, ${hariIniJakarta(sekarang)}::date, 1)
      on conflict (profil_id, tanggal) do update set jumlah = pemakaian_ai.jumlah + 1
      where pemakaian_ai.jumlah < ${batas}
      returning jumlah`);
    return rows.length > 0;
  } catch (e) {
    console.error(`[kuota-ai] gagal memeriksa kuota: ${e instanceof Error ? e.name : typeof e}`);
    return false;
  }
}

const HABIS = { status: "tidak_tersedia", alasan: "kuota" } as const;

/**
 * Bungkus fungsi AI (`analisisFotoLaporan`, `bandingkanFotoLaporan`) agar setiap panggilan memakai satu jatah.
 * Jatah habis: hasilnya `{ status: "tidak_tersedia", alasan: "kuota" }`, sama seperti Gemini kehabisan kuota,
 * sehingga alur yang sudah ada (isi manual) berjalan tanpa perubahan.
 */
export function denganKuotaAi<A extends unknown[], R>(
  profilId: string,
  fn: (...a: A) => Promise<R | typeof HABIS>,
): (...a: A) => Promise<R | typeof HABIS> {
  return async (...a: A) => ((await ambilKuotaAi(profilId)) ? fn(...a) : HABIS);
}
