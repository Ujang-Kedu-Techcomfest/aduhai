"use client";

import { pasangGayaPetaLembut } from "@/lib/peta-style";
import * as React from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as PetaMapLibre, Marker } from "maplibre-gl";

const PUSAT_SEMARANG: [number, number] = [110.4203, -6.9932];

/** Poligon lingkaran (64 titik) berjari-jari `radiusM` meter di sekitar [lng, lat]. */
function lingkaran(lng: number, lat: number, radiusM: number) {
  const titik: [number, number][] = [];
  const dLat = radiusM / 111_320;
  const dLng = radiusM / (111_320 * Math.max(Math.cos((lat * Math.PI) / 180), 0.1));
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    titik.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [titik] } };
}

const KOSONG = { type: "FeatureCollection" as const, features: [] };

/**
 * Peta untuk memilih titik lokasi penting: klik peta atau geser pin untuk mengisi koordinat,
 * dengan pratinjau lingkaran radius pengaruh. `lat`/`lng` null = belum ada titik.
 */
export function PetaPemilihTitik({
  lat,
  lng,
  radiusM,
  warna = "#0F2C59",
  onPilih,
  kelasTinggi = "h-[240px]",
}: {
  /** Tinggi peta (kelas Tailwind); bawaan 240px untuk dialog. */
  kelasTinggi?: string;
  lat: number | null;
  lng: number | null;
  radiusM: number;
  warna?: string;
  onPilih: (lat: number, lng: number) => void;
}) {
  const wadah = React.useRef<HTMLDivElement>(null);
  const peta = React.useRef<PetaMapLibre | null>(null);
  const pin = React.useRef<Marker | null>(null);
  const modul = React.useRef<typeof import("maplibre-gl") | null>(null);
  const panggil = React.useRef(onPilih);
  const awal = React.useRef({ lat, lng, warna });
  const warnaPin = React.useRef(warna);
  const [siap, setSiap] = React.useState(false);
  const [galat, setGalat] = React.useState(false);

  React.useEffect(() => {
    panggil.current = onPilih;
  });

  React.useEffect(() => {
    let batal = false;
    import("maplibre-gl")
      .then((ml) => {
        if (batal || !wadah.current) return;
        ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        modul.current = ml;
        const a = awal.current;
        const ada = a.lat !== null && a.lng !== null;
        const p = new ml.Map({
          container: wadah.current,
          center: ada ? [a.lng!, a.lat!] : PUSAT_SEMARANG,
          zoom: ada ? 15 : 11.3,
          attributionControl: { compact: true },
        });
        pasangGayaPetaLembut(p);
        peta.current = p;
        p.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        const amati = new ResizeObserver(() => p.resize());
        amati.observe(wadah.current);
        p.once("remove", () => amati.disconnect());
        p.getCanvas().style.cursor = "crosshair";
        p.on("load", () => {
          p.addSource("radius", { type: "geojson", data: KOSONG });
          p.addLayer({ id: "radius-isi", type: "fill", source: "radius", paint: { "fill-color": a.warna, "fill-opacity": 0.12 } });
          p.addLayer({ id: "radius-garis", type: "line", source: "radius", paint: { "line-color": a.warna, "line-width": 1.5, "line-dasharray": [2, 2] } });
          setSiap(true);
        });
        p.on("click", (e) => panggil.current(Number(e.lngLat.lat.toFixed(6)), Number(e.lngLat.lng.toFixed(6))));
        p.on("error", () => {
          if (!p.loaded()) setGalat(true);
        });
      })
      .catch(() => setGalat(true));
    return () => {
      batal = true;
      peta.current?.remove();
      peta.current = null;
      pin.current = null;
    };
  }, []);

  // Koordinat/radius berubah (dari klik, geser pin, atau isian angka): perbarui pin & lingkaran.
  React.useEffect(() => {
    const p = peta.current;
    const ml = modul.current;
    if (!siap || !p || !ml) return;
    const sumber = p.getSource("radius") as GeoJSONSource | undefined;
    // Jenis lokasi diganti: warnai ulang lingkaran dan buat ulang pin dengan warna baru.
    p.setPaintProperty("radius-isi", "fill-color", warna);
    p.setPaintProperty("radius-garis", "line-color", warna);
    if (warnaPin.current !== warna) {
      pin.current?.remove();
      pin.current = null;
      warnaPin.current = warna;
    }
    const sah = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    if (!sah) {
      pin.current?.remove();
      pin.current = null;
      sumber?.setData(KOSONG);
      return;
    }
    if (!pin.current) {
      const m = new ml.Marker({ color: warna, draggable: true }).setLngLat([lng, lat]).addTo(p);
      m.on("dragend", () => {
        const t = m.getLngLat();
        panggil.current(Number(t.lat.toFixed(6)), Number(t.lng.toFixed(6)));
      });
      pin.current = m;
    } else {
      pin.current.setLngLat([lng, lat]);
    }
    sumber?.setData(lingkaran(lng, lat, Math.max(radiusM, 0)));
    if (!p.getBounds().contains([lng, lat])) p.easeTo({ center: [lng, lat], duration: 400 });
  }, [lat, lng, radiusM, siap, warna]);

  return (
    <div className={`relative ${kelasTinggi} w-full overflow-hidden rounded-control border border-border bg-[#EAF0F7]`}>
      <div ref={wadah} style={{ position: "absolute", inset: 0 }} className="h-full w-full" role="region" aria-label="Peta pemilih titik lokasi" />
      {galat && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-[13.5px] text-fg-muted">
          Peta tidak dapat dimuat. Isi lintang dan bujur secara manual.
        </p>
      )}
    </div>
  );
}
