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
import { PROPERTI_KLASTER, pasangLapisanAduan, propertiTitikAduan, sorotTitikAduan } from "@/components/peta/lapisan-aduan";
import { LegendaPetaPopover } from "@/components/peta/legenda-urgensi";


/** Faktor jari-jari titik: 1,3× saat disorot (feature-state `hover`). */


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


function keGeoJsonAduan(items: TitikPetaMarker[]) {
  return {
    type: "FeatureCollection" as const,
    features: items.map((a) => ({
      type: "Feature" as const,
      properties: { kode: a.kode, ...propertiTitikAduan({ status: a.status, tingkat: a.tingkat, laporan: a.jumlahPelapor }) },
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
  sorotKode = null,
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
  /** Kode yang sedang disorot dari luar (mis. kursor di kartu daftar): pin membesar tanpa membuka popup. */
  sorotKode?: string | null;
}) {
  const modul = React.useRef<typeof import("maplibre-gl") | null>(null);
  const popup = React.useRef<PopupMapLibre | null>(null);
  const wadah = React.useRef<HTMLDivElement>(null);
  const peta = React.useRef<PetaMapLibre | null>(null);
  const [wadahPopup, setWadahPopup] = React.useState<HTMLDivElement | null>(
    null,
  );
  const [siap, setSiap] = React.useState(false);
  // Boolean, bukan fungsinya: renderPopup dibuat ulang tiap render induk (mis. hover daftar) dan
  // tidak boleh memicu ulang easeTo/pantulan titik (penyebab peta "berkedut" setelah memilih).
  const adaPopup = Boolean(renderPopup);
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
            clusterProperties: PROPERTI_KLASTER as never,
          });

          pasangLapisanAduan(p, "aduan-publik", "kode");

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

    // Pantul + riak saat dipilih (lapisan-aduan.ts, sama untuk semua peran).
    if (!dipilihKode || !popupTerbuka) return sorotTitikAduan(p, "kode", dipilihKode);
    const item = items.find((x) => x.kode === dipilihKode);
    if (!item) return sorotTitikAduan(p, "kode", dipilihKode);

    // Pantulan dijalankan setelah peta tiba: selama easeTo titik masih tergabung dalam klaster (tak terlihat).
    let bersihkanGerak = () => {};
    let batal = false;
    const mainkan = () => {
      if (!batal) bersihkanGerak = sorotTitikAduan(p, "kode", dipilihKode);
    };
    p.once("moveend", mainkan);

    const lebar = p.getContainer().clientWidth;
    const kanan = popupDiSamping(posisiPopup, p.getContainer());
    const geser: [number, number] = !adaPopup
      ? [0, 36]
      : kanan
        ? [-Math.round(lebar * 0.22), 0] // titik ke kiri, popup punya ruang di kanan
        : (() => {
            // Popup di atas titik: titik sedikit di bawah tengah (bukan mepet bawah), cukup ruang untuk popup ±340px.
            const tinggi = p.getContainer().clientHeight;
            const targetY = Math.min(tinggi - 56, Math.max(tinggi * 0.58, 340 + 56));
            return [0, Math.round(targetY - tinggi / 2)] as [number, number];
          })();
    p.easeTo({
      center: [item.titik.lng, item.titik.lat],
      // > clusterMaxZoom (15): klaster pasti pecah sehingga titik terpilih terlihat sendiri.
      zoom: Math.max(p.getZoom(), 16),
      offset: geser,
      duration: 550,
    });
    return () => {
      batal = true;
      p.off("moveend", mainkan);
      bersihkanGerak();
    };
  }, [dipilihKode, items, popupTerbuka, adaPopup, posisiPopup, siap]);

  // Sorot dari daftar: nyalakan feature-state `hover` pin yang sama seperti saat kursor di atas pin.
  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p || !sorotKode || !p.getSource("aduan-publik")) return;
    const ids = p
      .querySourceFeatures("aduan-publik")
      .filter((f) => f.properties?.kode === sorotKode && f.id !== undefined)
      .map((f) => f.id as string | number);
    ids.forEach((id) => p.setFeatureState({ source: "aduan-publik", id }, { hover: true }));
    return () => {
      if (!p.getSource("aduan-publik")) return;
      ids.forEach((id) => p.setFeatureState({ source: "aduan-publik", id }, { hover: false }));
    };
  }, [sorotKode, siap]);

  // Popup kartu laporan ala Google Maps / Dashboard Admin
  React.useEffect(() => {
    const p = peta.current;
    const ml = modul.current;
    popup.current?.remove();
    popup.current = null;
    if (!siap || !p || !ml || !dipilihKode || !popupTerbuka || !adaPopup) {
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
    popup.current = pp;
    // Munculkan setelah peta selesai bergeser ke titik, agar animasi masuk (globals.css) terlihat
    // dan popup tidak ikut "terbang" bersama peta.
    let ditambah = false;
    const tampilkan = () => {
      if (ditambah) return;
      ditambah = true;
      pp.addTo(p);
    };
    // Efek easeTo di atas berjalan lebih dulu pada render yang sama, jadi isMoving() sudah benar di sini.
    if (p.isMoving()) p.once("moveend", tampilkan);
    else tampilkan();

    return () => {
      p.off("moveend", tampilkan);
      if (popup.current === pp) popup.current = null;
      // Animasi hilang dulu (160 ms), baru popup & isinya dilepas. Isi baru (popup lain) tidak ikut terhapus.
      pp.getElement()?.classList.add("aduhai-popup-keluar");
      window.setTimeout(() => {
        pp.remove();
        setWadahPopup((w) => (w === el ? null : w));
      }, 160);
    };
  }, [dipilihKode, items, popupTerbuka, adaPopup, posisiPopup, siap]);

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
          legendaTambahan={<LegendaPetaPopover />}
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
