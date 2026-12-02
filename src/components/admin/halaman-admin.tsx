import * as React from "react";
import { cn } from "@/lib/cn";

/**
 * Pembungkus isi halaman admin: jarak antarblok 24px dan animasi masuk bertahap (60ms per blok).
 * Blok atas diberi z-index lebih tinggi agar dropdown/popover tidak tertutup blok di bawahnya.
 * Padding luar sudah diberikan shell (`<main>`), jadi halaman tidak menambah padding sendiri.
 */
export const KELAS_HALAMAN_ADMIN =
  "flex w-full flex-col gap-6 [&>*]:relative [&>*]:animate-[aduhai-muncul_420ms_var(--ease-out)_both] " +
  "[&>*:nth-child(1)]:z-[6] [&>*:nth-child(2)]:z-[5] [&>*:nth-child(3)]:z-[4] [&>*:nth-child(4)]:z-[3] [&>*:nth-child(5)]:z-[2] [&>*:nth-child(6)]:z-[1] " +
  "[&>*:nth-child(2)]:[animation-delay:60ms] [&>*:nth-child(3)]:[animation-delay:120ms] [&>*:nth-child(4)]:[animation-delay:180ms] " +
  "[&>*:nth-child(5)]:[animation-delay:240ms] [&>*:nth-child(6)]:[animation-delay:300ms]";

export function HalamanAdmin({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn(KELAS_HALAMAN_ADMIN, className)}>{children}</div>;
}

/** Judul halaman (28px), deskripsi, slot tambahan di bawah deskripsi, dan aksi di kanan. */
export function KepalaHalaman({
  judul,
  deskripsi,
  aksi,
  children,
  sebelumJudul,
}: {
  judul: React.ReactNode;
  deskripsi?: React.ReactNode;
  aksi?: React.ReactNode;
  children?: React.ReactNode;
  sebelumJudul?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {sebelumJudul}
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-fg">{judul}</h1>
        {deskripsi && <p className="mt-1.5 text-[15px] text-fg-muted-strong">{deskripsi}</p>}
        {children}
      </div>
      {aksi && <div className="flex flex-wrap items-center gap-3">{aksi}</div>}
    </header>
  );
}

/** Kelas tombol sekunder di kepala halaman (Unduh, Periode, dsb.), dengan efek tekan. */
export const KELAS_TOMBOL_SEKUNDER =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-[14px] font-medium text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.97]";

/** Kelas tombol utama (navy), dengan efek tekan. */
export const KELAS_TOMBOL_UTAMA =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-4 text-[14px] font-medium text-fg-inverse transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-brand-hover active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60";

/** Kartu tabel/daftar dengan tepi & sudut seragam. */
export const KELAS_KARTU = "overflow-hidden rounded-card border border-border bg-card";

/** Baris tabel dengan hover lembut dan animasi masuk berurutan (maks 10 baris pertama). */
export function gayaBarisMasuk(i: number): React.CSSProperties {
  return { animationDelay: `${Math.min(i, 10) * 25}ms` };
}
export const KELAS_BARIS = "transition-colors hover:bg-subtle/60 animate-[aduhai-muncul_320ms_var(--ease-out)_both]";
