"use client";

import { pasangGayaPetaLembut } from "@/lib/peta-style";
import * as React from "react";
import { createPortal } from "react-dom";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as PetaMapLibre, GeoJSONSource, Popup as PopupMapLibre } from "maplibre-gl";
import type { AduanAdmin } from "@/server/dal/admin-daftar";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import { adalahSelesai } from "@/lib/peta-urgensi";
import { PROPERTI_KLASTER, pasangLapisanAduan, propertiTitikAduan, sorotTitikAduan } from "@/components/peta/lapisan-aduan";
import { LegendaPetaPopover } from "@/components/peta/legenda-urgensi";

import { WARNA_VARIAN } from "./warna-peta";
import { LocateFixed } from "lucide-react";
import { TombolLokasiPenting, pasangLokasiPenting, useLokasiPenting } from "./lokasi-penting-peta";
import { pasangKantorOpd, useKantorOpd } from "@/components/peta/kantor-opd";

export { WARNA_VARIAN };

const PUSAT_SEMARANG: [number, number] = [110.4203, -6.9932];

function keGeoJson(aduan: AduanAdmin[], tingkatDari: (skor: number) => TingkatPrioritas, tampilkanSelesai: boolean) {
  return {
    type: "FeatureCollection" as const,
    // Aturan peta semua peran: aduan selesai tidak digambar kecuali diminta (filter status Selesai).
    features: aduan
      .filter((a) => tampilkanSelesai || !adalahSelesai(a.status))
      .map((a) => ({
      type: "Feature" as const,
      properties: {
        id: a.id,
        ...propertiTitikAduan({ status: a.status, tingkat: tingkatDari(a.skorPrioritas), laporan: a.jumlahLaporan }),
      },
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
  tampilkanSelesai = false,
}: {
  /** Tampilkan keterangan urgensi, ikon status & klaster di panel "?". */
  legendaStatus?: boolean;
  /** Gambar juga aduan selesai (bawaan disembunyikan; aktif saat filter status Selesai). */
  tampilkanSelesai?: boolean;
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
  /** true selama peta bergerak otomatis karena item dipilih; `moveend` berikutnya tidak menyaring daftar. */
  const gerakDariPilih = React.useRef(false);
  const [siap, setSiap] = React.useState(false);
  const [galat, setGalat] = React.useState(false);
  const data = React.useRef(aduan);
  const tingkatDari = useTingkatPrioritas();
  const geo = React.useRef({ tingkatDari, tampilkanSelesai });
  React.useEffect(() => {
    geo.current = { tingkatDari, tampilkanSelesai };
  });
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
          // Gerak otomatis karena item dipilih dari daftar: jangan saring ulang daftar (item lain akan hilang).
          if (gerakDariPilih.current) {
            gerakDariPilih.current = false;
            return;
          }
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
            data: keGeoJson(data.current, geo.current.tingkatDari, geo.current.tampilkanSelesai),
            cluster: true,
            clusterRadius: 42,
            clusterMaxZoom: 15,
            clusterProperties: PROPERTI_KLASTER as never,
          });
          pasangLapisanAduan(p, "aduan", "id");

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
    (p.getSource("aduan") as GeoJSONSource | undefined)?.setData(keGeoJson(aduan, tingkatDari, tampilkanSelesai));
    const b = p.getBounds();
    panggilan.current.onAreaBerubah(aduan.filter((a) => b.contains([a.titik.lng, a.titik.lat])).map((a) => a.id));
  }, [aduan, siap, tingkatDari, tampilkanSelesai]);

  const adaPopup = !!renderPopup;
  const adaPopupRef = React.useRef(adaPopup);
  React.useEffect(() => {
    adaPopupRef.current = adaPopup;
  }, [adaPopup]);

  // Titik terpilih: sorot dan arahkan peta ke sana.
  React.useEffect(() => {
    const p = peta.current;
    if (!siap || !p) return;
    if (!dipilih) return sorotTitikAduan(p, "id", null);
    const a = aduan.find((x) => x.id === dipilih);
    if (!a) return;
    // Dengan popup: titik diletakkan agak ke bawah agar popup (di atas titik) muat di dalam peta.
    // Titik ditaruh ~24 px dari dasar peta: ruang di atasnya maksimal untuk popup (kartu ringkasan ±260 px).
    const geser: [number, number] = adaPopupRef.current ? [0, Math.max(0, p.getContainer().clientHeight / 2 - 40)] : [0, 0];
    gerakDariPilih.current = true;
    p.easeTo({ center: [a.titik.lng, a.titik.lat], zoom: Math.max(p.getZoom(), 15), offset: geser, duration: 600 });
    return sorotTitikAduan(p, "id", dipilih);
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
        legendaTambahan={legendaStatus ? <LegendaPetaPopover /> : undefined}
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
