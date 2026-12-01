"use client";

import * as React from "react";
import { cn } from "@/lib/cn";
import { FOKUS_NAVY } from "./gaya";

const PANJANG = 6;

/**
 * Enam kotak kode OTP: pindah otomatis, Backspace mundur, tempel 6 digit sekaligus,
 * dan autocomplete one-time-code agar kode dari SMS terisi otomatis di HP.
 */
export function InputOtp({
  value,
  onChange,
  invalid,
  idAwal,
  labelledBy,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  idAwal: string;
  labelledBy: string;
}) {
  const refs = React.useRef<Array<HTMLInputElement | null>>([]);
  const digit = Array.from({ length: PANJANG }, (_, i) => value[i] ?? "");

  function isi(dari: number, teks: string) {
    const angka = teks.replace(/\D/g, "");
    if (!angka) return;
    const baru = (value.slice(0, dari) + angka).slice(0, PANJANG);
    onChange(baru);
    refs.current[Math.min(baru.length, PANJANG - 1)]?.focus();
  }

  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className={cn("grid grid-cols-6 gap-2 sm:gap-2.5", invalid && "animate-shake")}
    >
      {digit.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          id={i === 0 ? idAwal : undefined}
          autoFocus={i === 0}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={PANJANG}
          aria-label={`Digit ${i + 1} dari ${PANJANG}`}
          value={d}
          onChange={(e) => isi(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              const hapusDi = d ? i : Math.max(i - 1, 0);
              onChange(value.slice(0, hapusDi));
              refs.current[hapusDi]?.focus();
            } else if (e.key === "ArrowLeft") {
              refs.current[i - 1]?.focus();
            } else if (e.key === "ArrowRight") {
              refs.current[i + 1]?.focus();
            }
          }}
          onFocus={(e) => e.target.select()}
          className={cn(
            "h-14 w-full min-w-0 rounded-[10px] border-[1.5px] text-center text-[22px] font-bold tabular-nums text-fg focus:outline-none sm:h-16 sm:text-[24px]",
            "transition-[border-color,box-shadow,background-color] duration-[var(--duration-cepat)]",
            "focus:border-brand focus:bg-card hover:border-brand/70",
            FOKUS_NAVY,
            d
              ? "border-brand bg-selection-bg/45"
              : "border-border-control bg-card",
            invalid && "border-status-bahaya-fg",
          )}
        />
      ))}
    </div>
  );
}

/** Hitung mundur kirim ulang kode, dalam detik. */
export function useHitungMundur(awal: number) {
  const [sisa, setSisa] = React.useState(awal);
  React.useEffect(() => {
    if (sisa <= 0) return;
    const t = setTimeout(() => setSisa((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [sisa]);
  return { sisa, ulang: () => setSisa(awal), teks: `0:${String(Math.max(sisa, 0)).padStart(2, "0")}` };
}
