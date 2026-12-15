"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/cn";

export type FotoGaleri = { src: string; label: string };

/**
 * Penampil foto layar penuh (lightbox). Ketuk foto untuk zoom 2,5x di titik yang diketuk, geser untuk
 * melihat bagian lain saat zoom. Panah atau usap kiri/kanan untuk pindah foto; Esc, tombol tutup, atau
 * klik latar untuk menutup.
 */
export function LihatFoto({
  foto,
  indeks,
  onTutup,
  onPindah,
}: {
  foto: FotoGaleri[];
  /** Foto yang dibuka; null = tertutup. */
  indeks: number | null;
  onTutup: () => void;
  onPindah: (indeks: number) => void;
}) {
  // Zoom terikat ke foto yang sedang dibuka, jadi pindah foto otomatis kembali ke ukuran normal.
  const [zoomDi, setZoomDi] = React.useState<number | null>(null);
  const zoom = indeks !== null && zoomDi === indeks;
  const ubahZoom = () => setZoomDi(zoom ? null : indeks);
  const [asal, setAsal] = React.useState({ x: 50, y: 50 });
  const tutupRef = React.useRef<HTMLButtonElement>(null);
  const sentuhX = React.useRef<number | null>(null);
  // Portal hanya setelah terpasang di browser (server dan hidrasi pertama selalu kosong).
  const diBrowser = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const buka = indeks !== null && foto[indeks] !== undefined;
  const banyak = foto.length > 1;

  const pindah = React.useCallback(
    (arah: 1 | -1) => {
      if (indeks === null || !banyak) return;
      onPindah((indeks + arah + foto.length) % foto.length);
    },
    [indeks, banyak, foto.length, onPindah],
  );

  React.useEffect(() => {
    if (!buka) return;
    const sebelumnya = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    tutupRef.current?.focus();
    const tombol = (e: KeyboardEvent) => {
      if (e.key === "Escape") onTutup();
      else if (e.key === "ArrowRight") pindah(1);
      else if (e.key === "ArrowLeft") pindah(-1);
    };
    window.addEventListener("keydown", tombol);
    return () => {
      window.removeEventListener("keydown", tombol);
      document.body.style.overflow = overflow;
      sebelumnya?.focus?.();
    };
  }, [buka, onTutup, pindah]);

  if (!buka || !diBrowser) return null;
  const f = foto[indeks];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={f.label}
      className="fixed inset-0 z-[100] flex flex-col bg-black/90"
      onClick={onTutup}
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 text-white">
        <p className="min-w-0 truncate text-[14px] font-semibold">
          {f.label}
          {banyak && <span className="ml-2 font-normal text-white/60">{indeks + 1}/{foto.length}</span>}
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAsal({ x: 50, y: 50 });
              ubahZoom();
            }}
            aria-label={zoom ? "Perkecil foto" : "Perbesar foto"}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full hover:bg-white/10"
          >
            {zoom ? <ZoomOut className="h-5 w-5" aria-hidden="true" /> : <ZoomIn className="h-5 w-5" aria-hidden="true" />}
          </button>
          <button
            ref={tutupRef}
            type="button"
            onClick={onTutup}
            aria-label="Tutup foto"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full hover:bg-white/10"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        className={cn("relative flex-1", zoom ? "overflow-auto" : "overflow-hidden")}
        onTouchStart={(e) => {
          sentuhX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const awal = sentuhX.current;
          sentuhX.current = null;
          const akhir = e.changedTouches[0]?.clientX;
          if (zoom || awal === null || akhir === undefined) return;
          if (Math.abs(akhir - awal) > 50) pindah(akhir < awal ? 1 : -1);
        }}
      >
        <div className="flex h-full w-full items-center justify-center p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={f.src}
            alt={f.label}
            draggable={false}
            onClick={(e) => {
              e.stopPropagation();
              const r = e.currentTarget.getBoundingClientRect();
              setAsal({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
              ubahZoom();
            }}
            style={{ transformOrigin: `${asal.x}% ${asal.y}%` }}
            className={cn(
              "max-h-full max-w-full select-none object-contain transition-transform duration-200 motion-reduce:transition-none",
              zoom ? "scale-[2.5] cursor-zoom-out" : "cursor-zoom-in",
            )}
          />
        </div>

        {banyak && !zoom && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                pindah(-1);
              }}
              aria-label="Foto sebelumnya"
              className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                pindah(1);
              }}
              aria-label="Foto berikutnya"
              className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
            >
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {banyak && (
        <div className="flex justify-center gap-2 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3" onClick={(e) => e.stopPropagation()}>
          {foto.map((x, i) => (
            <button
              key={x.src + i}
              type="button"
              onClick={() => onPindah(i)}
              aria-label={`Lihat ${x.label}`}
              aria-current={i === indeks}
              className={cn(
                "h-12 w-16 cursor-pointer overflow-hidden rounded-md ring-2 transition",
                i === indeks ? "ring-white" : "opacity-60 ring-transparent hover:opacity-100",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
