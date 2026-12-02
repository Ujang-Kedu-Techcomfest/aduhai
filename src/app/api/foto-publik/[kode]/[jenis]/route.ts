import { sajikanFotoPublik, urlMentahFotoTerlarang } from "@/server/foto-publik";

type Konteks = { params: Promise<{ kode: string; jenis: string }> };

/**
 * Foto publik (WebP <= 1024 px, tanpa EXIF). Route dinamis: params dibaca saat request, jadi tidak ikut
 * prarender Cache Components; cache dilakukan CDN lewat `Cache-Control` (5 menit). URL mentah harus kanonis (path byte-exact, query kosong atau hanya `nxtPkode`/`nxtPjenis` bawaan Vercel byte-exact) selain itu 404.
 */
export async function GET(request: Request, { params }: Konteks): Promise<Response> {
  const { kode, jenis } = await params;
  return sajikanFotoPublik(kode, jenis, { adaQuery: urlMentahFotoTerlarang(request.url, kode, jenis) });
}

/** HEAD murah: 200 bila foto terdaftar di DB (tanpa unduh/sharp), selain itu 404. Bisa 200 sementara GET 404 bila berkas hilang di storage. */
export async function HEAD(request: Request, { params }: Konteks): Promise<Response> {
  const { kode, jenis } = await params;
  return sajikanFotoPublik(kode, jenis, { adaQuery: urlMentahFotoTerlarang(request.url, kode, jenis), hanyaKepala: true });
}
