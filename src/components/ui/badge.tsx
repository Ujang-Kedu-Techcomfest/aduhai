"use client";

import * as React from "react";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import type { StatusAduan } from "@/domain/status";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { getTampilanStatus, type VarianStatus } from "@/lib/status-tampilan";
import { cn } from "@/lib/cn";
import { IKON_STATUS } from "./ikon-status";
import type { LucideIcon } from "lucide-react";

export type BadgeTone = VarianStatus | "attention" | "netral";

const TONE_CLASSES: Record<BadgeTone, string> = {
  sukses:
    "bg-status-sukses-bg text-status-sukses-fg ring-1 ring-inset ring-current/15",
  menunggu:
    "bg-status-menunggu-bg text-status-menunggu-fg ring-1 ring-inset ring-current/15",
  info: "bg-status-info-bg text-status-info-fg ring-1 ring-inset ring-current/15",
  dikerjakan:
    "bg-status-dikerjakan-bg text-status-dikerjakan-fg ring-1 ring-inset ring-current/15",
  bahaya:
    "bg-status-bahaya-bg text-status-bahaya-fg ring-1 ring-inset ring-current/15",
  eskalasi: "bg-status-eskalasi-bg text-status-eskalasi-fg",
  attention:
    "bg-attention-bg text-attention-fg border border-attention-border",
  netral: "bg-subtle text-fg-muted-strong ring-1 ring-inset ring-current/15",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  /**
   * Ikon kecil di kiri label (mis. ikon status). Dari Server Component wajib berupa elemen
   * (`<Hourglass />`), karena komponen ikon (fungsi) tidak bisa dioper ke Client Component.
   */
  ikon?: LucideIcon | React.ReactElement;
}

/** Pill badge dasar (±24px, teks 12px) sesuai DESIGN.md §3. */
export function Badge({
  className,
  tone = "netral",
  ikon: Ikon,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium leading-none whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {Ikon &&
        (React.isValidElement(Ikon) ? (
          <span className="inline-flex shrink-0 [&>svg]:h-3.5 [&>svg]:w-3.5" aria-hidden="true">
            {Ikon}
          </span>
        ) : (
          <Ikon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
        ))}
      {children}
    </span>
  );
}

/** Badge status aduan menggunakan pemetaan resmi di src/lib/status-tampilan.ts. */
export function StatusBadge({
  status,
  className,
  publik = false,
}: {
  status: StatusAduan;
  className?: string;
  /** Label versi warga/tamu: `menunggu_verifikasi` tampil "Belum Terverifikasi" (sama dengan StatusBadgePublik). */
  publik?: boolean;
}) {
  const tampilan = getTampilanStatus(status);
  const varian = tampilan.varian;
  const label = publik && status === "menunggu_verifikasi" ? "Belum Terverifikasi" : tampilan.label;
  return (
    <Badge tone={varian} ikon={IKON_STATUS[status]} className={className}>
      {label}
    </Badge>
  );
}

const KONFIG_PRIORITAS: Record<
  TingkatPrioritas,
  { label: string; classes: string }
> = {
  kritis: {
    label: "Kritis",
    classes: "bg-prioritas-kritis-bg text-prioritas-kritis-fg",
  },
  tinggi: {
    label: "Tinggi",
    classes: "bg-prioritas-tinggi-bg text-prioritas-tinggi-fg",
  },
  sedang: {
    label: "Sedang",
    classes: "bg-prioritas-sedang-bg text-prioritas-sedang-fg",
  },
  rendah: {
    label: "Rendah",
    classes: "bg-prioritas-rendah-bg text-prioritas-rendah-fg",
  },
};

/**
 * Badge skor prioritas dalam format "Kritis · 91/100" atau
 * "Prioritas Kritis · 91/100" (tanpa %, sesuai DESIGN.md §9).
 */
export function PrioritasBadge({
  skor,
  awalan = false,
  className,
}: {
  skor: number;
  awalan?: boolean;
  className?: string;
}) {
  const tingkat = useTingkatPrioritas()(skor);
  const { label, classes } = KONFIG_PRIORITAS[tingkat];
  const nilai = Math.round(skor);
  const teks = awalan
    ? `Prioritas ${label} · ${nilai}/100`
    : `${label} · ${nilai}/100`;

  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold leading-none tabular-nums whitespace-nowrap ring-1 ring-inset ring-current/15",
        classes,
        className,
      )}
    >
      {teks}
    </span>
  );
}
