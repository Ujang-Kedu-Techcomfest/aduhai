"use client";

import { LegendaPetaPopover } from "@/components/peta/legenda-urgensi";
import { buatPenandaAduan } from "@/components/peta/penanda-aduan";
import { adalahSelesai } from "@/lib/peta-urgensi";
import { pasangGayaPetaLembut } from "@/lib/peta-style";
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { GERAK_POPUP_PETA } from "@/components/gerak/gerak-popup-peta";
import { buatElemenKantor } from "@/components/peta/marker-kantor";
import { pasangKantorOpd, useKantorOpd } from "@/components/peta/kantor-opd";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as PetaMapLibre } from "maplibre-gl";
import { Building2, LocateFixed, MapPin, Route, Search, UserRound } from "lucide-react";
import { TombolLokasiPenting, lokasiTerdekat, pasangLokasiPenting, useLokasiPenting } from "@/components/admin/lokasi-penting-peta";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import { cn } from "@/lib/cn";
import { EmptyState, Select } from "@/components/ui";
import type { TugasAktif } from "@/server/dal/opd-tugas";
import type { InfoTampilanAduan } from "@/server/dal/opd-tampilan";
import {
  BadgeStatusTugasOpd,
  HalamanOpd,
  KELAS_KARTU,
  KepalaHalaman,
  PilPrioritasOpd,
  TeksSisaHari,
} from "./halaman-opd";
import { PopupAduanPublik } from "@/components/publik/popup-aduan-publik";
import { JudulAduan } from "@/components/publik/judul-aduan";

/** Titik acuan Balai Kota / Kantor Dinas Semarang (Jl. Pemuda). */
/** Cadangan bila titik kantor OPD belum diisi admin (pusat kota). */
const PUSAT_KOTA = { lat: -6.9825, lng: 110.4132 };


/** Jarak haversine dalam kilometer antara dua koordinat. */
function jarakKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Urutkan maks 5 titik prioritas teratas menggunakan nearest-neighbor dari kantor dinas untuk rute efisien. */
function susunRuteHariIni(daftar: TugasAktif[], asal: { lat: number; lng: number }): { urutan: TugasAktif[]; totalKm: number } {
  const kandidat = [...daftar].slice(0, 5);
  const sisa = [...kandidat];
  const urutan: TugasAktif[] = [];
  let posisi = asal;
  let totalKm = 0;
  while (sisa.length > 0) {
    let idxTerdekat = 0;
    let dMin = Infinity;
    for (let i = 0; i < sisa.length; i++) {
      const d = jarakKm(posisi, sisa[i].titik);
      if (d < dMin) {
        dMin = d;
        idxTerdekat = i;
      }
    }
    const pilih = sisa.splice(idxTerdekat, 1)[0];
    // Faktor jalan perkotaan ~1,35x jarak garis lurus
    totalKm += dMin * 1.35;
    posisi = pilih.titik;
    urutan.push(pilih);
  }
  return { urutan, totalKm };
}

