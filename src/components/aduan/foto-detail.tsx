"use client";

import * as React from "react";
import { ImageOff } from "lucide-react";
import { TombolFotoZoom, type FotoGaleri } from "@/components/ui/lihat-foto";
import { cn } from "@/lib/cn";

/** Satu foto berlabel di halaman detail; klik untuk memperbesar, ada tampilan cadangan bila foto kosong/gagal dimuat. */
export function FotoDetail({
  url,
  label,
  ket,
  galeri,
  indeks,
  lebar = false,
}: {
  url: string | null;
  label: string;
  ket?: React.ReactNode;
  galeri: FotoGaleri[];
  indeks: number;
  /** Foto tunggal selebar kartu (16:9); bawaan 4:3 untuk berdampingan. */
  lebar?: boolean;
}) {
  const [gagal, setGagal] = React.useState<string | null>(null);
  const ada = url && gagal !== url;
  return (
    <figure className="min-w-0">
      <div
        className={cn(
          "relative overflow-hidden rounded-card border border-border bg-subtle",
          lebar ? "aspect-[4/3] sm:aspect-[16/9]" : "aspect-[4/3]",
        )}
      >
        {ada ? (
          <TombolFotoZoom foto={galeri} indeksAwal={indeks} ariaLabel={`Perbesar ${label}`} className="block h-full w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={label}
              onError={() => setGagal(url)}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            />
          </TombolFotoZoom>
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-2 text-fg-muted">
            <ImageOff className="h-7 w-7 opacity-70" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[13px] font-medium">Foto tidak tersedia</span>
          </span>
        )}
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-control bg-black/70 px-2 py-0.5 text-[12px] font-medium text-white">
          {label}
        </span>
      </div>
      {ket && <figcaption className="mt-1.5 text-[12.5px] text-fg-muted">{ket}</figcaption>}
    </figure>
  );
}
