import type { Map as PetaMapLibre, StyleSpecification } from "maplibre-gl";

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

// ---------------------------------------------------------------------------
// Gaya peta "warna lembut" untuk panel kerja (admin, OPD, petugas)
// ---------------------------------------------------------------------------

/** Basemap panel kerja: Liberty yang diredam lewat {@link lembutkanGayaPeta}. */
export const STYLE_PETA_LEMBUT = STYLE_PETA_MODERN;

type Rgb = [number, number, number];

function hslKeRgb(h: number, s: number, l: number): Rgb {
  const sa = s / 100;
  const li = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sa * Math.min(li, 1 - li);
  const f = (n: number) => li - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

function rgbKeHsl([r0, g0, b0]: Rgb): Rgb {
  const r = r0 / 255;
  const g = g0 / 255;
  const b = b0 / 255;
  const maks = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (maks + min) / 2;
  if (maks !== min) {
    const d = maks - min;
    s = l > 0.5 ? d / (2 - maks - min) : d / (maks + min);
    h = maks === r ? (g - b) / d + (g < b ? 6 : 0) : maks === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

function uraiWarna(c: string): { rgb: Rgb; a: number } | null {
  let m = c.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    let x = m[1];
    if (x.length < 6) x = x.split("").map((z) => z + z).join("");
    return { rgb: [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)) as Rgb, a: 1 };
  }
  m = c.match(/^(rgba?|hsla?)\(([^)]+)\)$/i);
  if (!m) return null;
  const p = m[2].split(/[ ,/]+/).filter(Boolean).map(parseFloat);
  const rgb = m[1].toLowerCase().startsWith("hsl") ? hslKeRgb(p[0], p[1], p[2]) : ([p[0], p[1], p[2]] as Rgb);
  return { rgb, a: p[3] ?? 1 };
}

/** Turunkan saturasi satu warna; jalan kuning/oranye dijadikan abu-abu terang agar tidak bentrok dengan status. */
function redamWarna(c: string, jalan: boolean, faktor: number): string {
  const w = uraiWarna(c);
  if (!w) return c;
  const [h, s0, l0] = rgbKeHsl(w.rgb);
  let s = s0 * faktor;
  let l = l0;
  if (jalan && h > 25 && h < 65 && s0 > 40) {
    s = 6;
    l = Math.max(l0, 93);
  }
  const [r, g, b] = hslKeRgb(h, s, l).map(Math.round);
  return `rgba(${r},${g},${b},${w.a})`;
}

function redamNilai(v: unknown, jalan: boolean, faktor: number): unknown {
  if (typeof v === "string") return redamWarna(v, jalan, faktor);
  if (Array.isArray(v)) return v.map((x) => redamNilai(x, jalan, faktor));
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, redamNilai(x, jalan, faktor)]));
  }
  return v;
}

/**
 * `transformStyle` MapLibre: meredam semua warna basemap Liberty (±32% saturasi). Air tetap biru (70%) dan
 * taman hijau pucat (45%) sebagai patokan orientasi; jalan kuning jadi abu-abu. Titik status aplikasi
 * ditambahkan setelahnya sehingga tidak ikut diredam dan tetap paling menonjol.
 */
export function lembutkanGayaPeta(_lama: unknown, baru: StyleSpecification): StyleSpecification {
  for (const l of baru.layers) {
    if (!("paint" in l) || !l.paint) continue;
    const sumber = "source-layer" in l ? (l["source-layer"] ?? "") : "";
    const jalan = sumber === "transportation";
    const faktor = /water/.test(sumber) ? 0.7 : /park|landcover/.test(sumber) ? 0.45 : 0.32;
    const paint = l.paint as Record<string, unknown>;
    for (const k of Object.keys(paint)) {
      if (k.includes("color")) paint[k] = redamNilai(paint[k], jalan, faktor);
    }
  }
  return baru;
}

/** Pasang basemap warna lembut pada peta yang dibuat tanpa `style`. */
export function pasangGayaPetaLembut(p: PetaMapLibre): void {
  p.setStyle(STYLE_PETA_LEMBUT, { transformStyle: (lama, baru) => lembutkanGayaPeta(lama, baru as StyleSpecification) });
}
