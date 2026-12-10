"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import "maplibre-gl/dist/maplibre-gl.css";
import type {
  GeoJSONSource,
  Map as PetaMapLibre,
  Popup as PopupMapLibre,
} from "maplibre-gl";
import { LocateFixed } from "lucide-react";
import type { TingkatPrioritas } from "@/domain/prioritas";
import type { StatusAduan } from "@/domain/status";
import { getTampilanStatus } from "@/lib/status-tampilan";
import {
  STYLE_PETA_MODERN,
  hapusRadiusLokasiPenting,
  rapikanLapisPetaModern,
} from "@/lib/peta-style";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import {
  pasangLokasiPenting,
  TombolLokasiPenting,
} from "@/components/admin/lokasi-penting-peta";
import { WARNA_VARIAN } from "@/components/admin/warna-peta";


/** Faktor jari-jari titik: 1,3× saat disorot (feature-state `hover`). */
const PEMBESAR_HOVER = ["case", ["boolean", ["feature-state", "hover"], false], 1.3, 1];


/**
 * Popup di samping kanan titik bila ruang vertikal peta tidak cukup untuk kartu (±280 px + jarak) tetapi
 * ruang horizontal cukup; selain itu di atas titik. Kamera lalu menggeser titik agar kartu tidak terpotong.
 */
function popupDiSamping(posisi: "atas" | "kanan" | "otomatis", wadah: HTMLElement): boolean {
  if (posisi === "atas") return false;
  if (wadah.clientWidth < 640) return false;
  if (posisi === "kanan") return true;
  return wadah.clientHeight < 400;
}

export type TitikPetaMarker = {
  kode: string;
  titik: { lat: number; lng: number };
  status: StatusAduan;
  tingkat: TingkatPrioritas;
  jumlahPelapor: number;
  alamat: string | null;
  kategoriNama: string;
};

export type WilayahKecamatanPublik = {
  id: string;
  nama: string;
  geojson: string | null;
};

const PUSAT_SEMARANG: [number, number] = [110.4203, -6.9932];

export function warnaMarkerPublik(status: StatusAduan): string {
  return WARNA_VARIAN[getTampilanStatus(status).varian];
}

function keGeoJsonAduan(items: TitikPetaMarker[]) {
  return {
    type: "FeatureCollection" as const,
    features: items.map((a) => ({
      type: "Feature" as const,
      properties: {
        kode: a.kode,
        warna: WARNA_VARIAN[getTampilanStatus(a.status).varian],
        laporan: Math.max(1, a.jumlahPelapor ?? 1),
      },
      geometry: {
        type: "Point" as const,
        coordinates: [a.titik.lng, a.titik.lat],
      },
    })),
  };
}

function keGeoJsonWilayah(wilayah: WilayahKecamatanPublik[]) {
  return {
    type: "FeatureCollection" as const,
    features: wilayah.flatMap((w) => {
      if (!w.geojson) return [];
      try {
        return [
          {
            type: "Feature" as const,
            properties: { id: w.id, nama: w.nama },
            geometry: JSON.parse(w.geojson) as GeoJSON.Geometry,
          },
        ];
      } catch {
        return [];
      }
    }),
  };
}

function kumpulkanKoordinat(
  coords: unknown,
  batas: { minLng: number; minLat: number; maxLng: number; maxLat: number },
) {
  if (!Array.isArray(coords)) return;
  if (
    coords.length >= 2 &&
    typeof coords[0] === "number" &&
    typeof coords[1] === "number"
  ) {
    const [lng, lat] = coords as [number, number];
    if (lng < batas.minLng) batas.minLng = lng;
    if (lng > batas.maxLng) batas.maxLng = lng;
    if (lat < batas.minLat) batas.minLat = lat;
    if (lat > batas.maxLat) batas.maxLat = lat;
    return;
  }
  for (const child of coords) {
    kumpulkanKoordinat(child, batas);
  }
}

function hitungBatasGeojson(
  geojson: string,
): [[number, number], [number, number]] | null {
  try {
    const geom = JSON.parse(geojson) as { coordinates?: unknown };
    const batas = {
      minLng: Number.POSITIVE_INFINITY,
      minLat: Number.POSITIVE_INFINITY,
      maxLng: Number.NEGATIVE_INFINITY,
      maxLat: Number.NEGATIVE_INFINITY,
    };
    kumpulkanKoordinat(geom.coordinates, batas);
    if (!Number.isFinite(batas.minLng)) return null;
    return [
      [batas.minLng, batas.minLat],
      [batas.maxLng, batas.maxLat],
    ];
  } catch {
    return null;
  }
}

