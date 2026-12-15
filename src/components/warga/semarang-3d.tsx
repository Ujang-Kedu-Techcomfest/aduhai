"use client";

import type { TingkatPrioritas } from "@/domain/prioritas";
import { WARNA_URGENSI, adalahBelumTerverifikasi } from "@/lib/peta-urgensi";
import { IKON_STATUS } from "@/components/ui/ikon-status";
import { renderToStaticMarkup } from "react-dom/server";
import { NILAI_URGENSI } from "@/components/peta/lapisan-aduan";
import * as React from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { useReducedMotion } from "motion/react";
import type { Map as PetaMapLibre, StyleSpecification } from "maplibre-gl";
import { STYLE_PETA_MODERN } from "@/lib/peta-style";
import type { StatusAduan } from "@/domain/status";

/** Pin lokasi tetesan bergaya 3D: gradasi cahaya dari kiri atas, sisi kanan berbayang, kilap, dan bayangan tanah. */
function svgIkonPin(status: StatusAduan, warna: string): string {
  return renderToStaticMarkup(
    React.createElement(IKON_STATUS[status], { size: 10, x: 9, y: 9.5, color: warna, strokeWidth: 2.8, "aria-hidden": true }),
  );
}

/** Pin 3D berwarna urgensi. Tunggal: ikon status di lingkaran putih. Kelompok: angka di lingkaran putih. */
function pin3d(warna: string, id: string, jumlah = 1, status: StatusAduan | null = null, belum = false) {
  void belum; // semua pin berwarna urgensi; status dibedakan lewat ikon di lingkaran putih
  const isi = warna;
  return `<svg width="${jumlah > 1 ? 26 : 20}" height="${jumlah > 1 ? 35 : 27}" viewBox="0 0 28 38" fill="none">
  <defs>
    <radialGradient id="${id}-k" cx="0.32" cy="0.28" r="0.85">
      <stop offset="0" stop-color="#fff" stop-opacity="0.75"/>
      <stop offset="0.3" stop-color="${isi}"/>
      <stop offset="1" stop-color="${isi}"/>
    </radialGradient>
    <linearGradient id="${id}-b" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0.5" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.28"/>
    </linearGradient>
  </defs>
  <ellipse cx="14" cy="35.6" rx="6" ry="2.1" fill="#0F172A" opacity="0.38"/>
  <path d="M14 35s11-10.4 11-20C25 8.4 20.1 3 14 3S3 8.4 3 15c0 9.6 11 20 11 20z" fill="url(#${id}-k)" stroke="#fff" stroke-width="2"/>
  <path d="M14 35s11-10.4 11-20C25 8.4 20.1 3 14 3S3 8.4 3 15c0 9.6 11 20 11 20z" fill="url(#${id}-b)"/>
  ${jumlah > 1
    ? `<circle cx="14" cy="14.5" r="7" fill="#fff"/><text x="14" y="18.3" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="10.5" font-weight="700" fill="${warna}">${jumlah > 99 ? "99+" : jumlah}</text>`
    : status
      ? `<circle cx="14" cy="14.5" r="7.2" fill="#fff"/>${svgIkonPin(status, warna)}`
      : `<circle cx="14" cy="14.5" r="4.4" fill="#fff"/>`}
  <ellipse cx="9.4" cy="9.2" rx="2.6" ry="1.6" fill="#fff" opacity="0.5" transform="rotate(-30 9.4 9.2)"/>
</svg>`;
}

/**
 * Menggabungkan aduan yang berdekatan (sel ±0,012° ≈ 1,3 km) menjadi satu pin berangka agar pusat kota tidak
 * menumpuk. Posisi = rata-rata anggota; warna = urgensi tertinggi di kelompok (aturan peta semua peran).
 */
function kelompokkan(titik: TitikHero[]) {
  const SEL = 0.012;
  const grup = new Map<string, TitikHero[]>();
  for (const t of titik) {
    const kunci = `${Math.round(t.lat / SEL)}:${Math.round(t.lng / SEL)}`;
    grup.set(kunci, [...(grup.get(kunci) ?? []), t]);
  }
  return [...grup.values()].map((anggota) => {
    const tertinggi = anggota.reduce((m, a) => (NILAI_URGENSI[a.tingkat] > NILAI_URGENSI[m] ? a.tingkat : m), anggota[0].tingkat);
    const warna = WARNA_URGENSI[tertinggi];
    const tunggal = anggota.length === 1 ? anggota[0] : null;
    return {
      lat: anggota.reduce((n, a) => n + a.lat, 0) / anggota.length,
      lng: anggota.reduce((n, a) => n + a.lng, 0) / anggota.length,
      jumlah: anggota.length,
      warna,
      status: tunggal?.status ?? null,
      belum: tunggal ? adalahBelumTerverifikasi(tunggal.status) : false,
    };
  });
}

export type TitikHero = { lat: number; lng: number; status: StatusAduan; tingkat: TingkatPrioritas; jumlahPelapor: number };

