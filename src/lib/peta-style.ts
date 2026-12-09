import type { Map as PetaMapLibre } from "maplibre-gl";

/** Gaya vektor modern MapLibre Liberty (bangunan 3D, jalan rapi, taman & label POI jelas). */
export const STYLE_PETA_MODERN = "https://tiles.openfreemap.org/styles/liberty";

/** Menyelaraskan warna bangunan dan garis taman basemap Liberty agar lebih modern & selaras dengan UI ADUHAI. */
export function rapikanLapisPetaModern(p: PetaMapLibre): void {
  if (p.getLayer("park_outline")) {
    p.setPaintProperty("park_outline", "line-opacity", 0.22);
  }
  if (p.getLayer("building")) {
    p.setPaintProperty("building", "fill-color", "#E9EEF5");
    p.setPaintProperty("building", "fill-outline-color", "#CBD5E1");
  }
  if (p.getLayer("building-3d")) {
    p.setPaintProperty("building-3d", "fill-extrusion-color", "#E2E8F0");
    p.setPaintProperty("building-3d", "fill-extrusion-opacity", 0.72);
  }
}

/** Hapus lingkaran radius dari lokasi penting agar peta hanya menampilkan area/bubble laporan dan ikon patokan yang bersih. */
export function hapusRadiusLokasiPenting(p: PetaMapLibre): void {
  for (const lapis of ["lokasi-isi", "lokasi-garis"]) {
    if (p.getLayer(lapis)) {
      p.removeLayer(lapis);
    }
  }
}
