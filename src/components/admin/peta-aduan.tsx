"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as PetaMapLibre, GeoJSONSource, Popup as PopupMapLibre } from "maplibre-gl";
import type { AduanAdmin } from "@/server/dal/admin-daftar";
import { getTampilanStatus, type VarianStatus } from "@/lib/status-tampilan";

/** Warna titik = warna teks status (DESIGN.md §2.1). */
export const WARNA_VARIAN: Record<VarianStatus, string> = {
  menunggu: "#A16207",
  info: "#0F2C59",
  dikerjakan: "#1D4ED8",
  sukses: "#15803D",
  bahaya: "#B91C1C",
  eskalasi: "#7F1D1D",
};

const PUSAT_SEMARANG: [number, number] = [110.4203, -6.9932];

function keGeoJson(aduan: AduanAdmin[]) {
  return {
    type: "FeatureCollection" as const,
    features: aduan.map((a) => ({
      type: "Feature" as const,
      properties: { id: a.id, warna: WARNA_VARIAN[getTampilanStatus(a.status).varian] },
      geometry: { type: "Point" as const, coordinates: [a.titik.lng, a.titik.lat] },
    })),
  };
}

/**
 * Peta sebaran aduan (MapLibre + OpenFreeMap) dengan klaster.
 * `onAreaBerubah` dipanggil dengan id aduan yang terlihat setiap peta digeser/di-zoom,
 * supaya daftar di sebelah peta ikut sinkron.
 */
