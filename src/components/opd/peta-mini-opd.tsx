"use client";

import { pasangGayaPetaLembut } from "@/lib/peta-style";
import * as React from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as PetaMapLibre } from "maplibre-gl";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { pasangLokasiPenting, useLokasiPenting } from "@/components/admin/lokasi-penting-peta";

export type TitikMiniOpd = {
  id: string;
  lat: number;
  lng: number;
  skor: number;
  urutan?: number;
};

const PUSAT_SEMARANG: [number, number] = [110.4203, -6.9932];

function warnaSkor(skor: number, tingkatDari: (skor: number) => TingkatPrioritas): string {
  const t = tingkatDari(skor);
  if (t === "kritis") return "#B91C1C";
  if (t === "tinggi") return "#9A3412";
  if (t === "sedang") return "#1D4ED8";
  return "#475569";
}

/** Peta ringkas sebaran tugas aktif untuk kartu "Peta tugas" di Beranda Operator OPD (Figma 01). */
export function PetaMiniOpd({
  titik,
  onPilih,
  className = "h-[168px]",
}: {
  titik: TitikMiniOpd[];
  onPilih?: (id: string) => void;
  className?: string;
}) {
  const tingkatDari = useTingkatPrioritas();
  const wadah = React.useRef<HTMLDivElement>(null);
  const petaRef = React.useRef<PetaMapLibre | null>(null);
  const onPilihRef = React.useRef(onPilih);
  const lokasi = useLokasiPenting();

  React.useEffect(() => {
    onPilihRef.current = onPilih;
  });

  React.useEffect(() => {
    let batal = false;
    const markers: { remove: () => void }[] = [];
    import("maplibre-gl")
      .then((maplibregl) => {
        if (batal || !wadah.current) return;
        maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        const pusat: [number, number] =
          titik.length > 0 ? [titik[0].lng, titik[0].lat] : PUSAT_SEMARANG;
        const p = new maplibregl.Map({
          container: wadah.current,
          center: pusat,
          zoom: titik.length === 1 ? 14 : 11.4,
          attributionControl: false,
          dragRotate: false,
        });
        pasangGayaPetaLembut(p);
        petaRef.current = p;

        p.on("load", () => {
          if (batal) return;
          // Fasilitas umum (sekolah, RS, dst.) sebagai titik kecil di bawah marker tugas.
          if (lokasi.length > 0) pasangLokasiPenting(p, maplibregl, lokasi)(true);
          titik.slice(0, 12).forEach((t, idx) => {
            const el = document.createElement("button");
            el.type = "button";
            const bernomor = t.urutan !== undefined;
            el.style.cssText = bernomor
              ? `width:24px;height:24px;border-radius:999px;background:${warnaSkor(t.skor, tingkatDari)};color:#fff;font:700 11px/1 var(--font-inter),sans-serif;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,.28);cursor:pointer;display:flex;align-items:center;justify-content:center;`
              : `width:13px;height:13px;border-radius:999px;background:${warnaSkor(t.skor, tingkatDari)};border:2px solid #fff;box-shadow:0 1px 4px rgba(15,23,42,.25);cursor:pointer;`;
            if (bernomor) el.textContent = String(t.urutan);
            if (bernomor) el.style.zIndex = String(100 - (t.urutan ?? 0));
            el.setAttribute("aria-label", bernomor ? `Tugas urutan ${t.urutan}` : `Tugas lain ${idx + 1}`);
            el.addEventListener("click", () => onPilihRef.current?.(t.id));
            const mk = new maplibregl.Marker({ element: el }).setLngLat([t.lng, t.lat]).addTo(p);
            markers.push(mk);
          });

          if (titik.length >= 2) {
            const lngs = titik.map((t) => t.lng);
            const lats = titik.map((t) => t.lat);
            p.fitBounds(
              [
                [Math.min(...lngs), Math.min(...lats)],
                [Math.max(...lngs), Math.max(...lats)],
              ],
              { padding: { top: 26, bottom: 26, left: 26, right: 26 }, maxZoom: 14, duration: 0 },
            );
          }
        });
      })
      .catch(() => {});

    return () => {
      batal = true;
      markers.forEach((m) => m.remove());
      petaRef.current?.remove();
      petaRef.current = null;
    };
  }, [titik, tingkatDari, lokasi]);

  return (
    <div className={`relative w-full overflow-hidden rounded-control border border-border bg-[#EAF0F7] ${className}`}>
      <div ref={wadah} style={{ position: "absolute", inset: 0 }} role="region" aria-label="Pratinjau peta tugas aktif" />
    </div>
  );
}
