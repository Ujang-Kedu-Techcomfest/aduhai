"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

export type ItemTabFilter = {
  id: string;
  label: string;
  jumlah?: number;
};

/**
 * Tabs / chip filter netral setinggi 40px (DESIGN.md §2.1 & §3):
 * aktif = navy solid + teks putih; nonaktif = putih + garis border-control.
 * Tidak boleh diwarnai warna status.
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
  return (
    <div
      role="tablist"
      aria-label={labelAria}
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      {items.map((item) => {
        const isAktif = item.id === aktif;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isAktif}
            onClick={() => onUbah?.(item.id)}
            className={cn(
              "inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap",
              isAktif
                ? "bg-brand text-fg-inverse border border-transparent"
                : "bg-card text-fg border border-border-control hover:bg-subtle",
            )}
          >
            <span>{item.label}</span>
            {typeof item.jumlah === "number" && (
              <span
                className={cn(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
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
