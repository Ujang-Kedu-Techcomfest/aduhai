"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export type ItemTabFilter = {
  id: string;
  label: string;
  jumlah?: number;
};

/**
 * Chip filter netral setinggi ≥40px (target sentuh 44px di HP):
 * aktif = latar navy meluncur halus + teks putih; nonaktif = putih + border-control.
 * Di HP bisa di-scroll horizontal tanpa wrap berantakan (RESPONSIF.md #5).
 */
export function FilterTabs({
  items,
  aktif,
  onUbah,
  labelAria = "Filter daftar",
  className,
}: {
  items: ItemTabFilter[];
  aktif: string;
  onUbah?: (id: string) => void;
  labelAria?: string;
  className?: string;
}) {
  const layoutGroupId = React.useId();
  const kurangiGerak = useReducedMotion();

  return (
    <div
      role="group"
      aria-label={labelAria}
      className={cn(
        "flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0",
        className,
      )}
    >
      {items.map((item) => {
        const isAktif = item.id === aktif;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={isAktif}
            onClick={() => onUbah?.(item.id)}
            className={cn(
              "relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[13px] font-medium transition-colors duration-[var(--duration-cepat)] whitespace-nowrap md:h-10",
              isAktif
                ? "text-fg-inverse"
                : "border border-border-control bg-card text-fg hover:bg-subtle",
            )}
          >
            {isAktif && (
              <motion.span
                layoutId={`filter-pill-${layoutGroupId}`}
                transition={
                  kurangiGerak
                    ? { duration: 0 }
                    : { duration: 0.22, ease: [0.65, 0, 0.35, 1] }
                }
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-brand"
              />
            )}
            <span className="relative z-10">{item.label}</span>
            {typeof item.jumlah === "number" && (
              <span
                className={cn(
                  "relative z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                  isAktif
                    ? "bg-card text-brand"
                    : "bg-attention-bg text-attention-fg",
                )}
              >
                {item.jumlah}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
