"use client";

import * as React from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapPin } from "lucide-react";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import {
  STYLE_PETA_MODERN,
  hapusRadiusLokasiPenting,
  rapikanLapisPetaModern,
} from "@/lib/peta-style";
import {
  pasangLokasiPenting,
  TombolLokasiPenting,
} from "@/components/admin/lokasi-penting-peta";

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

export type TitikPendukungPeta = {
  lat: number;
  lng: number;
  label: string;
  /** Laporan yang sedang dibuka; ditonjolkan. */
  aktif?: boolean;
};

export interface PetaPilihLokasiProps {
  lat: number;
  lng: number;
  onChangeKoordinat?: (lat: number, lng: number) => void;
  tinggiClass?: string;
  interaktif?: boolean;
  /** Bila true bersama `interaktif`, peta bisa digeser & diperbesar tanpa memindahkan pin. */
  hanyaLihat?: boolean;
  posisiKontrol?: "top-right" | "bottom-right";
  zoom?: number;
  /** Titik laporan pendukung (biru) di sekitar titik utama (merah); zoom awal memuat semuanya. */
  titikPendukung?: TitikPendukungPeta[];
  /** Daftar gedung/tempat penting (RS, sekolah, jalan utama, stasiun, dll.) gaya peta admin. */
  lokasiPenting?: LokasiPeta[];
  /** Tampilkan tombol toggle "Lokasi penting (N) | ?" seperti di dashboard admin. */
  tampilkanKontrolLokasi?: boolean;
  kelasKontrolLokasi?: string;
}

/**
 * Peta MapLibre bergaya dashboard admin untuk menampilkan pratinjau lokasi atau memilih titik pin
 * secara interaktif, lengkap dengan patokan lokasi penting beserta radius dan legendanya.
 */
