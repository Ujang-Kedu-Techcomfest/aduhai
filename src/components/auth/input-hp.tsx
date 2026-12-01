"use client";

import { cn } from "@/lib/cn";
import { FOKUS_DALAM_NAVY } from "./gaya";

/** Format angka HP lokal jadi 812-3456-7890 (tanpa 0 / 62 di depan). */
export function formatHp(teks: string): string {
  const d = teks.replace(/\D/g, "").replace(/^(62|0)/, "").slice(0, 13);
  return [d.slice(0, 3), d.slice(3, 7), d.slice(7)].filter(Boolean).join("-");
}

/** Input nomor HP dengan awalan +62 tetap (Figma: Masuk — Nomor HP). */
export function InputHp({
  id,
  value,
  onChange,
  invalid,
  describedBy,
  autoFocus,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  describedBy?: string;
  autoFocus?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-12 items-center rounded-control border bg-card transition-[border-color,box-shadow] duration-[var(--duration-cepat)]",
        FOKUS_DALAM_NAVY,
        invalid ? "border-status-bahaya-fg" : "border-border-control hover:border-fg-muted",
      )}
    >
      <span className="border-r border-border px-3.5 text-[16px] font-medium text-fg-muted-strong md:text-[14px]">+62</span>
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        autoFocus={autoFocus}
        placeholder="812-3456-7890"
        value={value}
        onChange={(e) => onChange(formatHp(e.target.value))}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[16px] text-fg placeholder:text-fg-muted focus:outline-none md:text-[14px]"
      />
    </div>
  );
}
