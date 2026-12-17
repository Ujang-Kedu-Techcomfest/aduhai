"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/cn";

export type FotoGaleri = { src: string; label: string };

const SKALA_MIN = 1;
const SKALA_MAKS = 5;
const LANGKAH_ZOOM = 0.5;
const SKALA_CEPAT = 2.5;

type TampilanFoto = {
  indeks: number | null;
  skala: number;
  x: number;
  y: number;
};

type GesturAktif = {
  awalX: number;
  awalY: number;
  akhirX: number;
  akhirY: number;
  geserAwalX: number;
  geserAwalY: number;
  bergerak: boolean;
  targetFoto: boolean;
  pointerType: string;
  pernahPinch: boolean;
  jarakAwal: number;
  tengahAwalX: number;
  tengahAwalY: number;
  skalaAwal: number;
};

/**
 * Penampil foto layar penuh (lightbox).
 * Mendukung zoom in/out bertahap maupun bebas (100%–500%) lewat tombol, roda mouse, trackpad,
 * cubit dua jari (pinch-to-zoom), atau double-click/double-tap, serta geser (drag/pan) bebas ke
 * segala arah saat diperbesar.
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
  // Transform terikat ke indeks foto aktif agar pindah foto otomatis kembali ke 100% di tengah.
  const [tampilan, setTampilan] = React.useState<TampilanFoto>({
    indeks: null,
    skala: 1,
    x: 0,
    y: 0,
  });
  const [sedangGeser, setSedangGeser] = React.useState(false);

  const skala = tampilan.indeks === indeks ? tampilan.skala : 1;
  const geserX = tampilan.indeks === indeks ? tampilan.x : 0;
  const geserY = tampilan.indeks === indeks ? tampilan.y : 0;
  const zoom = skala > 1.001;

  const tutupRef = React.useRef<HTMLButtonElement>(null);
  const wadahRef = React.useRef<HTMLDivElement>(null);
  const imgRef = React.useRef<HTMLImageElement>(null);
  const stateRef = React.useRef<TampilanFoto>({ indeks: null, skala: 1, x: 0, y: 0 });
  const pointerMapRef = React.useRef<Map<number, { x: number; y: number }>>(new Map());
  const gesturRef = React.useRef<GesturAktif | null>(null);
  const tapTerakhirRef = React.useRef<{ waktu: number; x: number; y: number } | null>(null);

  // Portal hanya setelah terpasang di browser (server dan hidrasi pertama selalu kosong).
  const diBrowser = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const buka = indeks !== null && foto[indeks] !== undefined;
  const banyak = foto.length > 1;

  React.useEffect(() => {
    stateRef.current = { indeks, skala, x: geserX, y: geserY };
  }, [indeks, skala, geserX, geserY]);

  const pindah = React.useCallback(
    (arah: 1 | -1) => {
      if (indeks === null || !banyak) return;
      onPindah((indeks + arah + foto.length) % foto.length);
    },
    [indeks, banyak, foto.length, onPindah],
  );

  const batasiGeser = React.useCallback((x: number, y: number, skalaBaru: number) => {
    if (skalaBaru <= 1.001) return { x: 0, y: 0 };
    const wadah = wadahRef.current;
    const img = imgRef.current;
    if (!wadah || !img) return { x, y };
    const maksX = Math.max(0, (img.offsetWidth * skalaBaru - wadah.clientWidth) / 2);
    const maksY = Math.max(0, (img.offsetHeight * skalaBaru - wadah.clientHeight) / 2);
    return {
      x: Math.min(maksX, Math.max(-maksX, x)),
      y: Math.min(maksY, Math.max(-maksY, y)),
    };
  }, []);

  const perbaruiTampilan = React.useCallback((berikut: TampilanFoto) => {
    stateRef.current = berikut;
    setTampilan(berikut);
  }, []);

  const terapkanZoom = React.useCallback(
    (skalaTarget: number, fokusClient?: { x: number; y: number }) => {
      const cur = stateRef.current;
      let skalaBaru = Math.min(SKALA_MAKS, Math.max(SKALA_MIN, skalaTarget));
      if (skalaBaru < 1.02) skalaBaru = 1;

      if (skalaBaru === 1) {
        perbaruiTampilan({ indeks: cur.indeks, skala: 1, x: 0, y: 0 });
        return;
      }

      const rasio = skalaBaru / cur.skala;
      let xBaru = cur.x * rasio;
      let yBaru = cur.y * rasio;

      if (fokusClient && wadahRef.current) {
        const r = wadahRef.current.getBoundingClientRect();
        const fx = fokusClient.x - (r.left + r.width / 2);
        const fy = fokusClient.y - (r.top + r.height / 2);
        xBaru = fx - (fx - cur.x) * rasio;
        yBaru = fy - (fy - cur.y) * rasio;
      }

      const dibatasi = batasiGeser(xBaru, yBaru, skalaBaru);
      perbaruiTampilan({ indeks: cur.indeks, skala: skalaBaru, x: dibatasi.x, y: dibatasi.y });
    },
    [batasiGeser, perbaruiTampilan],
  );

  React.useEffect(() => {
    if (!buka) return;
    const sebelumnya = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    tutupRef.current?.focus();
    const tombol = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        onTutup();
      } else if (e.key === "ArrowRight") pindah(1);
      else if (e.key === "ArrowLeft") pindah(-1);
      else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        terapkanZoom(stateRef.current.skala + LANGKAH_ZOOM);
      } else if (e.key === "-") {
        e.preventDefault();
        terapkanZoom(stateRef.current.skala - LANGKAH_ZOOM);
      } else if (e.key === "0") {
        e.preventDefault();
        terapkanZoom(SKALA_MIN);
      }
    };
    window.addEventListener("keydown", tombol, true);
    return () => {
      window.removeEventListener("keydown", tombol, true);
      document.body.style.overflow = overflow;
      sebelumnya?.focus?.();
    };
  }, [buka, onTutup, pindah, terapkanZoom]);

  React.useEffect(() => {
    if (!buka || !diBrowser) return;
    const el = wadahRef.current;
    if (!el) return;
    const tanganiWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const faktor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025));
      terapkanZoom(stateRef.current.skala * faktor, { x: e.clientX, y: e.clientY });
    };
    el.addEventListener("wheel", tanganiWheel, { passive: false });
    return () => el.removeEventListener("wheel", tanganiWheel);
  }, [buka, diBrowser, terapkanZoom]);

  if (!buka || !diBrowser) return null;
  const f = foto[indeks];

  function tanganiPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Abaikan jika browser menolak pointer capture.
    }
    const peta = pointerMapRef.current;
    peta.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (peta.size === 1) {
      gesturRef.current = {
        awalX: e.clientX,
        awalY: e.clientY,
        akhirX: e.clientX,
        akhirY: e.clientY,
        geserAwalX: stateRef.current.x,
        geserAwalY: stateRef.current.y,
        bergerak: false,
        targetFoto: e.target === imgRef.current,
        pointerType: e.pointerType,
        pernahPinch: false,
        jarakAwal: 0,
        tengahAwalX: e.clientX,
        tengahAwalY: e.clientY,
        skalaAwal: stateRef.current.skala,
      };
    } else if (peta.size === 2) {
      const [p1, p2] = Array.from(peta.values());
      const jarakAwal = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const tengahAwalX = (p1.x + p2.x) / 2;
      const tengahAwalY = (p1.y + p2.y) / 2;
      gesturRef.current = {
        awalX: tengahAwalX,
        awalY: tengahAwalY,
        akhirX: tengahAwalX,
        akhirY: tengahAwalY,
        geserAwalX: stateRef.current.x,
        geserAwalY: stateRef.current.y,
        bergerak: true,
        targetFoto: true,
        pointerType: e.pointerType,
        pernahPinch: true,
        jarakAwal,
        tengahAwalX,
        tengahAwalY,
        skalaAwal: stateRef.current.skala,
      };
      setSedangGeser(true);
    }
  }

  function tanganiPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const peta = pointerMapRef.current;
    if (!peta.has(e.pointerId)) return;
    peta.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesturRef.current;
    if (!g) return;

    if (peta.size >= 2) {
      const [p1, p2] = Array.from(peta.values());
      const jarakKini = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const tengahKiniX = (p1.x + p2.x) / 2;
      const tengahKiniY = (p1.y + p2.y) / 2;
      const skalaBaru = Math.min(SKALA_MAKS, Math.max(SKALA_MIN, g.skalaAwal * (jarakKini / g.jarakAwal)));

      if (skalaBaru <= 1.001) {
        perbaruiTampilan({ indeks: stateRef.current.indeks, skala: 1, x: 0, y: 0 });
        return;
      }

      const wadah = wadahRef.current;
      let xBaru = g.geserAwalX + (tengahKiniX - g.tengahAwalX);
      let yBaru = g.geserAwalY + (tengahKiniY - g.tengahAwalY);
      if (wadah) {
        const r = wadah.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const fx0 = g.tengahAwalX - cx;
        const fy0 = g.tengahAwalY - cy;
        const fx1 = tengahKiniX - cx;
        const fy1 = tengahKiniY - cy;
        const rasio = skalaBaru / g.skalaAwal;
        xBaru = fx1 - (fx0 - g.geserAwalX) * rasio;
        yBaru = fy1 - (fy0 - g.geserAwalY) * rasio;
      }

      const dibatasi = batasiGeser(xBaru, yBaru, skalaBaru);
      perbaruiTampilan({ indeks: stateRef.current.indeks, skala: skalaBaru, x: dibatasi.x, y: dibatasi.y });
      return;
    }

    if (peta.size === 1) {
      const dx = e.clientX - g.awalX;
      const dy = e.clientY - g.awalY;
      g.akhirX = e.clientX;
      g.akhirY = e.clientY;
      if (!g.bergerak && Math.hypot(dx, dy) > 4) {
        g.bergerak = true;
      }
      if (stateRef.current.skala > 1.001) {
        setSedangGeser(true);
        const dibatasi = batasiGeser(g.geserAwalX + dx, g.geserAwalY + dy, stateRef.current.skala);
        perbaruiTampilan({
          indeks: stateRef.current.indeks,
          skala: stateRef.current.skala,
          x: dibatasi.x,
          y: dibatasi.y,
        });
      }
    }
  }

  function tanganiPointerUp(e: React.PointerEvent<HTMLDivElement>, batal = false) {
    const peta = pointerMapRef.current;
    peta.delete(e.pointerId);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Abaikan jika pointer capture sudah lepas.
    }

    const g = gesturRef.current;

    if (peta.size === 1) {
      // Satu jari tersisa setelah pinch: jadikan jangkar baru agar posisi foto tidak melompat.
      const [sisa] = Array.from(peta.values());
      if (g) {
        g.awalX = sisa.x;
        g.awalY = sisa.y;
        g.akhirX = sisa.x;
        g.akhirY = sisa.y;
        g.geserAwalX = stateRef.current.x;
        g.geserAwalY = stateRef.current.y;
        g.bergerak = true;
      }
      return;
    }

    if (peta.size > 1) return;

    setSedangGeser(false);
    gesturRef.current = null;

    if (stateRef.current.skala > 1 && stateRef.current.skala < 1.02) {
      perbaruiTampilan({ indeks: stateRef.current.indeks, skala: 1, x: 0, y: 0 });
    }

    if (batal || !g || g.pernahPinch) return;

    const dx = g.akhirX - g.awalX;
    const dy = g.akhirY - g.awalY;
    if (
      stateRef.current.skala <= 1.001 &&
      g.pointerType === "touch" &&
      Math.abs(dx) > 50 &&
      Math.abs(dx) > Math.abs(dy) * 1.2
    ) {
      pindah(dx < 0 ? 1 : -1);
      return;
    }

    if (!g.bergerak) {
      if (!g.targetFoto) {
        onTutup();
        return;
      }
      const kini = performance.now();
      const sebelumnya = tapTerakhirRef.current;
      if (sebelumnya && kini - sebelumnya.waktu <= 300 && Math.hypot(e.clientX - sebelumnya.x, e.clientY - sebelumnya.y) <= 32) {
        tapTerakhirRef.current = null;
        terapkanZoom(stateRef.current.skala > 1.05 ? SKALA_MIN : SKALA_CEPAT, { x: e.clientX, y: e.clientY });
      } else {
        tapTerakhirRef.current = { waktu: kini, x: e.clientX, y: e.clientY };
      }
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={f.label}
      className="fixed inset-0 z-[1200] flex flex-col bg-black/92 select-none"
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className="flex items-center justify-between gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 text-white"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <p className="min-w-0 truncate text-[14px] font-semibold">
          {f.label}
          {banyak && <span className="ml-2 font-normal text-white/60">{indeks + 1}/{foto.length}</span>}
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={skala <= SKALA_MIN}
            onClick={(e) => {
              e.stopPropagation();
              terapkanZoom(skala - LANGKAH_ZOOM);
            }}
            aria-label="Perkecil foto"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ZoomOut className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={!zoom}
            onClick={(e) => {
              e.stopPropagation();
              terapkanZoom(SKALA_MIN);
            }}
            aria-label={zoom ? "Kembalikan ke ukuran awal" : "Skala foto 100%"}
            className={cn(
              "min-w-[3.25rem] rounded-full px-2 py-1 text-center text-[12.5px] font-semibold tabular-nums transition-colors",
              zoom ? "cursor-pointer text-white hover:bg-white/15" : "cursor-default text-white/70",
            )}
          >
            {Math.round(skala * 100)}%
          </button>
          <button
            type="button"
            disabled={skala >= SKALA_MAKS}
            onClick={(e) => {
              e.stopPropagation();
              terapkanZoom(skala + LANGKAH_ZOOM);
            }}
            aria-label="Perbesar foto"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ZoomIn className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            ref={tutupRef}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTutup();
            }}
            aria-label="Tutup foto"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full hover:bg-white/10"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={wadahRef}
        onPointerDown={tanganiPointerDown}
        onPointerMove={tanganiPointerMove}
        onPointerUp={(e) => tanganiPointerUp(e, false)}
        onPointerCancel={(e) => tanganiPointerUp(e, true)}
        className="relative flex-1 overflow-hidden touch-none"
      >
        <div className="flex h-full w-full items-center justify-center p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={f.src}
            alt={f.label}
            draggable={false}
            style={{
              transform: `translate3d(${geserX}px, ${geserY}px, 0) scale(${skala})`,
              transformOrigin: "center center",
            }}
            className={cn(
              "max-h-full max-w-full select-none object-contain will-change-transform",
              !sedangGeser && "transition-transform duration-150 ease-out motion-reduce:transition-none",
              zoom ? (sedangGeser ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in",
            )}
          />
        </div>

        {banyak && !zoom && (
          <>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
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
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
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
        <div
          className="flex justify-center gap-2 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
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

/**
 * Pembungkus interaktif ringan untuk membuka `<LihatFoto>` saat foto diklik.
 * Aman dipakai di Server Component maupun Client Component tanpa mengubah tata letak elemen.
 */
export function TombolFotoZoom({
  foto,
  indeksAwal = 0,
  ariaLabel = "Perbesar foto",
  className,
  children,
}: {
  foto: FotoGaleri[];
  indeksAwal?: number;
  ariaLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [terbuka, setTerbuka] = React.useState<number | null>(null);
  const tutup = React.useCallback(() => setTerbuka(null), []);

  if (foto.length === 0 || !foto[indeksAwal]) {
    return <span className={cn("block", className)}>{children}</span>;
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setTerbuka(indeksAwal);
        }}
        aria-label={ariaLabel}
        className={cn(
          "group cursor-zoom-in p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
          className,
        )}
      >
        {children}
      </button>
      <LihatFoto foto={foto} indeks={terbuka} onTutup={tutup} onPindah={setTerbuka} />
    </>
  );
}
