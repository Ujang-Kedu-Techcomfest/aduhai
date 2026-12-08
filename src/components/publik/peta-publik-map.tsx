"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import "maplibre-gl/dist/maplibre-gl.css";
import type {
  GeoJSONSource,
  Map as PetaMapLibre,
  Popup as PopupMapLibre,
} from "maplibre-gl";
import type { TingkatPrioritas } from "@/domain/prioritas";
import type { StatusAduan } from "@/domain/status";

export type TitikPetaMarker = {
  kode: string;
  titik: { lat: number; lng: number };
  status: StatusAduan;
  tingkat: TingkatPrioritas;
  jumlahPelapor: number;
  alamat: string | null;
  kategoriNama: string;
};

const PUSAT_SEMARANG: [number, number] = [110.4203, -6.9932];

export function warnaMarkerPublik(
  status: StatusAduan,
  tingkat: TingkatPrioritas,
): string {
  if (status === "selesai" || status === "selesai_terverifikasi") {
    return "#15803D";
  }
  if (tingkat === "kritis" || tingkat === "tinggi") {
    return "#B91C1C";
  }
  return "#D9480F";
}

function keGeoJson(items: TitikPetaMarker[]) {
  return {
    type: "FeatureCollection" as const,
    features: items.map((a) => ({
      type: "Feature" as const,
      properties: {
        kode: a.kode,
        warna: warnaMarkerPublik(a.status, a.tingkat),
      },
      geometry: {
        type: "Point" as const,
        coordinates: [a.titik.lng, a.titik.lat],
      },
    })),
  };
}

function ringkasAlamat(alamat: string | null, kategoriNama: string): string {
  if (!alamat) return kategoriNama;
  const bagian = alamat.split(",")[0]?.trim();
  return bagian && bagian.length <= 28
    ? bagian
    : `${alamat.slice(0, 26).trim()}…`;
}

