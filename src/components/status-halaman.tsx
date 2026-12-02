import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

export const KELAS_AKSI_UTAMA =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-5 text-[14px] font-semibold text-fg-inverse shadow-sm transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-brand-hover active:scale-[0.97]";
export const KELAS_AKSI_SEKUNDER =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-card px-5 text-[14px] font-semibold text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.97]";

/**
 * Halaman keadaan (404, gagal memuat): angka kode besar bergradasi, ikon berdenyut halus,
 * pesan, aksi, dan tautan cepat. Dipakai admin (di dalam shell) dan halaman umum (layar penuh).
 */
export function StatusHalaman({
  kode,
  ikon,
  nada,
  judul,
  pesan,
  aksi,
  tautanCepat,
  layarPenuh = false,
}: {
  kode: string;
  ikon: React.ReactNode;
  nada: "bahaya" | "netral";
  judul: string;
  pesan: React.ReactNode;
  aksi: React.ReactNode;
  tautanCepat?: { href: string; label: string }[];
  layarPenuh?: boolean;
}) {
  const bahaya = nada === "bahaya";
  return (
    <div
      className={cn(
        "relative isolate flex items-center justify-center overflow-hidden px-4 py-12",
        layarPenuh ? "min-h-dvh bg-page" : "min-h-[calc(100dvh-10rem)] rounded-card",
      )}
    >
      {/* Latar: pola titik memudar ke tepi + cahaya lembut di tengah. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-60 [background-image:radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className={cn(
          "absolute left-1/2 top-1/2 -z-10 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl",
          bahaya ? "bg-status-bahaya-bg" : "bg-brand-soft",
        )}
      />

      <div className="flex w-full max-w-lg flex-col items-center text-center animate-[aduhai-muncul_420ms_var(--ease-out)_both]">
        <div className="relative mb-2 select-none" aria-hidden="true">
          <span
            className={cn(
              "block bg-clip-text text-[112px] font-extrabold leading-none tracking-tight text-transparent sm:text-[148px]",
              bahaya ? "bg-gradient-to-b from-status-bahaya-fg to-status-bahaya-fg/15" : "bg-gradient-to-b from-brand to-brand/10",
            )}
          >
            {kode}
          </span>
          <span className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2">
            <span
              className={cn(
                "absolute inset-0 rounded-full animate-denyut",
                bahaya ? "bg-status-bahaya-fg/25" : "bg-brand/20",
              )}
            />
            <span
              className={cn(
                "relative grid h-14 w-14 place-items-center rounded-full bg-card shadow-card ring-4",
                bahaya ? "text-status-bahaya-fg ring-status-bahaya-bg" : "text-brand ring-brand-soft",
              )}
            >
              {ikon}
            </span>
          </span>
        </div>

        <h1 className="mt-4 text-[24px] font-bold tracking-tight text-fg sm:text-[28px]">{judul}</h1>
        <div className="mt-2 max-w-md text-[15px] leading-relaxed text-fg-muted-strong">{pesan}</div>
        <div className="mt-7 flex flex-wrap justify-center gap-3">{aksi}</div>

        {tautanCepat && tautanCepat.length > 0 && (
          <nav aria-label="Tautan cepat" className="mt-8 w-full border-t border-border pt-5">
            <p className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-fg-muted">Atau buka</p>
            <ul className="flex flex-wrap justify-center gap-2">
              {tautanCepat.map((t) => (
                <li key={t.href}>
                  <Link
                    href={t.href}
                    className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3.5 text-[13px] font-medium text-fg-muted-strong transition-colors hover:border-brand/40 hover:text-brand"
                  >
                    {t.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </div>
  );
}
