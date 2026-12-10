"use client";

import { ArrowUp } from "lucide-react";

/** Tombol kecil di footer: gulir halus ke atas (instan bila pengguna memilih kurangi gerak). */
export function KembaliKeAtas() {
  return (
    <button
      type="button"
      onClick={() => {
        const diam = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: diam ? "auto" : "smooth" });
      }}
      className="group inline-flex cursor-pointer items-center gap-1.5 text-white/60 transition-colors hover:text-white"
    >
      Ke atas
      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/20 transition-[transform,border-color] duration-200 group-hover:-translate-y-0.5 group-hover:border-white/50 group-active:scale-90">
        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </button>
  );
}