export function PetaAduan({
  aduan,
  dipilih,
  onPilih,
  onAreaBerubah,
  renderPopup,
  onTutupPopup,
  kelasTinggi = "min-h-[420px]",
}: {
  aduan: AduanAdmin[];
  dipilih: string | null;
  onPilih: (id: string) => void;
  onAreaBerubah: (idTerlihat: string[]) => void;
  /** Bila diisi, ringkasan aduan terpilih tampil sebagai popup yang menempel di titiknya. */
  renderPopup?: (a: AduanAdmin) => React.ReactNode;
  onTutupPopup?: () => void;
  /** Tinggi minimum peta; pakai "min-h-0" bila tinggi diatur pembungkus. */
  kelasTinggi?: string;
}) {
  const modul = React.useRef<typeof import("maplibre-gl") | null>(null);
  const popup = React.useRef<PopupMapLibre | null>(null);
  const [wadahPopup, setWadahPopup] = React.useState<HTMLDivElement | null>(null);
  const wadah = React.useRef<HTMLDivElement>(null);
  const peta = React.useRef<PetaMapLibre | null>(null);
  const [siap, setSiap] = React.useState(false);
  const [galat, setGalat] = React.useState(false);
  const data = React.useRef(aduan);
  const panggilan = React.useRef({ onPilih, onAreaBerubah, onTutupPopup });

  React.useEffect(() => {
    panggilan.current = { onPilih, onAreaBerubah, onTutupPopup };
  });

  React.useEffect(() => {
    data.current = aduan;
  }, [aduan]);

  // Inisialisasi sekali.
  React.useEffect(() => {
    let batal = false;
    import("maplibre-gl")
      .then((maplibregl) => {
        if (batal || !wadah.current) return;
        modul.current = maplibregl;
        maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        let termuat = false;
        const p = new maplibregl.Map({
          container: wadah.current,
          style: "https://tiles.openfreemap.org/styles/positron",
          center: PUSAT_SEMARANG,
          zoom: 11.3,
          attributionControl: { compact: true },
        });
        peta.current = p;
        // Ukuran wadah berubah (layout bergeser, sidebar diciutkan): sesuaikan kanvas agar tidak ada area abu-abu.
        const amati = new ResizeObserver(() => p.resize());
        amati.observe(wadah.current);
        p.once("remove", () => amati.disconnect());
        p.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

        const laporArea = () => {
          const b = p.getBounds();
          panggilan.current.onAreaBerubah(
            data.current.filter((a) => b.contains([a.titik.lng, a.titik.lat])).map((a) => a.id),
          );
        };

        p.on("load", () => {
          termuat = true;
          p.addSource("aduan", { type: "geojson", data: keGeoJson(data.current), cluster: true, clusterRadius: 42, clusterMaxZoom: 15 });
          p.addLayer({
            id: "klaster",
            type: "circle",
            source: "aduan",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": "#0F2C59",
              "circle-radius": ["step", ["get", "point_count"], 16, 5, 20, 15, 24],
              "circle-stroke-width": 6,
              "circle-stroke-color": "rgba(15,44,89,0.18)",
            },
          });
          p.addLayer({
            id: "klaster-angka",
            type: "symbol",
            source: "aduan",
            filter: ["has", "point_count"],
            layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 13, "text-font": ["Noto Sans Bold"] },
            paint: { "text-color": "#FFFFFF" },
          });
          p.addLayer({
            id: "titik",
            type: "circle",
            source: "aduan",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": ["get", "warna"],
              "circle-radius": 7,
              "circle-stroke-width": 2.5,
              "circle-stroke-color": "#FFFFFF",
            },
          });

          p.on("click", "klaster", async (e) => {
            const f = e.features?.[0];
            if (!f) return;
            const sumber = p.getSource("aduan") as GeoJSONSource;
            const zoom = await sumber.getClusterExpansionZoom(f.properties.cluster_id as number);
            p.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom, duration: 500 });
          });
          p.on("click", "titik", (e) => {
            const id = e.features?.[0]?.properties?.id as string | undefined;
            if (id) panggilan.current.onPilih(id);
          });
          for (const lapis of ["klaster", "titik"]) {
            p.on("mouseenter", lapis, () => (p.getCanvas().style.cursor = "pointer"));
            p.on("mouseleave", lapis, () => (p.getCanvas().style.cursor = ""));
          }
          p.on("moveend", laporArea);
          laporArea();
          setSiap(true);
        });
        p.on("error", () => {
          if (!termuat) setGalat(true);
        });
      })
      .catch(() => setGalat(true));
    return () => {
      batal = true;
      peta.current?.remove();
      peta.current = null;
    };
  }, []);

  // Data berubah (saringan): perbarui sumber & daftar area.
  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p) return;
    (p.getSource("aduan") as GeoJSONSource | undefined)?.setData(keGeoJson(aduan));
    const b = p.getBounds();
    panggilan.current.onAreaBerubah(aduan.filter((a) => b.contains([a.titik.lng, a.titik.lat])).map((a) => a.id));
  }, [aduan, siap]);

  const adaPopup = !!renderPopup;
  const adaPopupRef = React.useRef(adaPopup);
  React.useEffect(() => {
    adaPopupRef.current = adaPopup;
  }, [adaPopup]);

  // Titik terpilih: sorot dan arahkan peta ke sana.
  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p || !dipilih) return;
    const a = aduan.find((x) => x.id === dipilih);
    if (!a) return;
    // Dengan popup: titik diletakkan agak ke bawah agar popup (di atas titik) muat di dalam peta.
    const geser: [number, number] = adaPopupRef.current ? [0, Math.min(120, p.getContainer().clientHeight * 0.3)] : [0, 0];
    p.easeTo({ center: [a.titik.lng, a.titik.lat], zoom: Math.max(p.getZoom(), 15), offset: geser, duration: 600 });
    p.setPaintProperty("titik", "circle-radius", ["case", ["==", ["get", "id"], dipilih], 10, 7]);
    p.setPaintProperty("titik", "circle-stroke-width", ["case", ["==", ["get", "id"], dipilih], 4, 2.5]);
  }, [dipilih, siap, aduan]);

  // Popup menempel di titik terpilih (ikut bergeser bersama peta).
  React.useEffect(() => {
    const p = peta.current;
    const ml = modul.current;
    popup.current?.remove();
    popup.current = null;
    if (!adaPopup || !siap || !p || !ml || !dipilih) return;
    const a = aduan.find((x) => x.id === dipilih);
    if (!a) return;
    const el = document.createElement("div");
    const pp = new ml.Popup({ offset: 14, closeButton: false, maxWidth: "280px", className: "aduhai-popup", anchor: "bottom" })
      .setLngLat([a.titik.lng, a.titik.lat])
      .setDOMContent(el);
    pp.on("open", () => setWadahPopup(el));
    pp.addTo(p);
    pp.on("close", () => {
      if (popup.current === pp) panggilan.current.onTutupPopup?.();
    });
    popup.current = pp;
    return () => {
      if (popup.current === pp) popup.current = null;
      pp.remove();
      setWadahPopup(null);
    };
  }, [adaPopup, dipilih, siap, aduan]);

  const aduanPopup = renderPopup && dipilih ? aduan.find((x) => x.id === dipilih) : undefined;

  return (
    <div className={`relative h-full ${kelasTinggi} w-full overflow-hidden rounded-large border border-border bg-[#EAF0F7]`}>
      <div ref={wadah} className={`h-full ${kelasTinggi} w-full`} role="region" aria-label="Peta sebaran aduan" />
      {wadahPopup && aduanPopup && renderPopup && createPortal(renderPopup(aduanPopup), wadahPopup)}
      {galat && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-[14px] text-fg-muted">
          Peta tidak dapat dimuat. Gunakan mode Tabel.
        </p>
      )}
    </div>
  );
}
