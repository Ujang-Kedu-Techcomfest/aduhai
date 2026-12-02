import { queryFotoTerlarang, sajikanFotoPublik } from "@/server/foto-publik";

/** Bagian `?...` mentah (URL.search membuang `?` kosong, padahal itu tetap 404). */
const querySlice = (url: string) => (url.includes("?") ? url.slice(url.indexOf("?")).split("#")[0] : "");

type Konteks = { params: Promise<{ kode: string; jenis: string }> };

/**
 * Foto publik (WebP <= 1024 px, tanpa EXIF). Route dinamis: params dibaca saat request, jadi tidak ikut
 * prarender Cache Components; cache dilakukan CDN lewat `Cache-Control` (5 menit). Query string selain `nxtPkode`/`nxtPjenis` bawaan Vercel (nilai sama dengan params) = 404.
 */
export async function GET(request: Request, { params }: Konteks): Promise<Response> {
  const { kode, jenis } = await params;
  return sajikanFotoPublik(kode, jenis, { adaQuery: queryFotoTerlarang(querySlice(request.url), kode, jenis) });
}

/** HEAD murah: 200 bila foto terdaftar di DB (tanpa unduh/sharp), selain itu 404. Bisa 200 sementara GET 404 bila berkas hilang di storage. */
export async function HEAD(request: Request, { params }: Konteks): Promise<Response> {
  const { kode, jenis } = await params;
  return sajikanFotoPublik(kode, jenis, { adaQuery: queryFotoTerlarang(querySlice(request.url), kode, jenis), hanyaKepala: true });
}