/** 07 Peta Tugas Operator OPD (Figma `Hi-fi / Operator / 07 Peta Tugas`). */
export function PetaTugasOpd({
  semuaTugas,
  infoAduan,
  opd,
}: {
  semuaTugas: TugasAktif[];
  infoAduan: Record<string, InfoTampilanAduan>;
  opd: { nama: string; singkatan: string };
}) {
  const tingkatDari = useTingkatPrioritas();
  const { sendiri: kantorSendiri } = useKantorOpd();
  const KANTOR_DINAS = React.useMemo(() => (kantorSendiri ? { lat: kantorSendiri.lat, lng: kantorSendiri.lng } : PUSAT_KOTA), [kantorSendiri]);
  const [cari, setCari] = React.useState("");
  const [filterStatus, setFilterStatus] = React.useState<"aktif" | "menunggu_cek" | "semua">("aktif");
  const [filterPrioritas, setFilterPrioritas] = React.useState<string>("");
  const [dipilihId, setDipilihId] = React.useState<string | null>(null);

  const q = cari.trim().toLowerCase();
  const tersaring = React.useMemo(
    () =>
      semuaTugas
        .filter((t) => {
          if (filterStatus === "aktif") {
            return ["dikerjakan", "foto_ulang", "dibuka_kembali"].includes(t.status);
          }
          if (filterStatus === "menunggu_cek") {
            return ["menunggu_cek_bukti", "perlu_tinjau_bukti"].includes(t.status);
          }
          return true;
        })
        .filter((t) => !filterPrioritas || tingkatDari(t.skorPrioritas) === filterPrioritas)
        .filter((t) => {
          if (!q) return true;
          const info = infoAduan[t.id];
          return [t.kode, t.kategoriNama, info?.jenisKerusakan, t.alamat, info?.kecamatanNama]
            .some((v) => v?.toLowerCase().includes(q));
        }),
    [semuaTugas, filterStatus, filterPrioritas, q, infoAduan, tingkatDari],
  );

  const rute = React.useMemo(() => susunRuteHariIni(tersaring, KANTOR_DINAS), [tersaring, KANTOR_DINAS]);
  const estimasiJam = Math.max(1, Math.round(rute.urutan.length * 0.65 + rute.totalKm / 22));

  const urlGoogleMaps = React.useMemo(() => {
    if (rute.urutan.length === 0) return null;
    const tujuan = rute.urutan[rute.urutan.length - 1].titik;
    const singgah = rute.urutan
      .slice(0, -1)
      .map((t) => `${t.titik.lat},${t.titik.lng}`)
      .join("|");
    return `https://www.google.com/maps/dir/?api=1&origin=${KANTOR_DINAS.lat},${KANTOR_DINAS.lng}&destination=${tujuan.lat},${tujuan.lng}${
      singgah ? `&waypoints=${encodeURIComponent(singgah)}` : ""
    }&travelmode=driving`;
  }, [rute, KANTOR_DINAS]);

  // Daftar mengikuti urutan rute (1..k) dulu, sisanya sesudahnya, sama dengan nomor di peta.
  const daftarTampil = React.useMemo(() => {
    const idRute = new Set(rute.urutan.map((r) => r.id));
    return [...rute.urutan, ...tersaring.filter((t) => !idRute.has(t.id))];
  }, [rute, tersaring]);

  const tugasDipilih = tersaring.find((t) => t.id === dipilihId) ?? null;

  return (
    <HalamanOpd>
      <KepalaHalaman
        judul="Peta Tugas"
        deskripsi="Lokasi semua tugas aktif OPD Anda untuk merencanakan rute kerja."
      />

      {/* Toolbar pencarian & filter */}
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative w-full sm:w-[280px]">
          <span className="sr-only">Cari alamat</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
            strokeWidth={2}
            aria-hidden="true"
          />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari alamat…"
            className="h-10 w-full rounded-control border border-border bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-border-control focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </label>

        <Select
          className="!w-[184px] [&>button]:h-10"
          value={filterStatus}
          onValueChange={(v) => setFilterStatus(v as typeof filterStatus)}
          options={[
            { value: "aktif", label: "Status: Aktif" },
            { value: "menunggu_cek", label: "Status: Menunggu cek" },
            { value: "semua", label: "Status: Semua" },
          ]}
        />

        <Select
          className="!w-[184px] [&>button]:h-10"
          value={filterPrioritas}
          placeholder="Prioritas: Semua"
          onValueChange={setFilterPrioritas}
          options={[
            { value: "", label: "Prioritas: Semua" },
            { value: "kritis", label: "Prioritas: Kritis" },
            { value: "tinggi", label: "Prioritas: Tinggi" },
            { value: "sedang", label: "Prioritas: Sedang" },
            { value: "rendah", label: "Prioritas: Rendah" },
          ]}
        />
      </div>

      {/* Daftar kiri + kanvas peta kanan */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <section className={cn(KELAS_KARTU, "flex w-full shrink-0 flex-col lg:w-[360px]")}>
          <header className="border-b border-border px-4 py-3.5">
            <h2 className="text-[14px] font-semibold text-fg">{tersaring.length} tugas ditampilkan</h2>
          </header>

          {tersaring.length === 0 ? (
            <div className="flex-1 p-4">
              <EmptyState
                ikon={<MapPin className="h-5 w-5" strokeWidth={2} aria-hidden="true" />}
                judul="Tidak ada titik tugas"
                deskripsi="Ubah filter di atas untuk menampilkan lokasi tugas lainnya."
              />
            </div>
          ) : (
            <ol className="max-h-[520px] flex-1 space-y-1.5 overflow-x-hidden overflow-y-auto p-3">
              {daftarTampil.map((t) => {
                const aktif = dipilihId === t.id;
                const info = infoAduan[t.id];
                const jrk = jarakKm(KANTOR_DINAS, t.titik) * 1.35;
                const urutanRute = rute.urutan.findIndex((r) => r.id === t.id);
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => setDipilihId((v) => (v === t.id ? null : t.id))}
                      aria-pressed={aktif}
                      className={cn(
                        "flex w-full cursor-pointer items-start gap-3 rounded-control border px-3 py-2.5 text-left transition-colors",
                        aktif
                          ? "border-selection-border bg-selection-bg"
                          : "border-transparent hover:bg-subtle",
                      )}
                    >
                      {/* Kartu sama dengan daftar Peta & Aduan; nomor = urutan "Usulan rute hari ini" (maks. 5 titik). */}
                      <span className="relative shrink-0">
                        <span className="block h-14 w-14 overflow-hidden rounded-[8px] border border-border bg-subtle">
                          {info?.fotoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- signed URL Supabase
                            <img src={info.fotoUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            <span className="grid h-full w-full place-items-center text-fg-muted">
                              <MapPin className="h-5 w-5" aria-hidden="true" />
                            </span>
                          )}
                        </span>
                        {urutanRute >= 0 && (
                          <span
                            className="absolute -left-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-brand text-[11px] font-bold tabular-nums text-fg-inverse ring-2 ring-card"
                            title={`Urutan ${urutanRute + 1} di usulan rute hari ini`}
                          >
                            {urutanRute + 1}
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                          <span className="whitespace-nowrap text-[11px] font-semibold tabular-nums text-fg-muted">
                            {t.kode} · {jrk.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km
                          </span>
                          <BadgeStatusTugasOpd status={t.status} mulaiDikerjakanPada={info?.mulaiDikerjakanPada} jenisUlang={info?.jenisUlang} />
                        </span>
                        <JudulAduan className="mt-0.5" kategori={t.kategoriNama} jenis={info?.jenisKerusakan} laporanUlang={info?.laporanUlang} kelasJudul="text-[13.5px]" />
                        <span className="mt-0.5 block truncate text-[12px] text-fg-muted-strong">
                          {[t.alamat, info?.kecamatanNama ? `Kec. ${info.kecamatanNama}` : null].filter(Boolean).join(", ") || "Lokasi belum terisi"}
                        </span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-fg-muted">
                          <PilPrioritasOpd skor={t.skorPrioritas} />
                          <TeksSisaHari sisaHari={t.sisaHari} status={t.status} />
                          {urutanRute < 0 && rute.urutan.length > 0 && (
                            <span className="w-full text-[11px] text-fg-muted">Di luar rute hari ini</span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}

          {rute.urutan.length > 0 && (
            <footer className="border-t border-border bg-page p-4">
              <p className="text-[13.5px] font-semibold text-fg">Usulan rute hari ini</p>
              <p className="mt-0.5 text-[12px] text-fg-muted">
                {rute.urutan.length} titik ·{" "}
                {rute.totalKm.toLocaleString("id-ID", { maximumFractionDigits: 1 })} km · ± {estimasiJam} jam
              </p>
              {urlGoogleMaps && (
                <a
                  href={urlGoogleMaps}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-control border border-border bg-card px-3 text-[13.5px] font-semibold text-fg transition-[background-color,transform] hover:bg-subtle active:scale-[0.98]"
                >
                  <Route className="h-4 w-4 text-brand" strokeWidth={2} aria-hidden="true" />
                  Buka Rute di Google Maps
                </a>
              )}
            </footer>
          )}
        </section>

        <KanvasPetaRute
          daftar={tersaring}
          urutanRute={rute.urutan}
          dipilih={tugasDipilih}
          infoAduan={infoAduan}
          singkatanOpd={opd.singkatan}
          onPilih={setDipilihId}
          onTutupPopup={() => setDipilihId(null)}
        />
      </div>
    </HalamanOpd>
  );
}

function KanvasPetaRute({
  daftar,
  urutanRute,
  dipilih,
  infoAduan,
  singkatanOpd,
  onPilih,
  onTutupPopup,
}: {
  daftar: TugasAktif[];
  urutanRute: TugasAktif[];
  dipilih: TugasAktif | null;
  infoAduan: Record<string, InfoTampilanAduan>;
  singkatanOpd: string;
  onPilih: (id: string) => void;
  onTutupPopup: () => void;
}) {
  const wadah = React.useRef<HTMLDivElement>(null);
  const tingkatDari = useTingkatPrioritas();
  const petaRef = React.useRef<PetaMapLibre | null>(null);
  const markersRef = React.useRef<{ remove: () => void }[]>([]);
  const [siap, setSiap] = React.useState(false);
  const [posisiPopup, setPosisiPopup] = React.useState<{ x: number; y: number } | null>(null);
  const onPilihRef = React.useRef(onPilih);
  const lokasi = useLokasiPenting();
  const { daftar: semuaKantor, sendiri: kantorSendiri } = useKantorOpd();
  const KANTOR_DINAS = React.useMemo(() => (kantorSendiri ? { lat: kantorSendiri.lat, lng: kantorSendiri.lng } : PUSAT_KOTA), [kantorSendiri]);
  const lepasKantor = React.useRef<() => void>(() => {});
  const aturLokasi = React.useRef<(tampil: boolean) => void>(() => {});
  const [tampilLokasi, setTampilLokasi] = React.useState(true);
  const tampilRef = React.useRef(tampilLokasi);
  React.useEffect(() => {
    tampilRef.current = tampilLokasi;
    aturLokasi.current(tampilLokasi);
  }, [tampilLokasi]);

  /** Bingkai peta agar kantor dan semua tugas tersaring terlihat. */
  const bingkaiSemua = React.useCallback(
    (durasi = 600) => {
      const p = petaRef.current;
      if (!p) return;
      const titik = [KANTOR_DINAS, ...daftar.map((t) => t.titik)];
      const lng = titik.map((t) => t.lng);
      const lat = titik.map((t) => t.lat);
      p.fitBounds(
        [
          [Math.min(...lng), Math.min(...lat)],
          [Math.max(...lng), Math.max(...lat)],
        ],
        { padding: { top: 56, bottom: 56, left: 56, right: 56 }, maxZoom: 14.5, duration: durasi },
      );
    },
    [daftar, KANTOR_DINAS],
  );

  React.useEffect(() => {
    onPilihRef.current = onPilih;
  });

  // Inisialisasi MapLibre sekali
  React.useEffect(() => {
    let batal = false;
    import("maplibre-gl")
      .then((maplibregl) => {
        if (batal || !wadah.current) return;
        maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        const p = new maplibregl.Map({
          container: wadah.current,
          center: [KANTOR_DINAS.lng, KANTOR_DINAS.lat],
          zoom: 12.2,
          attributionControl: { compact: true },
        });
        pasangGayaPetaLembut(p);
        petaRef.current = p;
        p.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

        p.on("load", () => {
          if (batal) return;
          aturLokasi.current = pasangLokasiPenting(p, maplibregl, lokasi);
          aturLokasi.current(tampilRef.current);
          p.addSource("garis-rute", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
          });
          p.addLayer({
            id: "lapis-rute",
            type: "line",
            source: "garis-rute",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: {
              "line-color": "#0F2C59",
              "line-width": 2.5,
              "line-dasharray": [2.5, 2.5],
            },
          });
          setSiap(true);
        });
      })
      .catch(() => {});

    return () => {
      batal = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      petaRef.current?.remove();
      petaRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- peta dibuat sekali; data lokasi dari layout tetap.
  }, []);

  // Perbarui marker & garis rute saat saringan berubah
  React.useEffect(() => {
    const p = petaRef.current;
    if (!siap || !p) return;
    let aktif = true;

    import("maplibre-gl").then((maplibregl) => {
      if (!aktif || !petaRef.current) return;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      // Garis usulan rute dari Kantor OPD -> titik 1..k
      const src = p.getSource("garis-rute") as GeoJSONSource | undefined;
      if (src) {
        const koords: [number, number][] =
          urutanRute.length > 0
            ? [[KANTOR_DINAS.lng, KANTOR_DINAS.lat], ...urutanRute.map((r) => [r.titik.lng, r.titik.lat] as [number, number])]
            : [];
        src.setData({
          type: "FeatureCollection",
          features:
            koords.length >= 2
              ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: koords } }]
              : [],
        });
      }

      // Marker Kantor OPD
      // Kantor sendiri (navy) + kantor OPD lain (abu kecil). Belum diisi admin: ikon di pusat kota.
      lepasKantor.current();
      if (kantorSendiri) {
        lepasKantor.current = pasangKantorOpd(p, maplibregl, semuaKantor, { sendiriId: kantorSendiri.id });
      } else {
        const kantorEl = buatElemenKantor(`Kantor ${singkatanOpd}`, "utama", "Titik kantor belum diatur admin");
        const m = new maplibregl.Marker({ element: kantorEl }).setLngLat([KANTOR_DINAS.lng, KANTOR_DINAS.lat]).addTo(p);
        lepasKantor.current = pasangKantorOpd(p, maplibregl, semuaKantor, { sendiriId: "__tidak_ada__" });
        const lepasLain = lepasKantor.current;
        lepasKantor.current = () => {
          m.remove();
          lepasLain();
        };
      }

      // Marker tugas
      daftar.forEach((t) => {
        const idxRute = urutanRute.findIndex((r) => r.id === t.id);
        if (adalahSelesai(t.status)) return; // aturan peta semua peran: aduan selesai tidak digambar
        const el = buatPenandaAduan({
          status: t.status,
          tingkat: tingkatDari(t.skorPrioritas),
          nomor: idxRute >= 0 ? idxRute + 1 : null,
          dipilih: dipilih?.id === t.id,
          ukuran: idxRute >= 0 ? 26 : 22,
          label: `${t.kode} ${t.kategoriNama}`,
        });
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          onPilihRef.current(t.id);
        });
        markersRef.current.push(new maplibregl.Marker({ element: el }).setLngLat([t.titik.lng, t.titik.lat]).addTo(p));
      });
    });

    return () => {
      aktif = false;
    };
  }, [daftar, urutanRute, dipilih?.id, siap, singkatanOpd, tingkatDari, KANTOR_DINAS, kantorSendiri, semuaKantor]);

  // Saat saringan berubah (dan tidak ada yang dipilih), bingkai ulang semua titik.
  React.useEffect(() => {
    if (siap && !dipilih) bingkaiSemua(petaRef.current?.loaded() ? 600 : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siap, daftar]);

  // Fokus & proyeksi popup di samping titik terpilih
  React.useEffect(() => {
    const p = petaRef.current;
    if (!siap || !p || !dipilih) {
      setPosisiPopup(null);
      return;
    }
    p.easeTo({ center: [dipilih.titik.lng, dipilih.titik.lat], zoom: Math.max(p.getZoom(), 14.5), duration: 550 });
    const sinkron = () => {
      const pt = p.project([dipilih.titik.lng, dipilih.titik.lat]);
      setPosisiPopup({ x: pt.x, y: pt.y });
    };
    sinkron();
    p.on("move", sinkron);
    return () => {
      p.off("move", sinkron);
    };
  }, [dipilih, siap]);

  const info = dipilih ? infoAduan[dipilih.id] : undefined;
  const terdekat = dipilih ? lokasiTerdekat(dipilih.titik, lokasi, 500) : null;

  return (
    <div className="relative min-h-[480px] min-w-0 flex-1 overflow-hidden rounded-card border border-border bg-[#EAF0F7]">
      <div ref={wadah} className="h-full min-h-[480px] w-full" role="region" aria-label="Peta lokasi tugas aktif OPD" />
      <TombolLokasiPenting
        legendaTambahan={<LegendaPetaPopover />}
        jumlah={lokasi.length}
        tampil={tampilLokasi}
        onUbah={setTampilLokasi}
        className="absolute left-2.5 top-2.5"
      />
      <button
        type="button"
        onClick={() => {
          onTutupPopup();
          bingkaiSemua();
        }}
        title="Tampilkan semua tugas"
        aria-label="Tampilkan semua tugas"
        className="absolute bottom-2.5 left-2.5 z-[2] grid h-8 w-8 cursor-pointer place-items-center rounded-control bg-card text-fg-muted-strong shadow-sm ring-1 ring-border transition-colors hover:bg-subtle hover:text-fg"
      >
        <LocateFixed size={16} aria-hidden="true" />
      </button>

      <AnimatePresence>{dipilih && posisiPopup && (
        <motion.div key={dipilih.id} {...GERAK_POPUP_PETA}
          style={{
            left: `clamp(12px, ${Math.round(posisiPopup.x + 18)}px, calc(100% - 328px))`,
            top: `clamp(12px, ${Math.round(posisiPopup.y - 90)}px, calc(100% - 340px))`,
          }}
          className="absolute z-20 w-[316px] overflow-hidden rounded-card border border-border bg-card shadow-[0_12px_28px_-8px_rgb(15_23_42/0.25)]"
        >
          {/* Kerangka popup sama dengan peta admin/petugas/publik; badge & baris versi OPD. */}
          <PopupAduanPublik
            varian="ringkas"
            className="w-full"
            onTutup={onTutupPopup}
            a={{
              kode: dipilih.kode,
              kategoriNama: dipilih.kategoriNama,
              jenisKerusakan: info?.jenisKerusakan,
              status: dipilih.status,
              belumTerverifikasi: false,
              alamat: [dipilih.alamat, info?.kecamatanNama ? `Kec. ${info.kecamatanNama}` : null].filter(Boolean).join(", ") || "Lokasi belum terisi",
              fotoSrc: info?.fotoUrl ?? null,
              hrefDetail: `/opd/tugas/${dipilih.id}?dari=peta-tugas`,
              labelDetail: "Buka Detail Tugas",
              hrefNavigasi: `https://www.google.com/maps/dir/?api=1&destination=${dipilih.titik.lat},${dipilih.titik.lng}`,
            }}
            slot={{
              status: (
                <BadgeStatusTugasOpd
                  status={dipilih.status}
                  mulaiDikerjakanPada={info?.mulaiDikerjakanPada}
                  jenisUlang={info?.jenisUlang}
                />
              ),
              prioritas: <PilPrioritasOpd skor={dipilih.skorPrioritas} />,
              info: <TeksSisaHari sisaHari={dipilih.sisaHari} status={dipilih.status} />,
              baris: [
                { ikon: UserRound, isi: dipilih.petugasNama ?? "Belum ada petugas" },
                ...(terdekat
                  ? [{ ikon: Building2, isi: `${terdekat.dalamRadius ? "Dalam radius" : "Dekat"} ${terdekat.l.nama} · ${Math.round(terdekat.jarak)} m` }]
                  : []),
              ],
            }}
          />
        </motion.div>
      )}</AnimatePresence>
    </div>
  );
}
