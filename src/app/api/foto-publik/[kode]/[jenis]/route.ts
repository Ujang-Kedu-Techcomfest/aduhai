import { sajikanFotoPublik } from "@/server/foto-publik";

type Konteks = { params: Promise<{ kode: string; jenis: string }> };

/**
 * Foto publik (WebP <= 1024 px, tanpa EXIF). Route dinamis: params dibaca saat request, jadi tidak ikut
 * prarender Cache Components; cache dilakukan CDN lewat `Cache-Control` (5 menit). Query string = 404.
 */
export async function GET(request: Request, { params }: Konteks): Promise<Response> {
  const { kode, jenis } = await params;
  return sajikanFotoPublik(kode, jenis, { adaQuery: request.url.includes("?") });
}

/** HEAD murah: 200 bila foto terdaftar di DB (tanpa unduh/sharp), selain itu 404. Bisa 200 sementara GET 404 bila berkas hilang di storage. */
export async function HEAD(request: Request, { params }: Konteks): Promise<Response> {
  const { kode, jenis } = await params;
  return sajikanFotoPublik(kode, jenis, { adaQuery: request.url.includes("?"), hanyaKepala: true });
}
