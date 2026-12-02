"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertCircle, CheckCircle2, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type JenisToast = "sukses" | "gagal";

export type ItemToast = {
  id: string;
  jenis: JenisToast;
  pesan: string;
  urungkan?: () => void | Promise<void>;
};

type ToastContextValue = {
  tampilkanToast: (opsi: Omit<ItemToast, "id">) => void;
};

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast harus dipakai di dalam <ToastProvider>");
  }
  return ctx;
}

const DURASI_MS = 5000;

function KartuToast({
  item,
  onTutup,
}: {
  item: ItemToast;
  onTutup: (id: string) => void;
}) {
  const kurangiGerak = useReducedMotion();
  const [dijeda, setDijeda] = React.useState(false);
  const sisaRef = React.useRef(DURASI_MS);
  const mulaiRef = React.useRef<number>(0);

  React.useEffect(() => {
    if (dijeda) return;
    mulaiRef.current = Date.now();
    const timer = window.setTimeout(() => {
      onTutup(item.id);
    }, sisaRef.current);

    return () => {
      window.clearTimeout(timer);
      sisaRef.current = Math.max(
        0,
        sisaRef.current - (Date.now() - mulaiRef.current),
      );
    };
  }, [dijeda, item.id, onTutup]);

  const sukses = item.jenis === "sukses";

  return (
    <motion.div
      layout
      role={sukses ? "status" : "alert"}
      initial={kurangiGerak ? { opacity: 1 } : { opacity: 0, y: -16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={kurangiGerak ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.97 }}
      transition={{ duration: kurangiGerak ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setDijeda(true)}
      onMouseLeave={() => setDijeda(false)}
      onFocus={() => setDijeda(true)}
      onBlur={() => setDijeda(false)}
      className={cn(
        "pointer-events-auto relative w-full max-w-xl overflow-hidden rounded-card border bg-card shadow-card sm:min-w-[440px] sm:w-auto",
        sukses ? "border-border" : "border-status-bahaya-fg/40",
      )}
    >
      <div className="flex items-center gap-3 px-5 py-3.5">
        {sukses ? (
          <CheckCircle2
            className="h-5 w-5 shrink-0 text-status-sukses-fg"
            strokeWidth={2}
            aria-hidden="true"
          />
        ) : (
          <AlertCircle
            className="h-5 w-5 shrink-0 text-status-bahaya-fg"
            strokeWidth={2}
            aria-hidden="true"
          />
        )}

        <p className="flex-1 text-[14px] font-medium leading-snug text-fg">{item.pesan}</p>

        {item.urungkan && (
          <button
            type="button"
            onClick={() => {
              item.urungkan?.();
              onTutup(item.id);
            }}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-control px-2.5 text-[12px] font-semibold text-brand hover:bg-brand-soft"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Urungkan</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onTutup(item.id)}
          aria-label="Tutup notifikasi"
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control text-fg-muted hover:bg-subtle hover:text-fg"
        >
          <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    </motion.div>
  );
}

/**
 * Provider toast bawah-tengah (DESIGN.md §3, AUDIT.md B.2, MOTION.md):
 * auto-hilang 5 detik, berhenti saat hover/fokus, mendukung tombol "Urungkan".
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [daftar, setDaftar] = React.useState<ItemToast[]>([]);

  const tutup = React.useCallback((id: string) => {
    setDaftar((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const tampilkanToast = React.useCallback((opsi: Omit<ItemToast, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setDaftar((prev) => [...prev.slice(-2), { ...opsi, id }]);
  }, []);

  return (
    <ToastContext.Provider value={{ tampilkanToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-[110] flex flex-col items-center gap-2 px-4 pt-[env(safe-area-inset-top)]"
      >
        <AnimatePresence mode="popLayout">
          {daftar.map((item) => (
            <KartuToast key={item.id} item={item} onTutup={tutup} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