export function PetaPublikMap<T extends TitikPetaMarker>({
  items,
  dipilihKode,
  popupTerbuka = false,
  onPilih,
  onTutupPopup,
  renderPopup,
  posisiPopup = "atas",
  wilayah = [],
  wilayahIdDipilih = "semua",
  lokasiPenting = [],
  kelasTinggi = "h-[420px] sm:h-[490px]",
}: {
  items: T[];
  dipilihKode: string | null;
  popupTerbuka?: boolean;
  onPilih: (kode: string) => void;
  onTutupPopup?: () => void;
  renderPopup?: (item: T) => React.ReactNode;
  /** `otomatis` = pilih atas/kanan sesuai ruang peta; `kanan` = selalu di samping (≥ 640 px); bawaan `atas`. */
  posisiPopup?: "atas" | "kanan" | "otomatis";
  wilayah?: WilayahKecamatanPublik[];
  wilayahIdDipilih?: string;
  lokasiPenting?: LokasiPeta[];
  /** Kelas tinggi wadah peta (bawaan 420/490 px). */
  kelasTinggi?: string;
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
  const [tampilLokasi, setTampilLokasi] = React.useState(true);
  const [tampilWilayah, setTampilWilayah] = React.useState(true);

  const dataRef = React.useRef(items);
  const wilayahRef = React.useRef(wilayah);
  const lokasiRef = React.useRef(lokasiPenting);
  const wilayahDipilihRef = React.useRef(wilayahIdDipilih);
  const wilayahSebelumnyaRef = React.useRef(wilayahIdDipilih);
  const aturLokasiRef = React.useRef<(tampil: boolean) => void>(() => {});
  const panggilanRef = React.useRef({ onPilih, onTutupPopup });

  React.useEffect(() => {
    dataRef.current = items;
    wilayahRef.current = wilayah;
    lokasiRef.current = lokasiPenting;
    wilayahDipilihRef.current = wilayahIdDipilih;
    panggilanRef.current = { onPilih, onTutupPopup };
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
          style: STYLE_PETA_MODERN,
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
          // Atribusi ringkas (ikon ⓘ) sejak awal agar tidak menutupi tombol di layar sempit.
          p.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
          rapikanLapisPetaModern(p);

          // 1. Batas daerah per Kecamatan di Kota Semarang
          p.addSource("wilayah-kecamatan", {
            type: "geojson",
            data: keGeoJsonWilayah(wilayahRef.current),
          });
          p.addLayer({
            id: "wilayah-isi",
            type: "fill",
            source: "wilayah-kecamatan",
            paint: {
              "fill-color": "#0F2C59",
              "fill-opacity": [
                "case",
                ["==", ["get", "id"], wilayahDipilihRef.current],
                0.14,
                0.03,
              ],
            },
          });
          p.addLayer({
            id: "wilayah-garis",
            type: "line",
            source: "wilayah-kecamatan",
            paint: {
              "line-color": [
                "case",
                ["==", ["get", "id"], wilayahDipilihRef.current],
                "#0F2C59",
                "#475569",
              ],
              "line-width": [
                "case",
                ["==", ["get", "id"], wilayahDipilihRef.current],
                2.2,
                1,
              ],
              "line-opacity": [
                "case",
                ["==", ["get", "id"], wilayahDipilihRef.current],
                0.8,
                0.35,
              ],
              "line-dasharray": [2, 1.5],
            },
          });

          // 2. Klaster jumlah laporan warga (skala panas seperti dashboard admin)
          p.addSource("aduan-publik", {
            type: "geojson",
            data: keGeoJsonAduan(dataRef.current),
            cluster: true,
            generateId: true,
            clusterRadius: 42,
            clusterMaxZoom: 15,
            clusterProperties: { laporan: ["+", ["get", "laporan"]] },
          });

          const warnaPanas = [
            "interpolate",
            ["linear"],
            ["get", "laporan"],
            2,
            "#F2B53A",
            6,
            "#F08A24",
            12,
            "#E5484D",
            24,
            "#B4232A",
          ];
          const jariKlaster = [
            "interpolate",
            ["linear"],
            ["get", "laporan"],
            2,
            15,
            8,
            20,
            20,
            26,
            40,
            32,
          ];

          p.addLayer({
            id: "klaster-halo",
            type: "circle",
            source: "aduan-publik",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": warnaPanas as never,
              // Tanpa halo buram (konsisten dengan peta admin); layer tetap ada sebagai jangkar urutan.
              "circle-opacity": 0,
              "circle-radius": jariKlaster as never,
            },
          });

          p.addLayer({
            id: "klaster",
            type: "circle",
            source: "aduan-publik",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": warnaPanas as never,
              "circle-opacity": 0.94,
              "circle-radius": jariKlaster as never,
              "circle-stroke-width": 1.5,
              "circle-stroke-color": "rgba(255,255,255,0.75)",
            },
          });

          p.addLayer({
            id: "klaster-angka",
            type: "symbol",
            source: "aduan-publik",
            filter: ["has", "point_count"],
            layout: {
              "text-field": ["to-string", ["get", "laporan"]],
              "text-size": 13,
              "text-font": ["Noto Sans Bold"],
              "text-allow-overlap": true,
            },
            paint: {
              "text-color": "#FFFFFF",
              "text-halo-color": "rgba(0,0,0,0.2)",
              "text-halo-width": 0.6,
            },
          });

          p.addLayer({
            id: "titik-area",
            type: "circle",
            source: "aduan-publik",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": ["get", "warna"],
              // Cincin sorotan hanya untuk titik terpilih (tanpa blur).
              "circle-opacity": 0,
              "circle-radius": 17,
            },
          });

          p.addLayer({
            id: "titik",
            type: "circle",
            source: "aduan-publik",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": ["get", "warna"],
              "circle-radius": [
                "*",
                ["interpolate", ["linear"], ["get", "laporan"], 1, 7, 4, 10],
                PEMBESAR_HOVER,
              ] as never,
              "circle-radius-transition": { duration: 180 },
              "circle-stroke-width": 2,
              "circle-stroke-color": "#FFFFFF",
            },
          });

          // 3. Patokan tempat & gedung penting tanpa lingkaran radius agar bubble fokus ke area laporan
          if (lokasiRef.current.length > 0) {
            aturLokasiRef.current = pasangLokasiPenting(
              p,
              maplibregl,
              lokasiRef.current,
              "klaster-halo",
            );
            hapusRadiusLokasiPenting(p);
          }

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
            const kode = e.features?.[0]?.properties?.kode as
              | string
              | undefined;
            if (kode) panggilanRef.current.onPilih(kode);
          });

          p.on("click", (e) => {
            const lapisInteraktif = [
              "klaster",
              "titik",
              "lokasi-titik",
              "lokasi-ikon",
            ].filter((l) => p.getLayer(l));
            if (
              lapisInteraktif.length === 0 ||
              p.queryRenderedFeatures(e.point, { layers: lapisInteraktif })
                .length === 0
            ) {
              panggilanRef.current.onTutupPopup?.();
            }
          });

          // Microinteraction: titik membesar halus saat disorot (feature-state, tanpa render ulang data).
          let disorot: string | number | undefined;
          const lepasSorot = () => {
            if (disorot !== undefined) p.setFeatureState({ source: "aduan-publik", id: disorot }, { hover: false });
            disorot = undefined;
          };
          p.on("mousemove", "titik", (e) => {
            const id = e.features?.[0]?.id;
            if (id === undefined || id === disorot) return;
            lepasSorot();
            disorot = id;
            p.setFeatureState({ source: "aduan-publik", id }, { hover: true });
          });
          p.on("mouseleave", "titik", lepasSorot);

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
      keGeoJsonAduan(items),
    );
  }, [items, siap]);

  React.useEffect(() => {
    if (siap) aturLokasiRef.current(tampilLokasi);
  }, [siap, tampilLokasi]);

  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p) return;
    for (const lapis of ["wilayah-isi", "wilayah-garis"]) {
      if (p.getLayer(lapis)) {
        p.setLayoutProperty(
          lapis,
          "visibility",
          tampilWilayah ? "visible" : "none",
        );
      }
    }
  }, [siap, tampilWilayah]);

  // Sorot & arahkan peta ke batas Kecamatan saat filter daerah diubah
  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p) return;
    const idAktif = wilayahIdDipilih === "semua" ? "" : wilayahIdDipilih;

    if (p.getLayer("wilayah-isi")) {
      p.setPaintProperty("wilayah-isi", "fill-opacity", [
        "case",
        ["==", ["get", "id"], idAktif],
        0.14,
        0.03,
      ]);
    }
    if (p.getLayer("wilayah-garis")) {
      p.setPaintProperty("wilayah-garis", "line-color", [
        "case",
        ["==", ["get", "id"], idAktif],
        "#0F2C59",
        "#475569",
      ]);
      p.setPaintProperty("wilayah-garis", "line-width", [
        "case",
        ["==", ["get", "id"], idAktif],
        2.2,
        1,
      ]);
      p.setPaintProperty("wilayah-garis", "line-opacity", [
        "case",
        ["==", ["get", "id"], idAktif],
        0.8,
        0.35,
      ]);
    }

    if (wilayahSebelumnyaRef.current !== wilayahIdDipilih) {
      wilayahSebelumnyaRef.current = wilayahIdDipilih;
      if (wilayahIdDipilih === "semua") {
        p.flyTo({ center: PUSAT_SEMARANG, zoom: 11.4, duration: 600 });
      } else {
        const kec = wilayah.find((w) => w.id === wilayahIdDipilih);
        const bounds = kec?.geojson ? hitungBatasGeojson(kec.geojson) : null;
        if (bounds) {
          p.fitBounds(bounds, { padding: 36, maxZoom: 13.8, duration: 650 });
        }
      }
    }
  }, [siap, wilayah, wilayahIdDipilih]);

  // Titik terpilih: sorot lingkaran + arahkan peta agar kartu popup muat utuh
  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p) return;
    const jari = [
      "interpolate",
      ["linear"],
      ["get", "laporan"],
      1,
      7,
      4,
      10,
    ];
    if (p.getLayer("titik-area")) {
      p.setPaintProperty(
        "titik-area",
        "circle-opacity",
        dipilihKode
          ? (["case", ["==", ["get", "kode"], dipilihKode], 0.22, 0] as never)
          : 0,
      );
    }
    p.setPaintProperty(
      "titik",
      "circle-radius",
      dipilihKode
        ? (["*", ["case", ["==", ["get", "kode"], dipilihKode], ["+", jari, 3], jari], PEMBESAR_HOVER] as never)
        : (["*", jari, PEMBESAR_HOVER] as never),
    );
    p.setPaintProperty(
      "titik",
      "circle-stroke-width",
      dipilihKode
        ? ["case", ["==", ["get", "kode"], dipilihKode], 3, 2]
        : 2,
    );

    if (!dipilihKode || !popupTerbuka) return;
    const item = items.find((x) => x.kode === dipilihKode);
    if (!item) return;

    const lebar = p.getContainer().clientWidth;
    const kanan = popupDiSamping(posisiPopup, p.getContainer());
    const geser: [number, number] = !renderPopup
      ? [0, 36]
      : kanan
        ? [-Math.round(lebar * 0.22), 0] // titik ke kiri, popup punya ruang di kanan
        : [0, Math.max(0, p.getContainer().clientHeight / 2 - 42)];
    p.easeTo({
      center: [item.titik.lng, item.titik.lat],
      zoom: Math.max(p.getZoom(), 15),
      offset: geser,
      duration: 550,
    });
  }, [dipilihKode, items, popupTerbuka, renderPopup, posisiPopup, siap]);

  // Popup kartu laporan ala Google Maps / Dashboard Admin
  React.useEffect(() => {
    const p = peta.current;
    const ml = modul.current;
    popup.current?.remove();
    popup.current = null;
    if (!siap || !p || !ml || !dipilihKode || !popupTerbuka || !renderPopup) {
      return;
    }

    const item = items.find((x) => x.kode === dipilihKode);
    if (!item) return;

    const el = document.createElement("div");
    const pp = new ml.Popup({
      offset: 14,
      closeButton: false,
      closeOnClick: false,
      maxWidth: "560px",
      className: "aduhai-popup",
      anchor: popupDiSamping(posisiPopup, p.getContainer()) ? "left" : "bottom",
    })
      .setLngLat([item.titik.lng, item.titik.lat])
      .setDOMContent(el);

    pp.on("open", () => setWadahPopup(el));
    pp.addTo(p);
    popup.current = pp;

    return () => {
      if (popup.current === pp) popup.current = null;
      // Animasi hilang dulu (160 ms), baru popup & isinya dilepas. Isi baru (popup lain) tidak ikut terhapus.
      pp.getElement()?.classList.add("aduhai-popup-keluar");
      window.setTimeout(() => {
        pp.remove();
        setWadahPopup((w) => (w === el ? null : w));
      }, 160);
    };
  }, [dipilihKode, items, popupTerbuka, renderPopup, posisiPopup, siap]);

  const terpilih =
    dipilihKode && popupTerbuka
      ? items.find((x) => x.kode === dipilihKode)
      : undefined;

  return (
    <div className={`relative w-full overflow-hidden bg-[#EAF0F7] ${kelasTinggi}`}>
      <div
        ref={wadah}
        className="h-full w-full"
        role="region"
        aria-label="Peta sebaran klaster kerusakan di Kota Semarang"
      />

      {/* Kontrol lapisan lokasi penting & batas daerah di kiri atas */}
      <div className="absolute left-2.5 top-2.5 z-[2] flex flex-wrap items-start gap-2">
        <TombolLokasiPenting
          jumlah={lokasiPenting.length}
          tampil={tampilLokasi}
          onUbah={setTampilLokasi}
          legendaTambahan={<LegendaPetaPublik />}
        />
        {wilayah.length > 0 && (
          <button
            type="button"
            onClick={() => setTampilWilayah((v) => !v)}
            aria-pressed={tampilWilayah}
            className="flex cursor-pointer items-center gap-1.5 rounded-full bg-card/95 px-2.5 py-1 text-[12px] font-medium text-fg-muted-strong shadow-sm ring-1 ring-border hover:bg-subtle"
          >
            <span
              className={`grid h-3.5 w-3.5 place-items-center rounded-[4px] border ${tampilWilayah ? "border-brand bg-brand" : "border-border-control bg-card"}`}
              aria-hidden="true"
            >
              {tampilWilayah && (
                <svg
                  width="9"
                  height="9"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              )}
            </span>
            Batas daerah
          </button>
        )}
      </div>

      {/* Tombol kembali ke tampilan seluruh Kota Semarang */}
      <button
        type="button"
        onClick={() =>
          peta.current?.flyTo({
            center: PUSAT_SEMARANG,
            zoom: 11.4,
            duration: 650,
          })
        }
        title="Kembali ke seluruh Kota Semarang"
        aria-label="Kembali ke seluruh Kota Semarang"
        className="absolute bottom-2.5 left-2.5 z-[2] grid h-8 w-8 cursor-pointer place-items-center rounded-control bg-card text-fg-muted-strong shadow-sm ring-1 ring-border hover:bg-subtle hover:text-fg"
      >
        <LocateFixed size={16} aria-hidden="true" />
      </button>

      {wadahPopup &&
        terpilih &&
        renderPopup &&
        createPortal(renderPopup(terpilih), wadahPopup)}

      {galat && (
        <div className="absolute inset-0 flex items-center justify-center bg-subtle/90 p-5 text-center text-sm text-fg-muted-strong">
          Peta latar tidak dapat dimuat saat ini. Gunakan daftar titik aduan di
          bawah untuk memilih laporan.
        </div>
      )}
    </div>
  );
}

