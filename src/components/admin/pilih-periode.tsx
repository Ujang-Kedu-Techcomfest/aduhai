"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Calendar, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

/** Periode: preset N hari terakhir (`null` = semua waktu) atau rentang tanggal YYYY-MM-DD. */
export type Periode = { jenis: "preset"; hari: number | null } | { jenis: "rentang"; dari: string; sampai: string };

const PRESET: { hari: number | null; label: string }[] = [
  { hari: 1, label: "Hari ini" },
  { hari: 7, label: "7 hari terakhir" },
  { hari: 30, label: "30 hari terakhir" },
  { hari: 90, label: "3 bulan terakhir" },
  { hari: null, label: "Semua waktu" },
];

const FORMAT = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

export function labelPeriode(p: Periode): string {
  if (p.jenis === "preset") return PRESET.find((x) => x.hari === p.hari)?.label ?? "Semua waktu";
  return `${FORMAT.format(new Date(`${p.dari}T00:00:00`))} – ${FORMAT.format(new Date(`${p.sampai}T00:00:00`))}`;
}

/** Apakah tanggal `d` masuk periode (zona Asia/Jakarta, per hari). */
export function dalamPeriode(d: Date | string, p: Periode, sekarang = Date.now()): boolean {
  const t = new Date(d).getTime();
  if (p.jenis === "preset") return p.hari === null || t >= sekarang - p.hari * 86_400_000;
  const awal = new Date(`${p.dari}T00:00:00+07:00`).getTime();
  const akhir = new Date(`${p.sampai}T23:59:59+07:00`).getTime();
  return t >= awal && t <= akhir;
}

const hariIni = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** Tombol periode: preset cepat + pilihan rentang tanggal dengan kalender. */
export function PilihPeriode({ nilai, onUbah }: { nilai: Periode; onUbah: (p: Periode) => void }) {
  const [terbuka, setTerbuka] = React.useState(false);
  const [modeRentang, setModeRentang] = React.useState(nilai.jenis === "rentang");
  const [dari, setDari] = React.useState(nilai.jenis === "rentang" ? nilai.dari : "");
  const [sampai, setSampai] = React.useState(nilai.jenis === "rentang" ? nilai.sampai : "");
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!terbuka) return;
    const klikLuar = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setTerbuka(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setTerbuka(false);
    document.addEventListener("mousedown", klikLuar);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", klikLuar);
      document.removeEventListener("keydown", esc);
    };
  }, [terbuka]);

  const rentangSah = !!dari && !!sampai && dari <= sampai;
  const kelasTanggal =
    "mt-1 h-10 w-full rounded-control border border-border-control bg-card px-3 text-[14px] text-fg transition-colors hover:border-fg-muted focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={terbuka}
        onClick={() => setTerbuka((v) => !v)}
        className={cn(
          "inline-flex h-10 cursor-pointer items-center gap-2 rounded-control border bg-card px-4 text-[14px] font-medium text-fg transition-[background-color,border-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.97]",
          terbuka ? "border-brand" : "border-border",
        )}
      >
        <Calendar className="h-4 w-4 text-fg-muted" strokeWidth={2} aria-hidden="true" />
        <span className="whitespace-nowrap">{labelPeriode(nilai)}</span>
        <ChevronDown className={cn("h-4 w-4 text-fg-muted transition-transform", terbuka && "rotate-180")} strokeWidth={2} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {terbuka && (
          <motion.div
            role="dialog"
            aria-label="Pilih periode"
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 z-50 mt-2 w-[280px] origin-top-right rounded-card border border-border bg-card p-1.5 shadow-[0_2px_4px_rgb(0_0_0/0.04),0_16px_32px_-12px_rgb(15_44_89/0.25)]"
          >
            {PRESET.map((p) => {
              const aktif = !modeRentang && nilai.jenis === "preset" && nilai.hari === p.hari;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setModeRentang(false);
                    onUbah({ jenis: "preset", hari: p.hari });
                    setTerbuka(false);
                  }}
                  className={cn(
                    "flex h-10 w-full cursor-pointer items-center justify-between rounded-control px-3 text-left text-[14px] transition-colors",
                    aktif ? "bg-selection-bg font-semibold text-brand" : "font-medium text-fg hover:bg-subtle",
                  )}
                >
                  {p.label}
                  {aktif && <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />}
                </button>
              );
            })}
            <div className="my-1.5 h-px bg-border" />
            <button
              type="button"
              onClick={() => setModeRentang((v) => !v)}
              aria-expanded={modeRentang}
              className={cn(
                "flex h-10 w-full cursor-pointer items-center justify-between rounded-control px-3 text-left text-[14px] transition-colors",
                modeRentang ? "bg-selection-bg font-semibold text-brand" : "font-medium text-fg hover:bg-subtle",
              )}
            >
              Pilih rentang tanggal
              <ChevronDown className={cn("h-4 w-4 transition-transform", modeRentang && "rotate-180")} strokeWidth={2} aria-hidden="true" />
            </button>
            <AnimatePresence initial={false}>
              {modeRentang && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="space-y-2.5 px-3 pb-2 pt-2.5">
                    <label className="block text-[13px] font-semibold text-fg">
                      Dari
                      <input type="date" max={sampai || hariIni()} value={dari} onChange={(e) => setDari(e.target.value)} className={kelasTanggal} />
                    </label>
                    <label className="block text-[13px] font-semibold text-fg">
                      Sampai
                      <input type="date" min={dari} max={hariIni()} value={sampai} onChange={(e) => setSampai(e.target.value)} className={kelasTanggal} />
                    </label>
                    <button
                      type="button"
                      disabled={!rentangSah}
                      onClick={() => {
                        onUbah({ jenis: "rentang", dari, sampai });
                        setTerbuka(false);
                      }}
                      className="h-10 w-full cursor-pointer rounded-control bg-brand text-[14px] font-semibold text-fg-inverse transition-[background-color,transform] hover:bg-brand-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Terapkan
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
