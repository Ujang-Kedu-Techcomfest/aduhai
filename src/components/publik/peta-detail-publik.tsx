"use client";

import * as React from "react";
import Link from "next/link";
import { MapPin, Maximize2, Navigation } from "lucide-react";
import { KartuDetail } from "@/components/aduan/kartu-detail";
import { Button, ResponsiveDialog } from "@/components/ui";
import { PetaPilihLokasi, type TitikPendukungPeta } from "@/components/warga/peta-pilih-lokasi";
import type { LokasiPeta } from "@/server/dal/admin-kelola";

/**
 * Kartu lokasi kejadian pada detail aduan: menampilkan pratinjau peta langsung
 * di halaman detail dan dapat diklik untuk memperbesar peta interaktif di jendela dialog.
 */
export function PetaDetailLokasi({
  kode,
  alamat,
  lat,
  lng,
  titikUtama = { lat, lng },
  titikPendukung = [],
  lokasiPenting = [],
  tautanPetaSebaran,
  className,
}: {
  kode: string;
  alamat: string;
  lat: number;
  lng: number;
  /** Titik aduan utama bila kartu ini menampilkan laporan pendukung (alamat dan koordinatnya beda dari utama). */
  titikUtama?: { lat: number; lng: number };
  titikPendukung?: TitikPendukungPeta[];
  lokasiPenting?: LokasiPeta[];
  tautanPetaSebaran?: string;
  className?: string;
}) {
  const [terbuka, setTerbuka] = React.useState(false);

  return (
    <>
      <KartuDetail
        ikon={MapPin}
        judul="Lokasi"
        className={className}
        kanan={
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-card px-3.5 text-[13px] font-semibold text-fg transition-colors hover:bg-subtle"
          >
            <Navigation className="h-3.5 w-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
            Buka Navigasi
          </a>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="group relative overflow-hidden rounded-card">
            <PetaPilihLokasi
              lat={titikUtama.lat}
              lng={titikUtama.lng}
              titikPendukung={titikPendukung}
              interaktif={false}
              tinggiClass="h-64"
              lokasiPenting={lokasiPenting}
            />
            <button
              type="button"
              onClick={() => setTerbuka(true)}
              aria-label={`Perbesar peta lokasi aduan ${kode}`}
              className="absolute inset-0 cursor-pointer bg-black/0 transition-colors group-hover:bg-black/10"
            />
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-control border border-border bg-card/95 px-2.5 py-1 text-xs font-semibold text-brand shadow-xs">
              <Maximize2 className="h-3 w-3" aria-hidden="true" />
              <span>Klik peta untuk perbesar</span>
            </span>
          </div>

          <LegendaTitik titik={titikPendukung} />
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-fg">{alamat}</p>
            <p className="text-xs text-fg-muted tabular-nums">
              Koordinat: {lat.toFixed(5)}, {lng.toFixed(5)}
            </p>
          </div>
        </div>
      </KartuDetail>

      <ResponsiveDialog
        terbuka={terbuka}
        onTutup={() => setTerbuka(false)}
        judul={`Lokasi Aduan #${kode}`}
        deskripsi={alamat}
        ukuran="lg"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-fg-muted tabular-nums">
              Koordinat: {lat.toFixed(5)}, {lng.toFixed(5)} · Geser atau zoom untuk melihat sekitar lokasi
            </span>
            <div className="flex items-center gap-2">
              {tautanPetaSebaran && (
                <Link
                  href={tautanPetaSebaran}
                  className="inline-flex h-9 items-center rounded-control border border-border bg-card px-3 text-xs font-semibold text-brand hover:bg-subtle"
                >
                  Buka Peta Sebaran
                </Link>
              )}
              <Button size="sm" onClick={() => setTerbuka(false)}>
                Tutup
              </Button>
            </div>
          </div>
        }
      >
        <PetaPilihLokasi
          lat={titikUtama.lat}
          lng={titikUtama.lng}
          titikPendukung={titikPendukung}
          interaktif
          hanyaLihat
          zoom={17}
          posisiKontrol="top-right"
          tinggiClass="h-[340px] sm:h-[420px]"
          lokasiPenting={lokasiPenting}
          tampilkanKontrolLokasi={lokasiPenting.length > 0}
        />
        <LegendaTitik titik={titikPendukung} className="mt-3" />
      </ResponsiveDialog>
    </>
  );
}

/** Arti warna titik; hanya tampil bila ada laporan pendukung. */
function LegendaTitik({ titik, className = "" }: { titik: TitikPendukungPeta[]; className?: string }) {
  if (titik.length === 0) return null;
  const adaAktif = titik.some((t) => t.aktif);
  const lain = titik.filter((t) => !t.aktif).length;
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-fg-muted-strong ${className}`}>
      <li className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" aria-hidden="true" />
        Aduan utama
      </li>
      {adaAktif && (
        <li className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8] ring-[3px] ring-[#1D4ED8]/30" aria-hidden="true" />
          Laporan ini
        </li>
      )}
      {lain > 0 && (
        <li className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" aria-hidden="true" />
          {adaAktif ? "Pendukung lain" : "Laporan pendukung"} ({lain})
        </li>
      )}
      <li className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-full border border-dashed border-[#0F2C59] bg-[#0F2C59]/10" aria-hidden="true" />
        Radius 20 m
      </li>
    </ul>
  );
}