export function PetaPilihLokasi({
  lat,
  lng,
  onChangeKoordinat,
  tinggiClass = "h-[220px]",
  interaktif = true,
  hanyaLihat = false,
  posisiKontrol = "bottom-right",
  zoom = 16,
  titikPendukung = [],
  lokasiPenting = [],
  tampilkanKontrolLokasi = false,
  kelasKontrolLokasi = "left-2.5 top-2.5",
}: PetaPilihLokasiProps) {
  const wadah = React.useRef<HTMLDivElement>(null);
  const petaRef = React.useRef<import("maplibre-gl").Map | null>(null);
  const markerRef = React.useRef<import("maplibre-gl").Marker | null>(null);
  const onChangeRef = React.useRef(onChangeKoordinat);
  const lokasiRef = React.useRef(lokasiPenting);
  const aturLokasiRef = React.useRef<(tampil: boolean) => void>(() => {});

  const pendukungRef = React.useRef(titikPendukung);
  const [galat, setGalat] = React.useState(false);
  const [siap, setSiap] = React.useState(false);
  const [tampilLokasi, setTampilLokasi] = React.useState(true);

  React.useEffect(() => {
    onChangeRef.current = onChangeKoordinat;
  }, [onChangeKoordinat]);

  React.useEffect(() => {
    lokasiRef.current = lokasiPenting;
  }, [lokasiPenting]);

  React.useEffect(() => {
    let batal = false;
    let petaLokal: import("maplibre-gl").Map | null = null;

    import("maplibre-gl")
      .then((maplibregl) => {
        if (batal || !wadah.current) return;
        maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        let termuat = false;

        const peta = new maplibregl.Map({
          container: wadah.current,
          style: STYLE_PETA_MODERN,
          center: [lng, lat],
          zoom,
          interactive: interaktif,
          attributionControl: { compact: true },
        });
        petaLokal = peta;
        petaRef.current = peta;

        const amati = new ResizeObserver(() => peta.resize());
        amati.observe(wadah.current);
        peta.once("remove", () => amati.disconnect());

        if (interaktif) {
          peta.addControl(
            new maplibregl.NavigationControl({ showCompass: false }),
            posisiKontrol,
          );
        }

        const bisaUbahPin = interaktif && !hanyaLihat;
        const el = document.createElement("span");
        el.className = bisaUbahPin
          ? "block h-5 w-5 cursor-grab rounded-full border-[3px] border-white bg-[#DC2626] shadow-[0_0_0_5px_rgb(220_38_38/0.22)] active:cursor-grabbing"
          : "block h-4 w-4 rounded-full border-[3px] border-white bg-[#DC2626] shadow-[0_0_0_4px_rgb(220_38_38/0.22)]";

        // Pendukung dipasang lebih dulu supaya titik utama berada di atas.
        const daftarPendukung = pendukungRef.current;
        const terpasang: { lat: number; lng: number }[] = [{ lat, lng }];
        for (const t of daftarPendukung) {
          const m = document.createElement("span");
          m.title = t.label;
          m.className = t.aktif
            ? "block h-4 w-4 rounded-full border-[3px] border-white bg-[#1D4ED8] shadow-[0_0_0_4px_rgb(29_78_216/0.3)]"
            : "block h-3.5 w-3.5 rounded-full border-2 border-white bg-[#1D4ED8] shadow-[0_1px_3px_rgb(0_0_0/0.35)]";
          // Titik yang nyaris sama (< 2 m) digeser beberapa piksel supaya tidak saling menutupi.
          const tumpuk = terpasang.filter(
            (x) => Math.hypot(x.lat - t.lat, x.lng - t.lng) * 111_320 < 2,
          ).length;
          terpasang.push(t);
          new maplibregl.Marker({ element: m, offset: [tumpuk * 15, 0] })
            .setLngLat([t.lng, t.lat])
            .addTo(peta);
        }
        if (daftarPendukung.length > 0) {
          const batas = new maplibregl.LngLatBounds();
          for (const k of lingkaran(lat, lng, 20).geometry.coordinates[0]) batas.extend(k);
          for (const t of daftarPendukung) batas.extend([t.lng, t.lat]);
          peta.fitBounds(batas, { padding: 36, maxZoom: 18.5, duration: 0 });
        }

        const marker = new maplibregl.Marker({
          element: el,
          draggable: bisaUbahPin,
        })
          .setLngLat([lng, lat])
          .addTo(peta);
        markerRef.current = marker;

        if (bisaUbahPin) {
          marker.on("dragend", () => {
            const pos = marker.getLngLat();
            onChangeRef.current?.(
              Number(pos.lat.toFixed(4)),
              Number(pos.lng.toFixed(4)),
            );
          });

          peta.on("click", (ev) => {
            const lapisLokasi = ["lokasi-titik", "lokasi-ikon"].filter((l) =>
              peta.getLayer(l),
            );
            if (
              lapisLokasi.length > 0 &&
              peta.queryRenderedFeatures(ev.point, { layers: lapisLokasi })
                .length > 0
            ) {
              return;
            }
            marker.setLngLat(ev.lngLat);
            onChangeRef.current?.(
              Number(ev.lngLat.lat.toFixed(4)),
              Number(ev.lngLat.lng.toFixed(4)),
            );
          });
        }

        peta.on("load", () => {
          // Atribusi ringkas (ikon ⓘ) sejak awal agar tidak menutupi peta kecil.
          peta.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
          termuat = true;
          peta.resize();
          rapikanLapisPetaModern(peta);
          peta.addSource("radius-lapor", {
            type: "geojson",
            data: lingkaran(lat, lng, 20),
          });
          peta.addLayer({
            id: "radius-lapor-isi",
            type: "fill",
            source: "radius-lapor",
            paint: { "fill-color": "#0F2C59", "fill-opacity": 0.1 },
          });
          peta.addLayer({
            id: "radius-lapor-garis",
            type: "line",
            source: "radius-lapor",
            paint: {
              "line-color": "#0F2C59",
              "line-width": 1.5,
              "line-dasharray": [2, 2],
            },
          });

          if (lokasiRef.current.length > 0) {
            aturLokasiRef.current = pasangLokasiPenting(
              peta,
              maplibregl,
              lokasiRef.current,
              "radius-lapor-isi",
            );
            hapusRadiusLokasiPenting(peta);
          }
          setSiap(true);
        });

        peta.on("error", () => {
          if (!termuat) setGalat(true);
        });
      })
      .catch(() => setGalat(true));

    return () => {
      batal = true;
      petaRef.current = null;
      markerRef.current = null;
      petaLokal?.remove();
    };
    // Peta hanya diinisialisasi saat mount; perubahan lat/lng ditangani effect di bawah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interaktif, hanyaLihat, posisiKontrol, zoom]);

  React.useEffect(() => {
    if (siap) aturLokasiRef.current(tampilLokasi);
  }, [siap, tampilLokasi]);

  React.useEffect(() => {
    const peta = petaRef.current;
    const marker = markerRef.current;
    if (!peta || !marker) return;

    marker.setLngLat([lng, lat]);
    const source = peta.getSource("radius-lapor") as
      | import("maplibre-gl").GeoJSONSource
      | undefined;
    if (source) {
      source.setData(lingkaran(lat, lng, 20));
    }

    const pusatSekarang = peta.getCenter();
    const jarakPindah = Math.hypot(
      pusatSekarang.lat - lat,
      pusatSekarang.lng - lng,
    );
    if (jarakPindah > 0.004) {
      peta.flyTo({
        center: [lng, lat],
        zoom: Math.max(peta.getZoom(), 16),
        duration: 500,
      });
    } else {
      peta.easeTo({ center: [lng, lat], duration: 240 });
    }
  }, [lat, lng]);

  function handleKlikFallback(e: React.MouseEvent<HTMLDivElement>) {
    if (!interaktif || hanyaLihat || !onChangeKoordinat) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width - 0.5;
    const ry = (e.clientY - rect.top) / rect.height - 0.5;
    const nextLat = Number((-7.0014 - ry * 0.04).toFixed(4));
    const nextLng = Number((110.4281 + rx * 0.05).toFixed(4));
    onChangeKoordinat(nextLat, nextLng);
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-card border border-border bg-[#EAF0F7] ${tinggiClass}`}
    >
      <div
        ref={wadah}
        className="h-full w-full"
        aria-label="Peta titik lokasi kerusakan"
      />
      {tampilkanKontrolLokasi && lokasiPenting.length > 0 && (
        <TombolLokasiPenting
          jumlah={lokasiPenting.length}
          tampil={tampilLokasi}
          onUbah={setTampilLokasi}
          className={`absolute ${kelasKontrolLokasi}`}
          legendaTambahan={
            <>
              <li className="pb-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted">
                Titik laporan
              </li>
              <li className="flex items-center gap-2 py-0.5">
                <span
                  className="h-3 w-3 rounded-full border-2 border-white bg-[#DC2626] ring-1 ring-[#DC2626]/30"
                  aria-hidden="true"
                />
                Pin lokasi kerusakan (±20 m)
              </li>
            </>
          }
        />
      )}
      {galat && (
        <div
          onClick={handleKlikFallback}
          role={interaktif ? "button" : undefined}
          tabIndex={interaktif ? 0 : undefined}
          onKeyDown={(e) => {
            if (interaktif && (e.key === "Enter" || e.key === " ")) {
              onChangeKoordinat?.(-7.0014, 110.4281);
            }
          }}
          className={`absolute inset-0 flex flex-col items-center justify-center bg-[#EBF1F9] p-4 text-center ${
            interaktif ? "cursor-crosshair" : ""
          }`}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#DC2626]/15 text-[#DC2626]">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-2 text-xs font-semibold text-fg">
            {interaktif && !hanyaLihat
              ? "Klik area peta untuk menempatkan pin lokasi"
              : "Pratinjau titik lokasi laporan"}
          </p>
          <p className="mt-1 text-[11px] text-fg-muted-strong tabular-nums">
            Koordinat: {lat.toFixed(4)}, {lng.toFixed(4)}
          </p>
        </div>
      )}
    </div>
  );
}
