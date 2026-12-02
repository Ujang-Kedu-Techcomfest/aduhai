"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { LocateFixed, MapPin, Search, X } from "lucide-react";
import { Button } from "@/components/ui";
import {
  cariLokasiSemarang,
  perkirakanAlamatDariKoordinat,
  reverseGeocodeKoordinat,
  type TitikLokasiSemarang,
} from "./lapor-helper";
import { PetaPilihLokasi } from "./peta-pilih-lokasi";

export interface ModalPilihLokasiProps {
  terbuka: boolean;
  latAwal: number;
  lngAwal: number;
  alamatAwal: string;
  onTutup: () => void;
  onSimpan: (hasil: { lat: number; lng: number; alamat: string }) => void;
}

interface HasilNominatim {
  display_name: string;
  lat: string;
  lon: string;
}

/**
 * Jendela peta lebar bergaya "Atur Pin Lokasi" dengan pencarian lokasi Semarang,
 * tombol Lokasi Saat Ini (GPS), dan peta interaktif klik/geser pin.
 */
export function ModalPilihLokasi({
  terbuka,
  latAwal,
  lngAwal,
  alamatAwal,
  onTutup,
  onSimpan,
}: ModalPilihLokasiProps) {
  const kurangiGerak = useReducedMotion();

  return (
    <AnimatePresence>
      {terbuka && (
        <KontenModalPilihLokasi
          latAwal={latAwal}
          lngAwal={lngAwal}
          alamatAwal={alamatAwal}
          kurangiGerak={Boolean(kurangiGerak)}
          onTutup={onTutup}
          onSimpan={onSimpan}
        />
      )}
    </AnimatePresence>
  );
}

