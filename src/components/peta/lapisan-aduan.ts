import type { Map as PetaMaplibre } from "maplibre-gl";
import type { TingkatPrioritas } from "@/domain/prioritas";
import type { StatusAduan } from "@/domain/status";
import { WARNA_URGENSI, ZOOM_IKON_STATUS, adalahBelumTerverifikasi } from "@/lib/peta-urgensi";
import { daftarkanIkonStatus } from "./ikon-status-peta";

/**
 * Satu-satunya cara menggambar titik aduan di peta MapLibre untuk SEMUA peran.
 * Warna = urgensi, cincin putih = belum terverifikasi, ikon status saat diperbesar,
 * klaster berwarna urgensi tertinggi (ukuran & angka = banyaknya), riak + pantul saat dipilih.
 */

export const NILAI_URGENSI: Record<TingkatPrioritas, number> = { rendah: 0, sedang: 1, tinggi: 2, kritis: 3 };

export function propertiTitikAduan(a: { status: StatusAduan; tingkat: TingkatPrioritas; laporan?: number | null }) {
  return {
    warna: WARNA_URGENSI[a.tingkat],
    tingkat: a.tingkat,
    urg: NILAI_URGENSI[a.tingkat],
    status: a.status,
    belum: adalahBelumTerverifikasi(a.status),
    laporan: Math.max(1, a.laporan ?? 1),
  };
}

/** Properti klaster yang wajib dipasang di sumber GeoJSON ber-`cluster: true`. */
export const PROPERTI_KLASTER = { laporan: ["+", ["get", "laporan"]], urg: ["max", ["get", "urg"]] };

const WARNA_KLASTER = [
  "match",
  ["get", "urg"],
  3,
  WARNA_URGENSI.kritis,
  2,
  WARNA_URGENSI.tinggi,
  1,
  WARNA_URGENSI.sedang,
  WARNA_URGENSI.rendah,
];
const JARI_KLASTER = ["interpolate", ["linear"], ["get", "laporan"], 2, 15, 8, 20, 20, 26, 40, 32];
const PEMBESAR_HOVER = ["case", ["boolean", ["feature-state", "hover"], false], 1.3, 1];

function jariTitik(kunci: string, dipilih: string | null, ekstra = 3): unknown {
  const dasar = ["interpolate", ["linear"], ["get", "laporan"], 1, 7, 4, 10];
  const tambah = dipilih ? ["case", ["==", ["get", kunci], dipilih], ekstra, 0] : 0;
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    ZOOM_IKON_STATUS - 0.6,
    ["*", ["+", dasar, tambah], PEMBESAR_HOVER],
    ZOOM_IKON_STATUS + 0.4,
    ["*", ["+", ["+", dasar, 5], tambah], PEMBESAR_HOVER],
  ];
}

function tebalTepi(kunci: string, dipilih: string | null): unknown {
  const biasa = ["case", ["get", "belum"], 3, 2];
  return dipilih ? ["case", ["==", ["get", kunci], dipilih], 3.5, biasa] : biasa;
}

/**
 * Pasang lapisan: `klaster-halo` (jangkar urutan, tak terlihat), `klaster`, `klaster-angka`,
 * `titik-area` (riak sorotan), `titik`, `titik-ikon`. `kunci` = properti id unik fitur ("kode"/"id").
 */
