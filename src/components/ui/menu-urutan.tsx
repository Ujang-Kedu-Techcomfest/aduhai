"use client";

import * as React from "react";
import { ArrowUpDown, Check } from "lucide-react";
import { cn } from "@/lib/cn";

export type OpsiUrutan<T extends string> = { value: T; label: string; panjang?: string };

/**
 * Tombol "Urutkan" (ikon ⇅) yang membuka menu pilihan urutan. Dipakai sama di semua peran:
 * Peta & Aduan (tamu/warga), Laporan Masuk (admin), Tugas Masuk (OPD).
 */
export function MenuUrutan<T extends string>({
  id,
  nilai,
  onPilih,
  opsi,
  ukuran = "kecil",
  className,
}: {
  id?: string;
  nilai: T;
  onPilih: (v: T) => void;
  opsi: OpsiUrutan<T>[];
  /** `kecil` untuk kepala panel (h-8), `sedang` untuk baris filter (h-10). */
  ukuran?: "kecil" | "sedang";
  className?: string;
}) {
  const [buka, setBuka] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!buka) return;
    const tutup = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setBuka(false);
    };
    document.addEventListener("mousedown", tutup);
    document.addEventListener("keydown", tutup);
    return () => {
      document.removeEventListener("mousedown", tutup);
      document.removeEventListener("keydown", tutup);
    };
  }, [buka]);
  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        id={id}
        aria-haspopup="menu"
        aria-expanded={buka}
        onClick={() => setBuka((v) => !v)}
        className={cn(
          "inline-flex w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-control border border-border bg-card font-medium text-fg transition-[background-color,transform] hover:bg-subtle active:scale-[0.97]",
          ukuran === "kecil" ? "h-8 px-2.5 text-[12.5px]" : "h-10 gap-2 px-4 text-[13.5px]",
        )}
      >
        <ArrowUpDown className={ukuran === "kecil" ? "h-3.5 w-3.5 text-fg-muted" : "h-4 w-4 text-fg-muted"} strokeWidth={2} aria-hidden="true" />
        Urutkan: {opsi.find((o) => o.value === nilai)?.label}
      </button>
      {buka && (
        <ul
          role="menu"
          className="animate-ganti absolute right-0 top-full z-20 mt-1.5 w-[200px] rounded-control border border-border bg-card p-1 shadow-card"
        >
          {opsi.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                role="menuitemradio"
                aria-checked={o.value === nilai}
                onClick={() => {
                  onPilih(o.value);
                  setBuka(false);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-[6px] px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-subtle",
                  o.value === nilai ? "font-semibold text-brand" : "text-fg",
                )}
              >
                {o.panjang ?? o.label}
                {o.value === nilai && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