function KontenModalPilihLokasi({
  latAwal,
  lngAwal,
  alamatAwal,
  kurangiGerak,
  onTutup,
  onSimpan,
}: {
  latAwal: number;
  lngAwal: number;
  alamatAwal: string;
  kurangiGerak: boolean;
  onTutup: () => void;
  onSimpan: (hasil: { lat: number; lng: number; alamat: string }) => void;
}) {
  const [draftLat, setDraftLat] = React.useState(latAwal);
  const [draftLng, setDraftLng] = React.useState(lngAwal);
  const [draftAlamat, setDraftAlamat] = React.useState(alamatAwal);
  const [kueriCari, setKueriCari] = React.useState(alamatAwal);
  const [saranTerbuka, setSaranTerbuka] = React.useState(false);
  const [sedangCariJaringan, setSedangCariJaringan] = React.useState(false);
  const [hasilNominatim, setHasilNominatim] = React.useState<
    TitikLokasiSemarang[]
  >([]);
  const [sedangGps, setSedangGps] = React.useState(false);
  const [sedangReverseGeocode, setSedangReverseGeocode] = React.useState(false);
  const abortReverseRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => {
      abortReverseRef.current?.abort();
    };
  }, []);

  // Tutup dengan Escape & kunci scroll latar saat terbuka
  React.useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onTutup();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onTutup]);

  const saranLokal = React.useMemo(
    () => cariLokasiSemarang(kueriCari),
    [kueriCari],
  );

  const daftarSaran = React.useMemo(() => {
    if (hasilNominatim.length > 0 && kueriCari.trim().length > 0) {
      return [...hasilNominatim, ...saranLokal].slice(0, 6);
    }
    return saranLokal;
  }, [hasilNominatim, saranLokal, kueriCari]);

  function pilihTitikSaran(item: TitikLokasiSemarang) {
    setDraftLat(item.lat);
    setDraftLng(item.lng);
    setDraftAlamat(item.alamat);
    setKueriCari(item.alamat);
    setSaranTerbuka(false);
  }

  async function perbaruiAlamatDariKoordinat(nextLat: number, nextLng: number) {
    abortReverseRef.current?.abort();
    const controller = new AbortController();
    abortReverseRef.current = controller;

    setSedangReverseGeocode(true);
    const hasil = await reverseGeocodeKoordinat(
      nextLat,
      nextLng,
      controller.signal,
    );
    if (controller.signal.aborted) return;

    const finalAlamat =
      hasil?.alamat ?? perkirakanAlamatDariKoordinat(nextLat, nextLng).alamat;
    setDraftAlamat(finalAlamat);
    setKueriCari(finalAlamat);
    setSedangReverseGeocode(false);
  }

  function handlePinBerubah(nextLat: number, nextLng: number) {
    setDraftLat(nextLat);
    setDraftLng(nextLng);
    setSaranTerbuka(false);
    void perbaruiAlamatDariKoordinat(nextLat, nextLng);
  }

  async function handleCariLokasiSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = kueriCari.trim();
    if (!q) return;

    setSedangCariJaringan(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&accept-language=id&q=${encodeURIComponent(
        `${q} Semarang`,
      )}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as HasilNominatim[];
        const dipetakan: TitikLokasiSemarang[] = data.map((d, idx) => ({
          id: `nom-${idx}-${d.lat}`,
          nama: d.display_name.split(",")[0] ?? q,
          alamat: d.display_name.split(",").slice(0, 3).join(",").trim(),
          kecamatan: "Semarang",
          lat: Number(Number(d.lat).toFixed(4)),
          lng: Number(Number(d.lon).toFixed(4)),
        }));
        setHasilNominatim(dipetakan);
        if (dipetakan.length > 0) {
          pilihTitikSaran(dipetakan[0]);
          return;
        }
      }
    } catch {
      // Lanjut fallback ke daftar lokasi Semarang lokal bila offline
    } finally {
      setSedangCariJaringan(false);
    }

    const lokal = cariLokasiSemarang(q);
    if (lokal.length > 0) {
      pilihTitikSaran(lokal[0]);
    } else {
      setSaranTerbuka(true);
    }
  }

  function handleLokasiSaatIni() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return;
    }
    setSedangGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(4));
        const nextLng = Number(pos.coords.longitude.toFixed(4));
        setDraftLat(nextLat);
        setDraftLng(nextLng);
        setSaranTerbuka(false);
        setSedangGps(false);
        void perbaruiAlamatDariKoordinat(nextLat, nextLng);
      },
      () => {
        setDraftLat(-7.0014);
        setDraftLng(110.4281);
        setDraftAlamat("Jl. Pandanaran No.45, Pekunden, Kec. Semarang Tengah");
        setKueriCari("Jl. Pandanaran No.45, Pekunden, Kec. Semarang Tengah");
        setSedangGps(false);
      },
      { enableHighAccuracy: true, timeout: 4500 },
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cari dan Sesuaikan Lokasi di Peta"
    >
      {/* Backdrop */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: kurangiGerak ? 0 : 0.18 }}
        onClick={onTutup}
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
      />

      {/* Panel Peta Besar */}
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: kurangiGerak ? 0 : 0.2 }}
        className="relative z-10 flex w-full max-w-[920px] flex-col overflow-hidden rounded-t-large sm:rounded-large border border-border bg-card shadow-xl"
      >
        {/* Header Navy (sesuai referensi) */}
        <div className="flex items-center justify-between bg-brand px-5 py-3.5 text-fg-inverse">
          <div className="flex items-center gap-2.5 text-sm sm:text-base font-bold">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Cari dan Sesuaikan Lokasi di Peta</span>
          </div>
          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup jendela peta"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-control text-white/80 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Area Peta + Kontrol Mengambang Search & Lokasi Saat Ini */}
        <div className="relative">
          <PetaPilihLokasi
            lat={draftLat}
            lng={draftLng}
            onChangeKoordinat={handlePinBerubah}
            tinggiClass="h-[370px] sm:h-[450px] rounded-none border-0"
            interaktif
            posisiKontrol="bottom-right"
            zoom={16}
          />

          {/* Overlay Bar Pencarian & Lokasi Saat Ini di Bagian Atas Peta */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-2 sm:inset-x-4 sm:top-4 sm:flex-row sm:items-start">
            <div className="pointer-events-auto relative flex-1">
              <form
                onSubmit={handleCariLokasiSubmit}
                className="flex h-11 items-center gap-2 rounded-control border border-border bg-card px-3.5 shadow-md focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20"
              >
                <Search
                  className="h-4 w-4 shrink-0 text-fg-muted"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={kueriCari}
                  onFocus={() => setSaranTerbuka(true)}
                  onChange={(e) => {
                    setKueriCari(e.target.value);
                    setSaranTerbuka(true);
                  }}
                  placeholder="Cari nama jalan, kelurahan, atau landmark Semarang..."
                  className="w-full bg-transparent text-sm text-fg placeholder:text-fg-muted focus:outline-none"
                />
                {kueriCari && (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => {
                      setKueriCari("");
                      setHasilNominatim([]);
                      setSaranTerbuka(true);
                    }}
                    className="cursor-pointer rounded p-1 text-fg-muted hover:bg-subtle hover:text-fg"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={sedangCariJaringan}
                  className="shrink-0 cursor-pointer rounded-control bg-brand px-3 py-1.5 text-xs font-semibold text-fg-inverse transition-colors hover:bg-brand-hover disabled:opacity-60"
                >
                  {sedangCariJaringan ? "Mencari..." : "Cari"}
                </button>
              </form>

              {/* Dropdown Rekomendasi Lokasi */}
              {saranTerbuka && daftarSaran.length > 0 && (
                <div className="mt-1.5 max-h-56 overflow-y-auto rounded-control border border-border bg-card p-1 shadow-lg">
                  {daftarSaran.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => pilihTitikSaran(item)}
                      className="flex w-full cursor-pointer items-start gap-2.5 rounded-control px-3 py-2 text-left transition-colors hover:bg-selection-bg"
                    >
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs sm:text-sm font-semibold text-fg">
                          {item.nama}
                        </div>
                        <div className="truncate text-[11px] text-fg-muted-strong">
                          {item.alamat}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLokasiSaatIni}
              disabled={sedangGps}
              className="pointer-events-auto inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-xs sm:text-sm font-semibold text-fg shadow-md transition-colors hover:bg-subtle disabled:opacity-60"
            >
              <LocateFixed
                className="h-4 w-4 text-brand"
                aria-hidden="true"
              />
              <span>{sedangGps ? "Membaca GPS..." : "Lokasi Saat Ini"}</span>
            </button>
          </div>

          {/* Petunjuk Kecil Klik / Geser Pin di Kiri Bawah */}
          <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-full bg-card/92 px-3 py-1 text-[11px] font-medium text-fg shadow-sm backdrop-blur-xs">
            Klik peta atau seret pin merah untuk menempelkan titik tepat
          </div>
        </div>

        {/* Footer Lokasi Terpilih + Batal / Simpan Lokasi */}
        <div className="flex flex-col gap-3 border-t border-border bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-medium text-fg-muted-strong">
              <span>Lokasi Terpilih</span>
              {sedangReverseGeocode && (
                <span className="text-[11px] font-semibold text-brand">
                  (Memperbarui nama jalan...)
                </span>
              )}
            </div>
            <div className="truncate text-sm sm:text-[15px] font-bold text-fg">
              {sedangReverseGeocode ? "Mengambil alamat titik pin..." : draftAlamat}
            </div>
            <div className="text-xs text-fg-muted-strong tabular-nums">
              Koordinat: {draftLat.toFixed(4)}, {draftLng.toFixed(4)}
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2.5">
            <Button variant="sekunder" onClick={onTutup}>
              Batal
            </Button>
            <button
              type="button"
              onClick={() => {
                onSimpan({
                  lat: draftLat,
                  lng: draftLng,
                  alamat: draftAlamat,
                });
              }}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-control bg-brand px-5 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover"
            >
              Simpan Lokasi
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
