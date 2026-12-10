"use client";

import { pasangGayaPetaLembut } from "@/lib/peta-style";
import { kunciIkonLokasi, namaGambar, siapkanIkonLokasi } from "./lokasi-penting-peta";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import * as React from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as PetaMapLibre, GeoJSONSource } from "maplibre-gl";

const PUSAT_SEMARANG: [number, number] = [110.4203, -6.9932];

export type WilayahPeta = { id: string; nama: string; geojson: string | null; tercakup: boolean };
export type TitikPeta = { id: string; nama: string; lat: number; lng: number; radiusM: number; warna: string; jenis?: LokasiPeta["jenis"] };

/** Poligon lingkaran berjari-jari `radiusM` meter (48 titik). */
function lingkaran(t: TitikPeta) {
  const titik: [number, number][] = [];
  const dLat = t.radiusM / 111_320;
  const dLng = t.radiusM / (111_320 * Math.cos((t.lat * Math.PI) / 180));
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    titik.push([t.lng + dLng * Math.cos(a), t.lat + dLat * Math.sin(a)]);
  }
  return {
    type: "Feature" as const,
    properties: { id: t.id, warna: t.warna },
    geometry: { type: "Polygon" as const, coordinates: [titik] },
  };
}

function keData(wilayah: WilayahPeta[], titik: TitikPeta[]) {
  return {
    wilayah: {
      type: "FeatureCollection" as const,
      features: wilayah.flatMap((w) =>
        w.geojson
          ? [{ type: "Feature" as const, properties: { id: w.id, nama: w.nama, tercakup: w.tercakup }, geometry: JSON.parse(w.geojson) }]
          : [],
      ),
    },
    radius: { type: "FeatureCollection" as const, features: titik.map(lingkaran) },
    titik: {
      type: "FeatureCollection" as const,
      features: titik.map((t) => ({
        type: "Feature" as const,
        properties: { id: t.id, nama: t.nama, warna: t.warna, ikon: t.jenis ? namaGambar(t.jenis, kunciIkonLokasi({ jenis: t.jenis, nama: t.nama })) : "" },
        geometry: { type: "Point" as const, coordinates: [t.lng, t.lat] },
      })),
    },
  };
}

/**
 * Peta ringkas untuk Pengaturan: batas kecamatan (hijau = tercakup OPD, merah = belum)
 * dan/atau titik lokasi penting beserta lingkaran radius pengaruhnya.
 */
