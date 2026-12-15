"use client";

import * as React from "react";
import type { Map as PetaMapLibre } from "maplibre-gl";
import type { LokasiPeta } from "@/server/dal/admin-kelola";

/** Lokasi penting untuk semua peta admin; diisi sekali di layout admin. Di luar admin: kosong (lapisan tidak tampil). */
const KonteksLokasi = React.createContext<LokasiPeta[]>([]);

export function PenyediaLokasiPenting({ lokasi, children }: { lokasi: LokasiPeta[]; children: React.ReactNode }) {
  return <KonteksLokasi.Provider value={lokasi}>{children}</KonteksLokasi.Provider>;
}

export const useLokasiPenting = () => React.useContext(KonteksLokasi);

type Jenis = LokasiPeta["jenis"];

/** Warna & ikon per jenis. Warna sengaja beda dari warna status aduan; bentuk kotak membedakan dari titik aduan (bulat). */
export const GAYA_LOKASI: Record<Jenis, { label: string; warna: string; svg: string }> = {
  rumah_sakit: { label: "Rumah sakit", warna: "#BE185D", svg: '<path d="M12 6v12M6 12h12"/>' },
  sekolah: {
    label: "Sekolah / kampus",
    warna: "#6D28D9",
    svg: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  },
  jalan_utama: {
    label: "Jalan utama",
    warna: "#0F766E",
    svg: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  },
  lainnya: {
    label: "Fasilitas umum",
    warna: "#475569",
    svg: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  },
};

const IKON = {
  rumahSakit:
    '<path d="M18 22V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v18"/><path d="M2 22h20"/><path d="M12 6v6"/><path d="M9 9h6"/><path d="M10 22v-4h4v4"/>',
  sekolah:
    '<path d="M14 22v-4a2 2 0 1 0-4 0v4"/><path d="m18 10 3.447 1.724a1 1 0 0 1 .553.894V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7.382a1 1 0 0 1 .553-.894L6 10"/><path d="M18 5v17"/><path d="m4 6 7.106-3.553a2 2 0 0 1 1.788 0L20 6"/><path d="M6 5v17"/><circle cx="12" cy="9" r="2"/>',
  kampus: GAYA_LOKASI.sekolah.svg,
  jalan: GAYA_LOKASI.jalan_utama.svg,
  kereta:
    '<path d="M8 3.1V7a4 4 0 0 0 8 0V3.1"/><path d="m9 15-1-1"/><path d="m15 15 1-1"/><path d="M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z"/><path d="m8 19-2 3"/><path d="m16 19 2 3"/>',
  bus: '<path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>',
  pesawat:
    '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  pasar: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-2-1 2.7 2.7 0 0 1-2 1 2.7 2.7 0 0 1-2-1 2.7 2.7 0 0 1-2 1 2.7 2.7 0 0 1-2-1 2.7 2.7 0 0 1-2 1 2.7 2.7 0 0 1-2-1 2 2 0 0 1-2-2V7"/>',
  monumen:
    '<path d="M10 18v-7"/><path d="M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847c.476.233.31.949-.22.949H3.474c-.53 0-.695-.716-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>',
  // Kantor pemerintahan (lucide building-2)
  kantor:
    '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
  // Tempat ibadah: kubah + menara
  ibadah: '<path d="M5 21v-8a7 7 0 0 1 14 0v8"/><path d="M2 21h20"/><path d="M12 6V3"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>',
  // Bangunan bersejarah (lucide castle)
  sejarah:
    '<path d="M22 20v-9H2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2Z"/><path d="M18 11V4H6v7"/><path d="M15 22v-4a3 3 0 0 0-3-3a3 3 0 0 0-3 3v4"/><path d="M22 11V9"/><path d="M2 11V9"/><path d="M6 4V2"/><path d="M18 4V2"/><path d="M10 4V2"/><path d="M14 4V2"/>',
  // Taman (lucide tree-pine)
  taman:
    '<path d="m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7H17Z"/><path d="M12 22v-3"/>',
  pin: GAYA_LOKASI.lainnya.svg,
};