export function pasangLapisanAduan(p: PetaMaplibre, sumber: string, kunci: string): void {
  p.addLayer({
    id: "klaster-halo",
    type: "circle",
    source: sumber,
    filter: ["has", "point_count"],
    paint: { "circle-opacity": 0, "circle-radius": JARI_KLASTER as never },
  });
  p.addLayer({
    id: "klaster",
    type: "circle",
    source: sumber,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": WARNA_KLASTER as never,
      "circle-opacity": 0.95,
      "circle-radius": JARI_KLASTER as never,
      "circle-stroke-width": 2,
      "circle-stroke-color": "#FFFFFF",
    },
  });
  p.addLayer({
    id: "klaster-angka",
    type: "symbol",
    source: sumber,
    filter: ["has", "point_count"],
    layout: {
      "text-field": ["to-string", ["get", "laporan"]],
      "text-size": 13,
      "text-font": ["Noto Sans Bold"],
      "text-allow-overlap": true,
    },
    paint: { "text-color": "#FFFFFF", "text-halo-color": "rgba(0,0,0,0.2)", "text-halo-width": 0.6 },
  });
  p.addLayer({
    id: "titik-area",
    type: "circle",
    source: sumber,
    filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-color": ["get", "warna"],
      "circle-opacity": 0,
      "circle-radius": 18,
      "circle-opacity-transition": { duration: 0 },
      "circle-radius-transition": { duration: 0 },
    },
  });
  p.addLayer({
    id: "titik",
    type: "circle",
    source: sumber,
    filter: ["!", ["has", "point_count"]],
    paint: {
      // Belum terverifikasi: isi putih solid + tepi warna urgensi. Lainnya: isi warna urgensi + tepi putih.
      "circle-color": ["case", ["get", "belum"], "#FFFFFF", ["get", "warna"]] as never,
      "circle-radius": jariTitik(kunci, null) as never,
      "circle-radius-transition": { duration: 180 },
      "circle-stroke-width": tebalTepi(kunci, null) as never,
      "circle-stroke-color": ["case", ["get", "belum"], ["get", "warna"], "#FFFFFF"] as never,
    },
  });
  p.addLayer({
    id: "titik-ikon",
    type: "symbol",
    source: sumber,
    filter: ["!", ["has", "point_count"]],
    minzoom: ZOOM_IKON_STATUS - 0.4,
    layout: {
      "icon-image": ["concat", "st-", ["get", "status"], "-", ["case", ["get", "belum"], ["get", "tingkat"], "putih"]] as never,
      "icon-size": ["interpolate", ["linear"], ["get", "laporan"], 1, 0.62, 4, 0.78] as never,
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
    paint: {
      "icon-opacity": ["interpolate", ["linear"], ["zoom"], ZOOM_IKON_STATUS - 0.4, 0, ZOOM_IKON_STATUS + 0.2, 1] as never,
    },
  });
  void daftarkanIkonStatus(p);
}

/**
 * Sorot titik terpilih: pantul (membesar lewat lalu kembali) + riak cincin menyebar & memudar.
 * Mengembalikan fungsi pembersih (panggil di cleanup effect).
 */
export function sorotTitikAduan(p: PetaMaplibre, kunci: string, dipilih: string | null): () => void {
  if (!p.getLayer("titik")) return () => {};
  const kurangiGerak = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cocok = ["==", ["get", kunci], dipilih ?? ""];
  let raf = 0;
  let pewaktu = 0;

  p.setPaintProperty("titik", "circle-stroke-width", tebalTepi(kunci, dipilih) as never);
  if (!dipilih) {
    p.setPaintProperty("titik-area", "circle-opacity", 0);
    p.setPaintProperty("titik", "circle-radius", jariTitik(kunci, null) as never);
    return () => {};
  }
  if (kurangiGerak) {
    p.setPaintProperty("titik-area", "circle-radius", 18);
    p.setPaintProperty("titik-area", "circle-opacity", ["case", cocok, 0.2, 0] as never);
    p.setPaintProperty("titik", "circle-radius", jariTitik(kunci, dipilih) as never);
    return () => {};
  }
  p.setPaintProperty("titik", "circle-radius", jariTitik(kunci, dipilih, 6) as never);
  pewaktu = window.setTimeout(() => {
    if (p.getLayer("titik")) p.setPaintProperty("titik", "circle-radius", jariTitik(kunci, dipilih) as never);
  }, 190);
  const mulai = performance.now();
  const langkah = (kini: number) => {
    if (!p.getLayer("titik-area")) return;
    const t = Math.min(1, (kini - mulai) / 720);
    const keluar = 1 - Math.pow(1 - t, 3);
    p.setPaintProperty("titik-area", "circle-radius", t < 1 ? 9 + keluar * 24 : 18);
    p.setPaintProperty("titik-area", "circle-opacity", ["case", cocok, t < 1 ? 0.4 * (1 - t) : 0.18, 0] as never);
    if (t < 1) raf = requestAnimationFrame(langkah);
  };
  raf = requestAnimationFrame(langkah);
  return () => {
    cancelAnimationFrame(raf);
    window.clearTimeout(pewaktu);
  };
}