export function PetaPengaturan({
  wilayah = [],
  titik = [],
  dipilih,
  onPilih,
  className,
}: {
  wilayah?: WilayahPeta[];
  titik?: TitikPeta[];
  dipilih?: string | null;
  onPilih?: (id: string) => void;
  className?: string;
}) {
  const wadah = React.useRef<HTMLDivElement>(null);
  const peta = React.useRef<PetaMapLibre | null>(null);
  const [siap, setSiap] = React.useState(false);
  const [galat, setGalat] = React.useState(false);
  const data = React.useMemo(() => keData(wilayah, titik), [wilayah, titik]);
  const dataAwal = React.useRef(data);
  const titikAwal = React.useRef(titik);
  const onPilihRef = React.useRef(onPilih);
  React.useEffect(() => {
    onPilihRef.current = onPilih;
  });

  React.useEffect(() => {
    let batal = false;
    import("maplibre-gl")
      .then((maplibregl) => {
        if (batal || !wadah.current) return;
        maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        const p = new maplibregl.Map({
          container: wadah.current,
          center: PUSAT_SEMARANG,
          zoom: 10.6,
          attributionControl: { compact: true },
          cooperativeGestures: true,
        });
        pasangGayaPetaLembut(p);
        peta.current = p;
        p.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
        p.on("error", () => {
          if (!p.loaded()) setGalat(true);
        });
        p.on("load", () => {
          const d = dataAwal.current;
          p.addSource("wilayah", { type: "geojson", data: d.wilayah, generateId: true });
          p.addSource("radius", { type: "geojson", data: d.radius });
          p.addSource("titik", { type: "geojson", data: d.titik });
          p.addLayer({
            id: "wilayah-isi",
            type: "fill",
            source: "wilayah",
            paint: {
              "fill-color": ["case", ["get", "tercakup"], "#16A34A", "#DC2626"],
              "fill-opacity": ["case", ["boolean", ["feature-state", "pilih"], false], 0.32, 0.12],
            },
          });
          p.addLayer({
            id: "wilayah-garis",
            type: "line",
            source: "wilayah",
            paint: { "line-color": ["case", ["get", "tercakup"], "#15803D", "#B91C1C"], "line-width": 1.2, "line-opacity": 0.7 },
          });
          p.addLayer({
            id: "radius-isi",
            type: "fill",
            source: "radius",
            paint: { "fill-color": ["get", "warna"], "fill-opacity": 0.14 },
          });
          p.addLayer({
            id: "radius-garis",
            type: "line",
            source: "radius",
            paint: { "line-color": ["get", "warna"], "line-width": 1, "line-dasharray": [2, 2] },
          });
          p.addLayer({
            id: "titik",
            type: "circle",
            source: "titik",
            paint: { "circle-color": ["get", "warna"], "circle-radius": 5.5, "circle-stroke-width": 2, "circle-stroke-color": "#FFFFFF" },
          });
          // Lokasi penting: ikon jenis (sama dengan peta admin lain) menggantikan titik bulat.
          const berIkon = d.titik.features.filter((x) => x.properties.ikon);
          if (berIkon.length > 0) {
            void siapkanIkonLokasi(
              p,
              titikAwal.current.filter((t) => t.jenis).map((t) => ({ jenis: t.jenis!, nama: t.nama })),
            ).then(() => {
              if (!p.getStyle() || p.getLayer("titik-ikon")) return;
              p.addLayer({
                id: "titik-ikon",
                type: "symbol",
                source: "titik",
                filter: ["!=", ["get", "ikon"], ""],
                layout: { "icon-image": ["get", "ikon"], "icon-size": 0.8, "icon-allow-overlap": true },
              });
              p.setFilter("titik", ["==", ["get", "ikon"], ""]);
              p.on("click", "titik-ikon", (e) => {
                const id = e.features?.[0]?.properties?.id as string | undefined;
                if (id) onPilihRef.current?.(id);
              });
              p.on("mouseenter", "titik-ikon", () => (p.getCanvas().style.cursor = onPilihRef.current ? "pointer" : ""));
              p.on("mouseleave", "titik-ikon", () => (p.getCanvas().style.cursor = ""));
            });
          }
          for (const lapis of ["wilayah-isi", "titik"]) {
            p.on("click", lapis, (e) => {
              const id = e.features?.[0]?.properties?.id as string | undefined;
              if (id) onPilihRef.current?.(id);
            });
            p.on("mouseenter", lapis, () => (p.getCanvas().style.cursor = onPilihRef.current ? "pointer" : ""));
            p.on("mouseleave", lapis, () => (p.getCanvas().style.cursor = ""));
          }
          setSiap(true);
        });
      })
      .catch(() => setGalat(true));
    return () => {
      batal = true;
      peta.current?.remove();
      peta.current = null;
    };
  }, []);

  // Data berubah (filter/hasil simpan) → perbarui sumber tanpa membuat ulang peta.
  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p) return;
    (p.getSource("wilayah") as GeoJSONSource | undefined)?.setData(data.wilayah);
    (p.getSource("radius") as GeoJSONSource | undefined)?.setData(data.radius);
    (p.getSource("titik") as GeoJSONSource | undefined)?.setData(data.titik);
  }, [data, siap]);

  // Sorot wilayah terpilih lewat feature-state.
  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p) return;
    p.removeFeatureState({ source: "wilayah" });
    const f = data.wilayah.features.findIndex((w) => w.properties.id === dipilih);
    if (f >= 0) p.setFeatureState({ source: "wilayah", id: f }, { pilih: true });
  }, [dipilih, data, siap]);

  return (
    <div className={className} style={{ position: "relative" }}>
      <div ref={wadah} style={{ position: "absolute", inset: 0 }} className="h-full w-full overflow-hidden rounded-control" aria-label="Peta" role="region" />
      {!siap && !galat && <div className="absolute inset-0 animate-pulse rounded-control bg-subtle" aria-hidden="true" />}
      {galat && (
        <div className="absolute inset-0 grid place-items-center rounded-control bg-subtle text-[13px] text-fg-muted">
          Peta gagal dimuat. Periksa koneksi internet.
        </div>
      )}
    </div>
  );
}
