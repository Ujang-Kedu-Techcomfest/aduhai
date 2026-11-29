import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { hariIniJakarta } from "@/lib/tanggal";

export type FotoValid = { data: Uint8Array; mimeType: "image/jpeg" | "image/webp" };

const BATAS_BYTE = 2 * 1024 * 1024;
const BUCKET = "laporan";

function deteksiMime(b: Uint8Array): FotoValid["mimeType"] | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

/** Validasi foto berdasarkan isi (magic bytes), bukan nama atau `file.type`. */
export async function validasiFoto(
  file: File | null,
): Promise<{ ok: true; foto: FotoValid } | { ok: false; pesan: string }> {
  if (!file || file.size === 0) return { ok: false, pesan: "Foto wajib diunggah." };
  if (file.size > BATAS_BYTE) return { ok: false, pesan: "Ukuran foto maksimal 2 MB." };
  const data = new Uint8Array(await file.arrayBuffer());
  const mimeType = deteksiMime(data);
  if (!mimeType) return { ok: false, pesan: "Foto harus berformat JPEG atau WebP." };
  return { ok: true, foto: { data, mimeType } };
}

/**
 * Simpan foto ke bucket privat `laporan` di `{yyyy}/{mm}/{uuid}.{jpg|webp}` (tanggal Asia/Jakarta).
 * Path tidak memuat id pelapor, jadi signed URL yang dilihat pihak lain tidak membocorkannya.
 * Mengembalikan path. Melempar error jika gagal.
 */
export async function simpanFotoLaporan(foto: FotoValid, sekarang: Date = new Date()): Promise<string> {
  const ekstensi = foto.mimeType === "image/jpeg" ? "jpg" : "webp";
  const [tahun, bulan] = hariIniJakarta(sekarang).split("-");
  const path = `${tahun}/${bulan}/${crypto.randomUUID()}.${ekstensi}`;
  const { error } = await createAdminClient()
    .storage.from(BUCKET)
    .upload(path, foto.data, { contentType: foto.mimeType, upsert: false });
  if (error) throw new Error(`Gagal menyimpan foto laporan: ${error.message}`);
  return path;
}

/** Hapus foto (untuk membatalkan jika penyimpanan laporan gagal). */
export async function hapusFotoLaporan(path: string): Promise<void> {
  const { error } = await createAdminClient().storage.from(BUCKET).remove([path]);
  if (error) throw new Error(`Gagal menghapus foto laporan: ${error.message}`);
}

/** Foto laporan tidak ada di bucket atau isinya bukan JPEG/WebP: kegagalan permanen. */
export class FotoTidakDapatDibacaError extends Error {}

/** Unduh foto laporan dari bucket (untuk cron). Mime dari magic bytes. Melempar jika gagal; `FotoTidakDapatDibacaError` bila foto tidak ada atau bukan JPEG/WebP. */
export async function unduhFotoLaporan(path: string): Promise<FotoValid> {
  const { data, error } = await createAdminClient().storage.from(BUCKET).download(path);
  if (error || !data) {
    const pesan = `Gagal mengunduh foto laporan: ${error?.message ?? "kosong"}`;
    // Hanya "tidak ditemukan" yang permanen; gangguan jaringan atau storage bisa pulih.
    throw !data && !error || /not found/i.test(error?.message ?? "")
      ? new FotoTidakDapatDibacaError(pesan)
      : new Error(pesan);
  }
  const bytes = new Uint8Array(await data.arrayBuffer());
  const mimeType = deteksiMime(bytes);
  if (!mimeType) throw new FotoTidakDapatDibacaError(`Foto laporan bukan JPEG atau WebP: ${path}`);
  return { data: bytes, mimeType };
}

/**
 * Signed URL (berlaku 600 detik) untuk foto laporan. Path yang gagal ditandatangani
 * tidak ada di hasil. Hanya dipakai di server (Server Component / action).
 */
export async function urlFotoLaporan(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await createAdminClient()
    .storage.from(BUCKET)
    .createSignedUrls(paths, 600);
  if (error) throw new Error(`Gagal membuat signed URL foto: ${error.message}`);
  const hasil: Record<string, string> = {};
  for (const d of data) {
    if (!d.error && d.path && d.signedUrl) hasil[d.path] = d.signedUrl;
  }
  return hasil;
}
