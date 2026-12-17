"use client";

import * as React from "react";
import Image from "next/image";
import { Camera } from "lucide-react";
import { TombolFotoZoom, type FotoGaleri } from "@/components/ui/lihat-foto";

export function FotoPublikKartu({
  src,
  alt,
  pesanKosong = "Foto belum tersedia",
  galeri,
  indeksAwal = 0,
}: {
  src: string | null;
  alt: string;
  pesanKosong?: string;
  galeri?: FotoGaleri[];
  indeksAwal?: number;
}) {
  const [gagalSrc, setGagalSrc] = React.useState<string | null>(null);
  const tampilkanFoto = Boolean(src) && gagalSrc !== src;
  const daftarFoto = React.useMemo<FotoGaleri[]>(
    () => (galeri && galeri.length > 0 ? galeri : src ? [{ src, label: alt }] : []),
    [galeri, src, alt],
  );
  const idx = galeri && galeri.length > 0 ? indeksAwal : 0;

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-card border border-border bg-subtle">
      {tampilkanFoto && src ? (
        <TombolFotoZoom
          foto={daftarFoto}
          indeksAwal={idx}
          ariaLabel={`Perbesar ${alt}`}
          className="relative block h-full w-full"
        >
          <Image
            src={src}
            alt={alt}
            fill
            unoptimized
            className="object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            onError={() => setGagalSrc(src)}
          />
        </TombolFotoZoom>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-fg-muted">
          <Camera className="h-8 w-8 opacity-65" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-xs font-medium">{pesanKosong}</span>
        </div>
      )}
    </div>
  );
}
