"use client";

import { pasangGayaPetaLembut } from "@/lib/peta-style";
import * as React from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  TombolLokasiPenting,
  pasangLokasiPenting,
  useLokasiPenting,
} from "./lokasi-penting-peta";

/** Poligon lingkaran (64 titik) berjari-jari `radiusM` meter di sekitar titik, untuk radius gabung. */
function lingkaran(lat: number, lng: number, radiusM: number) {
  const titik: [number, number][] = [];
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    titik.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "Polygon" as const, coordinates: [titik] },
  };
}

/**
 * Peta OpenFreeMap (MapLibre) dengan titik laporan dan lingkaran radius gabung.
 * Dimuat di browser saja (MapLibre butuh WebGL).
 */
export function PetaTitik({
  lat,
  lng,
  radiusM = 20,
  labelRadius,
  titikPendukung = [],
  titikPetugas,
  zoomAwal = 17,
}: {
  /** Zoom awal; 17 = sangat dekat (admin), lebih kecil agar jalan sekitar terlihat. */
  zoomAwal?: number;
  lat: number;
  lng: number;
  radiusM?: number;
  labelRadius?: string;
  /** Titik laporan pendukung (biru); `aktif` = laporan yang sedang dibuka, ditonjolkan. Titik utama tetap merah. */
  titikPendukung?: {
    lat: number;
    lng: number;
    label: string;
    aktif?: boolean;
  }[];
  /** Lokasi GPS saat petugas memotret bukti perbaikan (hijau). */
  titikPetugas?: { lat: number; lng: number; akurasiM?: number | null } | null;
}) {
  const kunciPetugas = titikPetugas
    ? `${titikPetugas.lat},${titikPetugas.lng},${titikPetugas.akurasiM ?? ""}`
    : "";
  const kunciPendukung = JSON.stringify(titikPendukung);
  const wadah = React.useRef<HTMLDivElement>(null);
  const lokasi = useLokasiPenting();
  const aturLokasi = React.useRef<(tampil: boolean) => void>(() => {});
  const [tampilLokasi, setTampilLokasi] = React.useState(true);
  const tampilRef = React.useRef(tampilLokasi);
  React.useEffect(() => {
    tampilRef.current = tampilLokasi;
    aturLokasi.current(tampilLokasi);
  }, [tampilLokasi]);
  const [galat, setGalat] = React.useState(false);

  React.useEffect(() => {
    let peta: import("maplibre-gl").Map | null = null;
    let batal = false;
    import("maplibre-gl")
      .then((maplibregl) => {
        if (batal || !wadah.current) return;
        // Worker disajikan dari public/ (Turbopack tidak membundel worker MapLibre).
        // Salinan dari node_modules/maplibre-gl/dist; perbarui bila versi maplibre-gl naik.
        maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        let termuat = false;
        const p = new maplibregl.Map({
          container: wadah.current,
          center: [lng, lat],
          zoom: zoomAwal,
          attributionControl: { compact: true },
        });
        pasangGayaPetaLembut(p);
        peta = p;
        p.addControl(
          new maplibregl.NavigationControl({ showCompass: false }),
          "top-right",
        );
        p.on("load", () => {
          termuat = true;
          // Atribusi ringkas (ikon ⓘ) sejak awal agar tidak menutupi peta kecil.
          p.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
          aturLokasi.current = pasangLokasiPenting(p, maplibregl, lokasi);
          aturLokasi.current(tampilRef.current);
          p.addSource("radius", {
            type: "geojson",
            data: lingkaran(lat, lng, radiusM),
          });
          p.addLayer({
            id: "radius-isi",
            type: "fill",
            source: "radius",
            paint: { "fill-color": "#B91C1C", "fill-opacity": 0.12 },
          });
          p.addLayer({
            id: "radius-garis",
            type: "line",
            source: "radius",
            paint: {
              "line-color": "#B91C1C",
              "line-width": 1.5,
              "line-dasharray": [2, 2],
            },
          });
          const el = document.createElement("span");
          el.className =
            "block h-4 w-4 rounded-full border-[3px] border-white bg-[#B91C1C] shadow-[0_0_0_4px_rgb(185_28_28/0.25)]";
          el.title = "Lokasi aduan utama";
          const daftar = JSON.parse(kunciPendukung) as {
            lat: number;
            lng: number;
            label: string;
            aktif?: boolean;
          }[];
          const terpasang: { lat: number; lng: number }[] = [{ lat, lng }];
          for (const t of daftar) {
            // Titik yang nyaris sama (< 2 m) digeser beberapa piksel supaya tidak saling menutupi.
            const tumpuk = terpasang.filter((x) => Math.hypot(x.lat - t.lat, x.lng - t.lng) * 111_320 < 2).length;
            terpasang.push(t);
            const m = document.createElement("span");
            m.title = t.label;
            m.className = t.aktif
              ? "block h-4 w-4 rounded-full border-[3px] border-white bg-[#1D4ED8] shadow-[0_0_0_5px_rgb(29_78_216/0.3)]"
              : "block h-3 w-3 rounded-full border-2 border-white bg-[#1D4ED8] shadow-[0_1px_3px_rgb(0_0_0/0.3)]";
            new maplibregl.Marker({ element: m, offset: [tumpuk * 15, 0] })
              .setLngLat([t.lng, t.lat])
              .addTo(p);
          }
          if (kunciPetugas) {
            const [pLat, pLng, pAk] = kunciPetugas.split(",");
            const ptg: [number, number] = [Number(pLng), Number(pLat)];
            if (pAk) {
              p.addSource("akurasi", {
                type: "geojson",
                data: lingkaran(ptg[1], ptg[0], Number(pAk)),
              });
              p.addLayer({
                id: "akurasi-isi",
                type: "fill",
                source: "akurasi",
                paint: { "fill-color": "#15803D", "fill-opacity": 0.1 },
              });
            }
            const m = document.createElement("span");
            m.title = "Lokasi petugas saat memotret bukti";
            m.className =
              "block h-4 w-4 rotate-45 rounded-[3px] border-[3px] border-white bg-[#15803D] shadow-[0_0_0_4px_rgb(21_128_61/0.25)]";
            new maplibregl.Marker({ element: m }).setLngLat(ptg).addTo(p);
            daftar.push({ lat: ptg[1], lng: ptg[0], label: "petugas" });
          }
          // Utama di atas pendukung.
          new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(p);
          if (daftar.length) {
            const b = new maplibregl.LngLatBounds([lng, lat], [lng, lat]);
            for (const t of daftar) b.extend([t.lng, t.lat]);
            p.fitBounds(b, { padding: 56, maxZoom: 18, duration: 0 });
          }
        });
        // Galat kecil (satu tile/ikon) tidak menggagalkan peta; tampilkan pesan hanya bila peta gagal dimuat.
        p.on("error", () => {
          if (!termuat) setGalat(true);
        });
      })
      .catch(() => setGalat(true));
    return () => {
      batal = true;
      peta?.remove();
    };
  }, [lat, lng, radiusM, kunciPendukung, kunciPetugas, lokasi, zoomAwal]);

  const teksRadius = labelRadius ?? `Radius gabung ${radiusM} m`;

  return (
    <div className="relative h-full min-h-[220px] w-full overflow-hidden rounded-card border border-border bg-[#EAF0F7]">
      <div
        ref={wadah}
        className="h-full min-h-[220px] w-full"
        aria-label={`Peta lokasi, ${teksRadius}`}
        role="img"
      />
      <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1.5 [&>*]:pointer-events-auto">
        {(titikPendukung.length > 0 || titikPetugas) && (
          <span className="pointer-events-none flex items-center gap-3 rounded-full bg-card/90 px-2.5 py-1 text-[11.5px] font-medium text-fg-muted-strong shadow-sm">
            <span className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full bg-[#B91C1C]"
                aria-hidden="true"
              />
              Utama
            </span>
            {titikPendukung.length > 0 && (
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8]"
                  aria-hidden="true"
                />
                Pendukung ({titikPendukung.length})
              </span>
            )}
            {titikPetugas && (
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#15803D]"
                  aria-hidden="true"
                />
                Petugas
              </span>
            )}
          </span>
        )}
        <TombolLokasiPenting
          jumlah={lokasi.length}
          tampil={tampilLokasi}
          onUbah={setTampilLokasi}
        />
      </div>
      {galat && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-[13px] text-fg-muted">
          Peta tidak dapat dimuat. Koordinat: {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>
      )}
    </div>
  );
}
