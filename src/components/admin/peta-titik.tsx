"use client";

import * as React from "react";
import "maplibre-gl/dist/maplibre-gl.css";

/** Poligon lingkaran (64 titik) berjari-jari `radiusM` meter di sekitar titik, untuk radius gabung. */
function lingkaran(lat: number, lng: number, radiusM: number) {
  const titik: [number, number][] = [];
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    titik.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [titik] } };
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
}: {
  lat: number;
  lng: number;
  radiusM?: number;
  labelRadius?: string;
}) {
  const wadah = React.useRef<HTMLDivElement>(null);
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
          style: "https://tiles.openfreemap.org/styles/positron",
          center: [lng, lat],
          zoom: 17,
          attributionControl: { compact: true },
        });
        peta = p;
        p.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
        p.on("load", () => {
          termuat = true;
          p.addSource("radius", { type: "geojson", data: lingkaran(lat, lng, radiusM) });
          p.addLayer({ id: "radius-isi", type: "fill", source: "radius", paint: { "fill-color": "#B91C1C", "fill-opacity": 0.12 } });
          p.addLayer({
            id: "radius-garis",
            type: "line",
            source: "radius",
            paint: { "line-color": "#B91C1C", "line-width": 1.5, "line-dasharray": [2, 2] },
          });
          const el = document.createElement("span");
          el.className = "block h-4 w-4 rounded-full border-[3px] border-white bg-[#B91C1C] shadow-[0_0_0_4px_rgb(185_28_28/0.25)]";
          new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(p);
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
  }, [lat, lng, radiusM]);

  const teksRadius = labelRadius ?? `Radius gabung ${radiusM} m`;

  return (
    <div className="relative h-full min-h-[220px] w-full overflow-hidden rounded-card border border-border bg-[#EAF0F7]">
      <div ref={wadah} className="h-full min-h-[220px] w-full" aria-label={`Peta lokasi, ${teksRadius}`} role="img" />
      <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-card/90 px-2.5 py-1 text-[12px] font-medium text-fg-muted-strong shadow-sm">
        {teksRadius}
      </span>
      {galat && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-[13px] text-fg-muted">
          Peta tidak dapat dimuat. Koordinat: {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>
      )}
    </div>
  );
}
