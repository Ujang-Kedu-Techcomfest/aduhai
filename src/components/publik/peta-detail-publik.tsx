"use client";

import * as React from "react";
import Link from "next/link";
import { MapPin, Maximize2 } from "lucide-react";
import { Button, ResponsiveDialog } from "@/components/ui";
import { PetaPilihLokasi } from "@/components/warga/peta-pilih-lokasi";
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
  lokasiPenting = [],
  tautanPetaSebaran,
}: {
  kode: string;
  alamat: string;
  lat: number;
  lng: number;
  lokasiPenting?: LokasiPeta[];
  tautanPetaSebaran?: string;
}) {
  const [terbuka, setTerbuka] = React.useState(false);

  return (
    <>
      <section className="flex flex-col overflow-hidden rounded-large border border-border bg-card shadow-card">
        <div className="flex items-center justify-between gap-2 bg-brand px-5 py-3 text-fg-inverse">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#CA8A04]" aria-hidden="true" />
            <h2 className="text-base font-semibold">Lokasi Kejadian</h2>
          </div>
          <button
            type="button"
            onClick={() => setTerbuka(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-control bg-white/15 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Perbesar</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 p-4">
          <div className="group relative overflow-hidden rounded-card">
            <PetaPilihLokasi
              lat={lat}
              lng={lng}
              interaktif={false}
              tinggiClass="h-52"
              lokasiPenting={lokasiPenting}
            />
            <button
              type="button"
              onClick={() => setTerbuka(true)}
              aria-label={`Perbesar peta lokasi aduan ${kode}`}
              className="absolute inset-0 cursor-pointer bg-black/0 transition-colors group-hover:bg-black/10"
            />
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-control border border-border bg-card/95 px-2.5 py-1 text-xs font-semibold text-brand shadow-xs">
              <Maximize2 className="h-3 w-3" aria-hidden="true" />
              <span>Klik peta untuk perbesar</span>
            </span>
          </div>

          <div className="space-y-1 px-1">
            <p className="text-sm font-semibold text-fg">{alamat}</p>
            <p className="text-xs text-fg-muted tabular-nums">
              Koordinat: {lat.toFixed(5)}, {lng.toFixed(5)}
            </p>
          </div>
        </div>
      </section>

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
          lat={lat}
          lng={lng}
          interaktif
          hanyaLihat
          zoom={17}
          posisiKontrol="top-right"
          tinggiClass="h-[340px] sm:h-[420px]"
          lokasiPenting={lokasiPenting}
          tampilkanKontrolLokasi={lokasiPenting.length > 0}
        />
      </ResponsiveDialog>
    </>
  );
}
