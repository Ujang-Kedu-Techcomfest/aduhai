import * as React from "react";
import { cn } from "@/lib/cn";

export const KELAS_AKSI_UTAMA =
  "inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-brand-hover active:scale-[0.98]";

/** Kartu ajakan di detail aduan (tamu: masuk; warga: dukung / nilai). Bentuknya sama, isinya menurut peran. */
export function KartuAksi({
  judul,
  ket,
  children,
  className,
}: {
  judul: string;
  ket: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-large border border-selection-border bg-selection-bg p-5 sm:p-6", className)}>
      <h2 className="text-[16px] font-bold text-fg">{judul}</h2>
      <p className="mt-1 text-[13.5px] leading-relaxed text-fg-muted-strong text-pretty">{ket}</p>
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
