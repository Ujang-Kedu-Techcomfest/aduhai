"use client";

import * as React from "react";
import Image from "next/image";
import { Camera } from "lucide-react";

export function FotoPublikKartu({
  src,
  alt,
  pesanKosong = "Foto belum tersedia",
}: {
  src: string | null;
  alt: string;
  pesanKosong?: string;
}) {
  const [gagalSrc, setGagalSrc] = React.useState<string | null>(null);
  const tampilkanFoto = Boolean(src) && gagalSrc !== src;

  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-card border border-border bg-subtle">
      {tampilkanFoto && src ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          className="object-cover"
          onError={() => setGagalSrc(src)}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-fg-muted">
          <Camera className="h-8 w-8 opacity-65" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-xs font-medium">{pesanKosong}</span>
        </div>
      )}
    </div>
  );
}