/** Kunci ikon spesifik dari jenis + nama (mis. stasiun → kereta, bandara → pesawat). */
export function kunciIkonLokasi(l: { jenis: Jenis; nama: string }): keyof typeof IKON {
  const n = l.nama.toLowerCase();
  if (l.jenis === "rumah_sakit") return "rumahSakit";
  if (l.jenis === "jalan_utama") return "jalan";
  if (l.jenis === "sekolah") return /\b(sd|smp|sma|smk)\b/.test(n) ? "sekolah" : "kampus";
  if (/stasiun/.test(n)) return "kereta";
  if (/terminal|halte/.test(n)) return "bus";
  if (/bandara|bandar udara/.test(n)) return "pesawat";
  if (/pasar/.test(n)) return "pasar";
  if (/masjid|musholl?a|gereja|klenteng|vihara|pura\b/.test(n)) return "ibadah";
  if (/taman|hutan kota/.test(n)) return "taman";
  if (/lawang sewu|museum|kota lama|benteng|gedung marba/.test(n)) return "sejarah";
  if (/kantor|gedung|dprd|gubernur|kecamatan|kelurahan|dinas/.test(n)) return "kantor";
  if (/simpang|tugu|monumen|balai|alun/.test(n)) return "monumen";
  return "pin";
}

export const namaGambar = (jenis: Jenis, ikon: string) => `lp-${jenis}-${ikon}`;

/** Muat gambar ikon untuk daftar lokasi (dipakai peta lain, mis. Pengaturan). */
export function siapkanIkonLokasi(p: PetaMapLibre, lokasi: { jenis: Jenis; nama: string }[]) {
  const unik = new Map(lokasi.map((l) => [namaGambar(l.jenis, kunciIkonLokasi(l)), { jenis: l.jenis, ikon: kunciIkonLokasi(l) }]));
  return muatGambarIkon(p, [...unik.values()]);
}

/** Gambar ikon (kotak berwarna + ikon putih) ke peta sebagai image 2x; dipakai lapisan symbol. */
async function muatGambarIkon(p: PetaMapLibre, pasangan: { jenis: Jenis; ikon: keyof typeof IKON }[]) {
  const S = 60;
  await Promise.all(
    pasangan.map(async ({ jenis, ikon }) => {
      const nama = namaGambar(jenis, ikon);
      if (p.hasImage(nama)) return;
      const warna = GAYA_LOKASI[jenis].warna;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 30 30"><rect x="2" y="2" width="26" height="26" rx="7.5" fill="${warna}" stroke="#fff" stroke-width="2.4"/><g transform="translate(7 7) scale(0.6667)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${IKON[ikon]}</g></svg>`;
      const img = new Image(S, S);
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = S + 8;
      c.height = S + 8;
      const g = c.getContext("2d")!;
      g.shadowColor = "rgba(0,0,0,0.28)";
      g.shadowBlur = 5;
      g.shadowOffsetY = 1.5;
      g.drawImage(img, 4, 3);
      if (!p.hasImage(nama)) p.addImage(nama, g.getImageData(0, 0, c.width, c.height), { pixelRatio: 2 });
    }),
  );
}

/** Zoom mulai ikon penuh; di bawahnya cukup titik kecil berwarna agar pusat kota tidak menumpuk. */
export const ZOOM_IKON_LOKASI = 12.8;

