"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, LogOut } from "lucide-react";
import { keluar } from "@/app/(auth)/masuk/actions";

/** Popup konfirmasi keluar akun (semua peran): ikon di tengah, dua tombol lebar. */
export function KonfirmasiKeluar({ terbuka, onTutup }: { terbuka: boolean; onTutup: () => void }) {
  const [proses, setProses] = React.useState(false);
  const batalRef = React.useRef<HTMLButtonElement>(null);
  const judulId = React.useId();
  const tutup = React.useCallback(() => {
    if (!proses) onTutup();
  }, [proses, onTutup]);

  React.useEffect(() => {
    if (!terbuka) return;
    const t = setTimeout(() => batalRef.current?.focus(), 50);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && tutup();
    document.addEventListener("keydown", esc);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", esc);
    };
  }, [terbuka, tutup]);

  async function konfirmasi() {
    setProses(true);
    try {
      await keluar();
      onTutup();
      // Muat ulang penuh: buang cache rute klien supaya login berikutnya mulai bersih.
      window.location.replace("/");
    } catch {
      setProses(false);
    }
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {terbuka && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            className="absolute inset-0 bg-[rgb(15_23_41/0.5)] backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={tutup}
            aria-hidden="true"
          />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={judulId}
            className="relative w-full max-w-[380px] overflow-hidden rounded-[20px] bg-card px-6 pb-6 pt-7 text-center shadow-[0_24px_60px_-12px_rgb(15_23_41/0.35)]"
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 4 }}
            transition={{ type: "spring", duration: 0.32, bounce: 0.18 }}
          >
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-status-bahaya-bg ring-8 ring-status-bahaya-bg/40">
              <motion.span
                initial={{ x: -4, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.12, duration: 0.3, ease: "easeOut" }}
                className="text-status-bahaya-fg"
              >
                <LogOut className="h-7 w-7" strokeWidth={2.2} aria-hidden="true" />
              </motion.span>
            </div>
            <h2 id={judulId} className="mt-5 text-[18px] font-bold text-fg">
              Keluar dari ADUHAI?
            </h2>
            <p className="mx-auto mt-1.5 max-w-[290px] text-[14px] leading-relaxed text-fg-muted">
              Sesi Anda di perangkat ini akan diakhiri. Masuk lagi dengan email dan kata sandi untuk melanjutkan.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                ref={batalRef}
                type="button"
                onClick={tutup}
                disabled={proses}
                className="h-11 cursor-pointer rounded-control border border-border bg-card text-[14px] font-semibold text-fg transition-[background-color,transform] hover:bg-subtle active:scale-[0.97] disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={konfirmasi}
                disabled={proses}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-control bg-status-bahaya-fg text-[14px] font-semibold text-white transition-[filter,transform] hover:brightness-110 active:scale-[0.97] disabled:opacity-70"
              >
                {proses ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LogOut className="h-4 w-4" aria-hidden="true" />}
                {proses ? "Keluar…" : "Ya, keluar"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Pengganti `<form action={keluar}>`: tombol submit di dalamnya membuka konfirmasi dulu. */
export function FormKeluar({ children, className }: { children: React.ReactNode; className?: string }) {
  const [buka, setBuka] = React.useState(false);
  return (
    <>
      <form
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          setBuka(true);
        }}
      >
        {children}
      </form>
      <KonfirmasiKeluar terbuka={buka} onTutup={() => setBuka(false)} />
    </>
  );
}
