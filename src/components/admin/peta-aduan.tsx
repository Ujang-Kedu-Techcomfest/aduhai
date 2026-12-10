"use client";

import { pasangGayaPetaLembut } from "@/lib/peta-style";
import * as React from "react";
import { createPortal } from "react-dom";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as PetaMapLibre, GeoJSONSource, Popup as PopupMapLibre } from "maplibre-gl";
import type { AduanAdmin } from "@/server/dal/admin-daftar";
import { getTampilanStatus } from "@/lib/status-tampilan";

import { WARNA_VARIAN } from "./warna-peta";
import { LocateFixed } from "lucide-react";
import { TombolLokasiPenting, pasangLokasiPenting, useLokasiPenting } from "./lokasi-penting-peta";
import { pasangKantorOpd, useKantorOpd } from "@/components/peta/kantor-opd";

export { WARNA_VARIAN };

const PUSAT_SEMARANG: [number, number] = [110.4203, -6.9932];

function keGeoJson(aduan: AduanAdmin[]) {
  return {
    type: "FeatureCollection" as const,
    features: aduan.map((a) => ({
      type: "Feature" as const,
      properties: { id: a.id, warna: WARNA_VARIAN[getTampilanStatus(a.status).varian], laporan: Math.max(1, a.jumlahLaporan ?? 1) },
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
  legendaStatus = false,
}: {
  /** Tampilkan keterangan warna status & skala klaster di panel "?". */
  legendaStatus?: boolean;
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
  const lokasi = useLokasiPenting();
  const lokasiRef = React.useRef(lokasi);
  const { daftar: kantorOpd } = useKantorOpd();
  const kantorRef = React.useRef(kantorOpd);
  /** Pasang/lepas ikon kantor OPD; ikut kotak "Lokasi penting". */
  const aturKantor = React.useRef<(tampil: boolean) => void>(() => {});
  const aturLokasi = React.useRef<(tampil: boolean) => void>(() => {});
  const [tampilLokasi, setTampilLokasi] = React.useState(true);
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
          center: PUSAT_SEMARANG,
          zoom: 11.3,
          attributionControl: { compact: true },
        });
        pasangGayaPetaLembut(p);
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
          // Klaster menjumlahkan LAPORAN warga (utama + pendukung), bukan banyaknya aduan.
          p.addSource("aduan", {
            type: "geojson",
            data: keGeoJson(data.current),
            cluster: true,
            clusterRadius: 42,
            clusterMaxZoom: 15,
            clusterProperties: { laporan: ["+", ["get", "laporan"]] },
          });
          // Skala panas: makin banyak laporan makin merah (kuning → oranye → merah → merah tua).
          const warnaPanas = ["interpolate", ["linear"], ["get", "laporan"], 2, "#F2B53A", 6, "#F08A24", 12, "#E5484D", 24, "#B4232A"];
          const jariKlaster = ["interpolate", ["linear"], ["get", "laporan"], 2, 15, 8, 20, 20, 26, 40, 32];
          p.addLayer({
            id: "klaster-halo",
            type: "circle",
            source: "aduan",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": warnaPanas as never,
              "circle-opacity": 0.22,
              "circle-radius": ["+", jariKlaster, 9] as never,
              "circle-blur": 0.35,
            },
          });
          p.addLayer({
            id: "klaster",
            type: "circle",
            source: "aduan",
            filter: ["has", "point_count"],
            paint: {
              "circle-color": warnaPanas as never,
              "circle-radius": jariKlaster as never,
              "circle-stroke-width": 2.5,
              "circle-stroke-color": "#FFFFFF",
            },
          });
          p.addLayer({
            id: "klaster-angka",
            type: "symbol",
            source: "aduan",
            filter: ["has", "point_count"],
            layout: { "text-field": ["to-string", ["get", "laporan"]], "text-size": 13, "text-font": ["Noto Sans Bold"], "text-allow-overlap": true },
            paint: { "text-color": "#FFFFFF", "text-halo-color": "rgba(0,0,0,0.18)", "text-halo-width": 0.6 },
          });
          p.addLayer({
            id: "titik",
            type: "circle",
            source: "aduan",
            filter: ["!", ["has", "point_count"]],
            paint: {
              "circle-color": ["get", "warna"],
              "circle-radius": ["interpolate", ["linear"], ["get", "laporan"], 1, 7, 4, 10],
              "circle-stroke-width": 2.5,
              "circle-stroke-color": "#FFFFFF",
            },
          });

          // Lokasi penting di bawah lapisan aduan (radius) dengan penanda ikon.
          aturLokasi.current = pasangLokasiPenting(p, maplibregl, lokasiRef.current, "klaster-halo");
          // Kantor semua OPD (ikon gedung; klik untuk nama & alamat).
          let lepasKantor: (() => void) | null = null;
          aturKantor.current = (tampil) => {
            lepasKantor?.();
            lepasKantor = tampil ? pasangKantorOpd(p, maplibregl, kantorRef.current) : null;
          };
          aturKantor.current(true);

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
    // Titik ditaruh ~24 px dari dasar peta: ruang di atasnya maksimal untuk popup (kartu ringkasan ±260 px).
    const geser: [number, number] = adaPopupRef.current ? [0, Math.max(0, p.getContainer().clientHeight / 2 - 40)] : [0, 0];
    p.easeTo({ center: [a.titik.lng, a.titik.lat], zoom: Math.max(p.getZoom(), 15), offset: geser, duration: 600 });
    const jari = ["interpolate", ["linear"], ["get", "laporan"], 1, 7, 4, 10];
    p.setPaintProperty("titik", "circle-radius", ["case", ["==", ["get", "id"], dipilih], ["+", jari, 3], jari] as never);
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
    const pp = new ml.Popup({ offset: 14, closeButton: false, maxWidth: "300px", className: "aduhai-popup", anchor: "bottom" })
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
      // Animasi hilang (.aduhai-popup-keluar, 160 ms) lalu lepas; wadah popup baru tidak ikut terhapus.
      pp.getElement()?.classList.add("aduhai-popup-keluar");
      window.setTimeout(() => {
        pp.remove();
        setWadahPopup((w) => (w === el ? null : w));
      }, 160);
    };
  }, [adaPopup, dipilih, siap, aduan]);

  React.useEffect(() => {
    if (!siap) return;
    aturLokasi.current(tampilLokasi);
    aturKantor.current(tampilLokasi);
  }, [siap, tampilLokasi]);

  const aduanPopup = renderPopup && dipilih ? aduan.find((x) => x.id === dipilih) : undefined;

  return (
    <div className={`relative h-full ${kelasTinggi} w-full overflow-hidden rounded-large border border-border bg-[#EAF0F7]`}>
      <div ref={wadah} className={`h-full ${kelasTinggi} w-full`} role="region" aria-label="Peta sebaran aduan" />
      <TombolLokasiPenting
        jumlah={lokasi.length}
        tampil={tampilLokasi}
        onUbah={setTampilLokasi}
        className="absolute left-2.5 top-2.5"
        legendaTambahan={legendaStatus ? <LegendaStatus /> : undefined}
      />
      <button
        type="button"
        onClick={() => peta.current?.flyTo({ center: PUSAT_SEMARANG, zoom: 11.3, duration: 700 })}
        title="Kembali ke seluruh Kota Semarang"
        aria-label="Kembali ke seluruh Kota Semarang"
        className="absolute bottom-2.5 left-2.5 z-[2] grid h-8 w-8 cursor-pointer place-items-center rounded-control bg-card text-fg-muted-strong shadow-sm ring-1 ring-border hover:bg-subtle hover:text-fg"
      >
        <LocateFixed size={16} aria-hidden="true" />
      </button>
      {wadahPopup && aduanPopup && renderPopup && createPortal(renderPopup(aduanPopup), wadahPopup)}
      {galat && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-[14px] text-fg-muted">
          Peta tidak dapat dimuat. Gunakan mode Tabel.
        </p>
      )}
    </div>
  );
}

const STATUS_LEGENDA: [keyof typeof WARNA_VARIAN, string][] = [
  ["menunggu", "Menunggu verifikasi / cek bukti"],
  ["info", "Didisposisikan"],
  ["dikerjakan", "Dalam pengerjaan"],
  ["sukses", "Selesai"],
  ["bahaya", "Ditolak / foto ulang / dibuka kembali"],
];

function LegendaStatus() {
  return (
    <>
      <li className="pb-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted">Status aduan</li>
      {STATUS_LEGENDA.map(([v, l]) => (
        <li key={v} className="flex items-center gap-2 py-0.5">
          <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ background: WARNA_VARIAN[v] }} aria-hidden="true" />
          {l}
        </li>
      ))}
      <li className="pb-0.5 pt-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted">Klaster (jumlah laporan)</li>
      <li className="flex items-center gap-1.5 py-0.5">
        {["#F2B53A", "#F08A24", "#E5484D", "#B4232A"].map((w) => (
          <span key={w} className="h-3 w-3 rounded-full" style={{ background: w }} aria-hidden="true" />
        ))}
        <span className="ml-1">sedikit → banyak</span>
      </li>
    </>
  );
}
