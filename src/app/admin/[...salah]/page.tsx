import TidakDitemukanAdmin from "../not-found";

/**
 * Alamat admin yang tidak dikenal: tampilkan 404 admin (dengan sidebar). Dirender langsung, bukan `notFound()`,
 * karena melempar dari segmen catch-all memicu peringatan validasi navigasi instan di mode dev.
 */
export default function AlamatTidakDikenal() {
  return <TidakDitemukanAdmin />;
}