function lingkaran(lat: number, lng: number, r: number): [number, number][] {
  const dLat = r / 111_320;
  const dLng = r / (111_320 * Math.cos((lat * Math.PI) / 180));
  return Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2;
    return [lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)];
  });
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function jarakMeter(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6_371_000;
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(b.lat - a.lat);
  const dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Lokasi penting terdekat dalam `maksM` meter; `dalamRadius` = titik masuk radius pengaruhnya (dapat tambahan skor). */
export function lokasiTerdekat(titik: { lat: number; lng: number }, lokasi: LokasiPeta[], maksM = 1000) {
  let hasil: { l: LokasiPeta; jarak: number; dalamRadius: boolean } | null = null;
  for (const l of lokasi) {
    const jarak = jarakMeter(titik, l);
    const dalamRadius = jarak <= l.radiusM;
    if (jarak > maksM && !dalamRadius) continue;
    // Yang memengaruhi skor didahulukan, lalu yang terdekat.
    if (!hasil || (dalamRadius && !hasil.dalamRadius) || (dalamRadius === hasil.dalamRadius && jarak < hasil.jarak)) {
      hasil = { l, jarak, dalamRadius };
    }
  }
  return hasil;
}

const LAPIS = ["lokasi-isi", "lokasi-garis", "lokasi-titik", "lokasi-ikon"] as const;

/**
 * Pasang lapisan lokasi penting pada peta yang sudah `load`: radius (zoom ≥ 13), titik kecil saat zoom jauh,
 * ikon saat zoom dekat, dan satu popup nama. Kembalikan pengatur tampil/sembunyi.
 */
export function pasangLokasiPenting(
  p: PetaMapLibre,
  ml: typeof import("maplibre-gl"),
  lokasi: LokasiPeta[],
  lapisDiAtas?: string,
): (tampil: boolean) => void {
  if (lokasi.length === 0) return () => {};
  let tampilSaatIni = true;
  const sebelum = () => (lapisDiAtas && p.getLayer(lapisDiAtas) ? lapisDiAtas : undefined);
  p.addSource("lokasi-penting-radius", {
    type: "geojson",
    data: {
      type: "FeatureCollection",
      features: lokasi.map((l) => ({
        type: "Feature",
        properties: { warna: GAYA_LOKASI[l.jenis].warna },
        geometry: { type: "Polygon", coordinates: [lingkaran(l.lat, l.lng, l.radiusM)] },
      })),
    },
  });
  p.addSource("lokasi-penting", {
    type: "geojson",
    data: {
      type: "FeatureCollection",
      features: lokasi.map((l, i) => ({
        type: "Feature",
        properties: { i, warna: GAYA_LOKASI[l.jenis].warna, ikon: namaGambar(l.jenis, kunciIkonLokasi(l)) },
        geometry: { type: "Point", coordinates: [l.lng, l.lat] },
      })),
    },
  });
  p.addLayer(
    { id: "lokasi-isi", type: "fill", source: "lokasi-penting-radius", minzoom: 13, paint: { "fill-color": ["get", "warna"], "fill-opacity": 0.07 } },
    sebelum(),
  );
  p.addLayer(
    {
      id: "lokasi-garis",
      type: "line",
      source: "lokasi-penting-radius",
      minzoom: 13,
      paint: { "line-color": ["get", "warna"], "line-opacity": 0.5, "line-width": 1.2, "line-dasharray": [3, 2] },
    },
    sebelum(),
  );
  p.addLayer(
    {
      id: "lokasi-titik",
      type: "circle",
      source: "lokasi-penting",
      maxzoom: ZOOM_IKON_LOKASI,
      paint: {
        // Abu netral saat peta jauh: warna merah/oranye/kuning khusus urgensi aduan (lihat lib/peta-urgensi.ts).
        "circle-color": "#A3ADBC",
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 2, 12.8, 3.5],
        "circle-stroke-width": 1,
        "circle-stroke-color": "#FFFFFF",
        "circle-opacity": 0.85,
      },
    },
    sebelum(),
  );

  const popup = new ml.Popup({ offset: 14, closeButton: false, closeOnClick: false, className: "aduhai-popup", maxWidth: "260px" });
  // Tutup manual hanya bila klik di luar lokasi penting (closeOnClick bawaan menutup popup yang baru dibuka klik yang sama).
  p.on("click", (e) => {
    const lapis = ["lokasi-titik", "lokasi-ikon"].filter((l) => p.getLayer(l));
    if (lapis.length === 0 || p.queryRenderedFeatures(e.point, { layers: lapis }).length === 0) tutup();
  });
  // Hilang dengan animasi (kelas CSS .aduhai-popup-keluar, 160 ms) sebelum dilepas dari peta.
  let jedaTutup: number | undefined;
  const tutup = () => {
    const el = popup.getElement();
    if (!popup.isOpen() || !el) return;
    el.classList.add("aduhai-popup-keluar");
    jedaTutup = window.setTimeout(() => {
      popup.remove();
      el.classList.remove("aduhai-popup-keluar");
    }, 160);
  };
  const buka = (i: number) => {
    const l = lokasi[i];
    if (!l) return;
    const g = GAYA_LOKASI[l.jenis];
    window.clearTimeout(jedaTutup);
    popup.getElement()?.classList.remove("aduhai-popup-keluar");
    popup.remove(); // pasang ulang agar animasi muncul berjalan lagi
    const ikon = IKON[kunciIkonLokasi(l)];
    popup
      .setLngLat([l.lng, l.lat])
      .setHTML(
        `<div style="display:flex;gap:10px;padding:12px 14px;min-width:220px">` +
          `<span style="flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:9px;background:${g.warna}">` +
          `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ikon}</svg></span>` +
          `<div style="min-width:0"><p style="font-size:14px;font-weight:700;color:#0F172A;line-height:1.3">${esc(l.nama)}</p>` +
          `<p style="margin-top:2px;font-size:12px;color:#64748B">${g.label} · radius ${l.radiusM} m</p>` +
          `<p style="margin-top:8px;padding-top:8px;border-top:1px solid #E2E8F0;font-size:11.5px;line-height:1.45;color:#475569">Aduan di dalam radius mendapat tambahan skor prioritas.</p></div></div>`,
      )
      .addTo(p);
  };

  for (const lapis of ["lokasi-titik", "lokasi-ikon"]) {
    p.on("click", lapis, (e) => {
      const i = e.features?.[0]?.properties?.i;
      if (typeof i !== "number") return;
      const l = lokasi[i];
      // Titik kecil (zoom jauh): perbesar ke lokasinya dulu, popup muncul setelah tiba.
      if (lapis === "lokasi-titik" && l) {
        p.flyTo({ center: [l.lng, l.lat], zoom: Math.max(p.getZoom(), 14.5), duration: 800 });
        p.once("moveend", () => buka(i));
      } else buka(i);
    });
    p.on("mouseenter", lapis, () => (p.getCanvas().style.cursor = "pointer"));
    p.on("mouseleave", lapis, () => (p.getCanvas().style.cursor = ""));
  }

  const unik = new Map(lokasi.map((l) => [namaGambar(l.jenis, kunciIkonLokasi(l)), { jenis: l.jenis, ikon: kunciIkonLokasi(l) }]));
  void muatGambarIkon(p, [...unik.values()]).then(() => {
    if (!p.getStyle() || p.getLayer("lokasi-ikon")) return;
    p.addLayer(
      {
        id: "lokasi-ikon",
        type: "symbol",
        source: "lokasi-penting",
        minzoom: ZOOM_IKON_LOKASI,
        layout: {
          "icon-image": ["get", "ikon"],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 12.8, 0.85, 15, 1],
          "icon-allow-overlap": true,
          visibility: tampilSaatIni ? "visible" : "none",
        },
      },
      sebelum(),
    );
  });

  return (tampil) => {
    tampilSaatIni = tampil;
    for (const lapis of LAPIS) if (p.getLayer(lapis)) p.setLayoutProperty(lapis, "visibility", tampil ? "visible" : "none");
    if (!tampil) popup.remove();
  };
}

