import { sajikanFotoPublik } from "@/server/foto-publik";

/**
 * Foto publik (WebP <= 1024 px, tanpa EXIF). Route dinamis: params dibaca saat request, jadi tidak ikut
 * prarender Cache Components; cache dilakukan CDN lewat `Cache-Control` (5 menit).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kode: string; jenis: string }> },
): Promise<Response> {
  const { kode, jenis } = await params;
  return sajikanFotoPublik(kode, jenis);
}