const STATUS_LEGENDA: [keyof typeof WARNA_VARIAN, string][] = [
  ["menunggu", "Belum terverifikasi / cek bukti"],
  ["info", "Didisposisikan"],
  ["dikerjakan", "Dalam pengerjaan"],
  ["sukses", "Selesai"],
  ["bahaya", "Laporan ulang / foto ulang"],
];

function LegendaPetaPublik() {
  return (
    <>
      <li className="pb-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted">
        Status aduan
      </li>
      {STATUS_LEGENDA.map(([v, l]) => (
        <li key={v} className="flex items-center gap-2 py-0.5">
          <span
            className="h-2.5 w-2.5 rounded-full ring-2 ring-white"
            style={{ background: WARNA_VARIAN[v] }}
            aria-hidden="true"
          />
          {l}
        </li>
      ))}
      <li className="pb-0.5 pt-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted">
        Klaster (jumlah pelapor)
      </li>
      <li className="flex items-center gap-1.5 py-0.5">
        {["#F2B53A", "#F08A24", "#E5484D", "#B4232A"].map((w) => (
          <span
            key={w}
            className="h-3 w-3 rounded-full"
            style={{ background: w }}
            aria-hidden="true"
          />
        ))}
        <span className="ml-1">sedikit → banyak</span>
      </li>
    </>
  );
}