/** Tombol nyala/mati lapisan + legenda jenis. */
export function TombolLokasiPenting({
  jumlah,
  tampil,
  onUbah,
  className = "",
  legendaTambahan,
}: {
  legendaTambahan?: React.ReactNode;
  jumlah: number;
  tampil: boolean;
  onUbah: (v: boolean) => void;
  className?: string;
}) {
  const [buka, setBuka] = React.useState(false);
  if (jumlah === 0) return null;
  return (
    <div className={`z-[2] flex flex-col items-start gap-1.5 ${className}`}>
      <div className="flex overflow-hidden rounded-full bg-card/95 text-[12px] font-medium text-fg-muted-strong shadow-sm ring-1 ring-border">
        <button
          type="button"
          onClick={() => onUbah(!tampil)}
          aria-pressed={tampil}
          className="flex cursor-pointer items-center gap-1.5 py-1 pl-2.5 pr-2 hover:bg-subtle"
        >
          <span
            className={`grid h-3.5 w-3.5 place-items-center rounded-[4px] border ${tampil ? "border-brand bg-brand" : "border-border-control bg-card"}`}
            aria-hidden="true"
          >
            {tampil && (
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            )}
          </span>
          Lokasi penting ({jumlah})
        </button>
        <button
          type="button"
          onClick={() => setBuka((v) => !v)}
          aria-expanded={buka}
          aria-label="Keterangan peta"
          className="cursor-pointer border-l border-border px-2 hover:bg-subtle"
        >
          ?
        </button>
      </div>
      {buka && (
        <ul className="max-h-[min(400px,calc(100vh-12rem))] overflow-y-auto rounded-card bg-card/95 px-3 py-2 text-[11.5px] text-fg-muted-strong shadow-sm ring-1 ring-border">
          {legendaTambahan}
          <li className="pb-0.5 pt-1 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted">Lokasi penting</li>
          {Object.values(GAYA_LOKASI).map((g) => (
            <li key={g.label} className="flex items-center gap-2 py-0.5">
              <span className="h-3 w-3 rounded-[3px]" style={{ background: g.warna }} aria-hidden="true" />
              {g.label}
            </li>
          ))}
          <li className="mt-1 max-w-[190px] border-t border-border pt-1 text-fg-muted">Aduan dalam radius lokasi penting mendapat tambahan skor prioritas.</li>
        </ul>
      )}
    </div>
  );
}