/** Sumber ketinggian publik (tanpa kunci API) untuk medan 3D dan bayangan bukit. */
const DEM = "https://tiles.mapterhorn.com/tilejson.json";
/** Pusat kamera: Semarang tengah sedikit ke selatan agar perbukitan Gunungpati–Ungaran ikut terlihat. */
const PUSAT: [number, number] = [110.415, -7.03];


/**
 * Semarang 3D untuk hero beranda: peta asli dengan medan timbul (perbukitan selatan), gedung 3D, dan aduan
 * nyata sebagai pin lokasi berwarna status. Kamera berputar pelan; dekoratif
 * dan non-interaktif. Diam bila pengguna memilih kurangi gerak.
 */
export function Semarang3d({ titik }: { titik: TitikHero[] }) {
  const wadah = React.useRef<HTMLDivElement>(null);
  const diam = useReducedMotion();
  const [siap, setSiap] = React.useState(false);

  React.useEffect(() => {
    let peta: PetaMapLibre | null = null;
    let bingkai = 0;
    let batal = false;
    let pengamat: IntersectionObserver | null = null;
    let pengamatUkuran: ResizeObserver | null = null;

    (async () => {
      // Tunda sampai browser senggang: perpindahan halaman & animasi masuk selesai digambar dulu,
      // baru peta 3D (berat) dibuat. Mencegah navigasi terasa patah-patah.
      await new Promise<void>((r) =>
        setTimeout(
          () => ("requestIdleCallback" in window ? requestIdleCallback(() => r(), { timeout: 1500 }) : r()),
          900, // tunggu animasi masuk hero (≈0,8 dtk) selesai
        ),
      );
      if (batal) return;
      const maplibregl = await import("maplibre-gl");
      if (batal || !wadah.current) return;
      maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      const p = new maplibregl.Map({
        container: wadah.current,
        center: PUSAT,
        // Zoom ikut lebar wadah agar kota tampak seukuran di layar mana pun (acuan 1440 px = 11,2).
        zoom: 11.2 + Math.log2(Math.max(wadah.current.clientWidth, 360) / 1440),
        pitch: 66,
        bearing: -20,
        maxPitch: 80,
        interactive: false,
        pixelRatio: Math.min(window.devicePixelRatio, 1.5),
        attributionControl: false,
      });
      peta = p;
      // Geser pusat pandang ke kanan agar kota tidak tertutup teks hero di layar lebar.
      const aturPadding = (lebar: number) =>
        p.setPadding({ left: lebar >= 1024 ? lebar * 0.42 : 0, top: 0, right: 0, bottom: 0 });
      aturPadding(wadah.current.clientWidth);
      // Saat datang lewat navigasi klien, wadah bisa belum berukuran final ketika peta dibuat
      // (kanvas tertahan 300 px dan peta tampak kosong). Ikuti ukuran wadah setiap berubah.
      pengamatUkuran = new ResizeObserver(([e]) => {
        const { width, height } = e.contentRect;
        if (!width || !height) return;
        p.resize();
        aturPadding(width);
      });
      pengamatUkuran.observe(wadah.current);
      p.setStyle(STYLE_PETA_MODERN, {
        transformStyle: (_lama, baru) => {
          const s = baru as StyleSpecification;
          s.sources = {
            ...s.sources,
            dem: { type: "raster-dem", url: DEM },
            demBukit: { type: "raster-dem", url: DEM },
          };
          s.terrain = { source: "dem", exaggeration: 1.8 };
          // Langit & kabut navy agar cakrawala menyatu dengan latar hero (tanpa batas kotak).
          s.sky = { "sky-color": "#1E4A94", "horizon-color": "#5B8BD9", "fog-color": "#A9C4EE", "sky-horizon-blend": 0.7, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.35 };
          // Tanpa label & ikon: tampilan bersih, fokus pada medan, kota, dan pilar aduan.
          s.layers = s.layers.filter((l) => l.type !== "symbol");
          const iJalan = s.layers.findIndex((l) => "source-layer" in l && l["source-layer"] === "transportation");
          s.layers.splice(iJalan < 0 ? s.layers.length : iJalan, 0, {
            id: "bukit",
            type: "hillshade",
            source: "demBukit",
            paint: { "hillshade-shadow-color": "#334155", "hillshade-exaggeration": 0.55 },
          });
          return s;
        },
      });

      p.on("load", () => {
        // Pin lokasi (marker HTML) menempel di medan 3D; warna mengikuti urgensi tertinggi.
        const daftarPin: import("maplibre-gl").Marker[] = [];
        // Muncul satu per satu: dari pusat kota menyebar ke luar, kelompok berangka terakhir.
        const jarak = (k: { lat: number; lng: number }) => Math.hypot(k.lng - PUSAT[0], k.lat - PUSAT[1]);
        const urut = kelompokkan(titik).sort((x, y) => Number(x.jumlah > 1) - Number(y.jumlah > 1) || jarak(x) - jarak(y));
        urut.forEach((k, i) => {
          const el = document.createElement("div");
          const isi = document.createElement("div");
          isi.innerHTML = pin3d(k.warna, `pin-${i}`, k.jumlah, k.status, k.belum);
          el.appendChild(isi);
          if (!diam) {
            // Pegas kecil: turun dari atas, sedikit melewati, lalu mendarat. Sekali saja saat peta dimuat.
            isi.style.transformOrigin = "50% 100%";
            isi.animate(
              [
                { opacity: 0, transform: "translateY(-12px) scale(0.85)" },
                { opacity: 1, transform: "translateY(2px) scale(1.04)", offset: 0.6 },
                { transform: "translateY(-1px) scale(0.99)", offset: 0.8 },
                { opacity: 1, transform: "none" },
              ],
              { duration: 380, delay: 250 + Math.min(i * 40, 1400), easing: "cubic-bezier(0.33, 1, 0.68, 1)", fill: "backwards" },
            );
          }
          const m = new maplibregl.Marker({
            element: el,
            anchor: "bottom",
            subpixelPositioning: true, // tanpa pembulatan piksel: tidak bergetar saat kamera berputar
            opacityWhenCovered: 1, // tidak berkedip saat tertutup bukit
          })
            .setLngLat([k.lng, k.lat])
            .addTo(p);
          daftarPin.push(m);
        });
        // Urutan tumpuk mengikuti kedalaman: pin yang lebih dekat kamera (lebih bawah di layar) tampil di depan.
        const aturTumpuk = () => {
          for (const m of daftarPin) m.getElement().style.zIndex = String(Math.round(p.project(m.getLngLat()).y));
        };
        aturTumpuk();
        p.on("move", aturTumpuk);
        setSiap(true);

        if (diam || !wadah.current) return;
        // Putaran kamera pelan (≈ 2,4°/detik), hanya selama hero terlihat di layar:
        // saat digulir keluar, putaran berhenti sehingga peta diam dan GPU tidak menggambar ulang.
        let sebelum = 0;
        const putar = (kini: number) => {
          if (sebelum) p.setBearing(p.getBearing() + ((kini - sebelum) / 1000) * 2.4);
          sebelum = kini;
          bingkai = requestAnimationFrame(putar);
        };
        pengamat = new IntersectionObserver(([e]) => {
          if (e.isIntersecting) {
            if (!bingkai) {
              sebelum = 0;
              bingkai = requestAnimationFrame(putar);
            }
          } else {
            cancelAnimationFrame(bingkai);
            bingkai = 0;
          }
        });
        pengamat.observe(wadah.current);
      });
    })();

    return () => {
      batal = true;
      pengamat?.disconnect();
      pengamatUkuran?.disconnect();
      cancelAnimationFrame(bingkai);
      peta?.remove();
    };
  }, [titik, diam]);

  return (
    <div className="absolute inset-0">
      {/* Peta tanpa bingkai */}
      <div
        ref={wadah}
        aria-hidden="true"
        // Posisi inline: CSS MapLibre (.maplibregl-map{position:relative}) bisa dimuat setelah Tailwind saat
        // navigasi klien dan menimpa `absolute`, membuat wadah kolaps (peta kosong sampai di-refresh).
        style={{ position: "absolute", inset: 0 }}
        className={`transition-opacity duration-1000 ${siap ? "opacity-100" : "opacity-0"}`}
      />
      {/* Lapisan gradasi navy: menyatukan peta dengan latar & menjaga teks kiri tetap terbaca */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, #0F2C59 0%, rgb(15 44 89 / 0.92) 28%, rgb(19 58 117 / 0.45) 50%, rgb(30 74 148 / 0.08) 74%, transparent 100%), linear-gradient(180deg, rgb(15 44 89 / 0.85) 0%, transparent 20%, transparent 62%, #12366B 100%)",
        }}
      />
      {/* Atribusi wajib (lisensi OSM), diringkas jadi ikon: teks muncul saat disorot/diklik */}
      <details className="group absolute bottom-24 right-4 text-[10.5px] text-white/70 sm:bottom-28">
        <summary
          aria-label="Sumber data peta"
          className="ml-auto flex h-6 w-6 cursor-pointer list-none items-center justify-center rounded-full bg-white/10 font-serif text-[12px] font-bold italic text-white/70 hover:bg-white/20 [&::-webkit-details-marker]:hidden"
        >
          i
        </summary>
        <p className="mt-1 rounded-control bg-[#0F2C59]/90 px-2.5 py-1.5">
          ©{" "}
          <a href="https://openfreemap.org" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
            OpenFreeMap
          </a>{" "}
          ©{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
            OpenStreetMap
          </a>{" "}
          · Medan:{" "}
          <a href="https://mapterhorn.com" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
            Mapterhorn
          </a>
        </p>
      </details>
    </div>
  );
}
