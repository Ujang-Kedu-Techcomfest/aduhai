"use client";

import type { LucideIcon } from "lucide-react";

/**
 * Dua ikon bertumpuk yang bertukar mulus (putar + skala + fade, 200 ms) sesuai `aktif`.
 * Dipakai untuk menu ☰ ↔ ✕ dan mata kata sandi. Hanya transform & opacity (ringan); kurangi gerak
 * otomatis lewat `motion-reduce:transition-none`.
 */
export function IkonTukar({
  aktif,
  ikonDiam: Diam,
  ikonAktif: Aktif,
  className = "h-5 w-5",
}: {
  aktif: boolean;
  ikonDiam: LucideIcon;
  ikonAktif: LucideIcon;
  className?: string;
}) {
  const dasar = `absolute inset-0 m-auto ${className} transition-[transform,opacity] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none`;
  return (
    <span className={`relative inline-block ${className}`} aria-hidden="true">
      <Diam strokeWidth={2} className={`${dasar} ${aktif ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"}`} />
      <Aktif strokeWidth={2} className={`${dasar} ${aktif ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"}`} />
    </span>
  );
}