export function PetaPublikMap({
  items,
  dipilihKode,
  onPilih,
}: {
  items: TitikPetaMarker[];
  dipilihKode: string | null;
  onPilih: (kode: string) => void;
}) {
  const modul = React.useRef<typeof import("maplibre-gl") | null>(null);
  const popup = React.useRef<PopupMapLibre | null>(null);
  const wadah = React.useRef<HTMLDivElement>(null);
  const peta = React.useRef<PetaMapLibre | null>(null);
  const [wadahPopup, setWadahPopup] = React.useState<HTMLDivElement | null>(
    null,
  );
  const [siap, setSiap] = React.useState(false);
  const [galat, setGalat] = React.useState(false);

  const dataRef = React.useRef(items);
  const onPilihRef = React.useRef(onPilih);

  React.useEffect(() => {
    dataRef.current = items;
    onPilihRef.current = onPilih;
  });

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
          zoom: 11.4,
          attributionControl: { compact: true },
        });
        peta.current = p;

        const amati = new ResizeObserver(() => p.resize());
        amati.observe(wadah.current);
        p.once("remove", () => amati.disconnect());
        p.addControl(
          new maplibregl.NavigationControl({ showCompass: false }),
          "top-right",
        );

        p.on("load", () => {
          termuat = true;
          p.addSource("aduan-publik", {
            type: "geojson",
            data: keGeoJson(dataRef.current),
            cluster: true,
            clusterRadius: 42,
            clusterMaxZoom: 15,
          });

          p.addLayer({
            id: "klaster",
            type: "circle",
            source: "aduan-publik",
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
            source: "aduan-publik",
            filter: ["has", "point_count"],
            layout: {
              "text-field": ["get", "point_count_abbreviated"],
              "text-size": 13,
              "text-font": ["Noto Sans Bold"],
            },
            paint: { "text-color": "#FFFFFF" },
          });

          p.addLayer({
            id: "titik",
            type: "circle",
            source: "aduan-publik",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": ["get", "warna"],
              "circle-radius": 8,
              "circle-stroke-width": 2.5,
              "circle-stroke-color": "#FFFFFF",
            },
          });

          p.on("click", "klaster", async (e) => {
            const f = e.features?.[0];
            if (!f) return;
            const sumber = p.getSource("aduan-publik") as GeoJSONSource;
            const zoom = await sumber.getClusterExpansionZoom(
              f.properties.cluster_id as number,
            );
            p.easeTo({
              center: (f.geometry as GeoJSON.Point).coordinates as [
                number,
                number,
              ],
              zoom,
              duration: 500,
            });
          });

          p.on("click", "titik", (e) => {
            const kode = e.features?.[0]?.properties?.kode as string | undefined;
            if (kode) onPilihRef.current(kode);
          });

          for (const lapis of ["klaster", "titik"]) {
            p.on("mouseenter", lapis, () => {
              p.getCanvas().style.cursor = "pointer";
            });
            p.on("mouseleave", lapis, () => {
              p.getCanvas().style.cursor = "";
            });
          }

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

  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p) return;
    (p.getSource("aduan-publik") as GeoJSONSource | undefined)?.setData(
      keGeoJson(items),
    );
  }, [items, siap]);

  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p || !dipilihKode) return;
    const item = items.find((x) => x.kode === dipilihKode);
    if (!item) return;

    p.easeTo({
      center: [item.titik.lng, item.titik.lat],
      zoom: Math.max(p.getZoom(), 14),
      offset: [0, 36],
      duration: 500,
    });
    p.setPaintProperty("titik", "circle-radius", [
      "case",
      ["==", ["get", "kode"], dipilihKode],
      11,
      8,
    ]);
    p.setPaintProperty("titik", "circle-stroke-width", [
      "case",
      ["==", ["get", "kode"], dipilihKode],
      3.5,
      2.5,
    ]);
  }, [dipilihKode, items, siap]);

  React.useEffect(() => {
    const p = peta.current;
    const ml = modul.current;
    popup.current?.remove();
    popup.current = null;
    if (!siap || !p || !ml || !dipilihKode) return;

    const item = items.find((x) => x.kode === dipilihKode);
    if (!item) return;

    const el = document.createElement("div");
    const pp = new ml.Popup({
      offset: 14,
      closeButton: false,
      closeOnClick: false,
      maxWidth: "240px",
      className: "aduhai-popup",
      anchor: "bottom",
    })
      .setLngLat([item.titik.lng, item.titik.lat])
      .setDOMContent(el);

    pp.on("open", () => setWadahPopup(el));
    pp.addTo(p);
    popup.current = pp;

    return () => {
      if (popup.current === pp) popup.current = null;
      pp.remove();
      setWadahPopup(null);
    };
  }, [dipilihKode, items, siap]);

  const terpilih = dipilihKode
    ? items.find((x) => x.kode === dipilihKode)
    : undefined;

  return (
    <div className="relative h-[340px] w-full overflow-hidden bg-[#EAF0F7] sm:h-[400px]">
      <div
        ref={wadah}
        className="h-full w-full"
        role="region"
        aria-label="Peta sebaran klaster kerusakan di Kota Semarang"
      />
      {wadahPopup &&
        terpilih &&
        createPortal(
          <div
            className="rounded-full px-3 py-1 text-[12px] font-semibold text-white shadow-xs"
            style={{
              backgroundColor: warnaMarkerPublik(
                terpilih.status,
                terpilih.tingkat,
              ),
            }}
          >
            {terpilih.jumlahPelapor} Pelapor di{" "}
            {ringkasAlamat(terpilih.alamat, terpilih.kategoriNama)}
          </div>,
          wadahPopup,
        )}
      {galat && (
        <div className="absolute inset-0 flex items-center justify-center bg-subtle/90 p-5 text-center text-sm text-fg-muted-strong">
          Peta latar tidak dapat dimuat saat ini. Gunakan daftar titik aduan di
          bawah untuk memilih laporan.
        </div>
      )}
    </div>
  );
}
