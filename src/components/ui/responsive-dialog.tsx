"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { FormField, Textarea } from "./input";

export interface ResponsiveDialogProps {
  terbuka: boolean;
  onTutup: () => void;
  judul: string;
  deskripsi?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  ukuran?: "sm" | "md" | "lg";
}

const MAX_W_CLASSES = {
  sm: "md:max-w-md",
  md: "md:max-w-lg",
  lg: "md:max-w-2xl",
};

const berlanggananKosong = () => () => {};

/**
 * Dialog responsif (RESPONSIF.md #4 & MOTION.md):
 * - >= md: modal di tengah layar (scale + fade)
 * - < md: bottom sheet penuh lebar dengan pegangan di atas (naik dari bawah)
 */
export function ResponsiveDialog({
  terbuka,
  onTutup,
  judul,
  deskripsi,
  children,
  footer,
  ukuran = "md",
}: ResponsiveDialogProps) {
  const kurangiGerak = useReducedMotion();
  const judulId = React.useId();
  const deskripsiId = React.useId();
  const panelRef = React.useRef<HTMLDivElement>(null);
  // Simpan onTutup di ref: pemanggil sering mengirim fungsi baru tiap render. Bila masuk dependensi efek,
  // setiap ketikan di dalam dialog menjalankan ulang efek dan fokus melompat ke panel (kursor hilang).
  const onTutupRef = React.useRef(onTutup);
  React.useEffect(() => {
    onTutupRef.current = onTutup;
  });

  React.useEffect(() => {
    if (!terbuka) return;
    const fokusSebelumnya = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    const prevPadding = document.body.style.paddingRight;
    // Ganti lebar scrollbar yang hilang agar isi halaman (mis. pil filter) tidak bergeser saat dialog dibuka.
    const lebarScrollbar = window.innerWidth - document.documentElement.clientWidth;
    if (lebarScrollbar > 0) document.body.style.paddingRight = `${lebarScrollbar}px`;
    document.body.style.overflow = "hidden";

    const timer = window.setTimeout(() => {
      panelRef.current?.focus();
    }, 10);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onTutupRef.current();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPadding;
      document.removeEventListener("keydown", handleKeyDown);
      fokusSebelumnya?.focus?.();
    };
  }, [terbuka]);

  // Portal ke <body>: dialog selalu menutup seluruh layar dan berada di tengah, tidak terkurung
  // elemen induk yang beranimasi transform (mis. blok halaman admin yang muncul bertahap).
  const diBrowser = React.useSyncExternalStore(
    berlanggananKosong,
    () => true,
    () => false,
  );
  if (!diBrowser) return null;

  return createPortal(
    <AnimatePresence>
      {terbuka && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center md:items-center md:p-4"
          role="presentation"
        >
          {/* Overlay */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: kurangiGerak ? 0 : 0.2 }}
            onClick={onTutup}
            className="fixed inset-0 bg-[rgb(15_23_41/0.5)] backdrop-blur-[3px]"
          />

          {/* Panel: bottom sheet di HP, dialog tengah di >= md */}
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={judulId}
            aria-describedby={deskripsi ? deskripsiId : undefined}
            initial={
              kurangiGerak ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              kurangiGerak ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }
            }
            transition={{
              duration: kurangiGerak ? 0 : 0.26,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={cn(
              "relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden bg-card shadow-xl outline-none",
              "rounded-t-large border-t border-border md:rounded-large md:border",
              "pb-[env(safe-area-inset-bottom)] md:pb-0",
              MAX_W_CLASSES[ukuran],
            )}
          >
            {/* Pegangan bottom sheet untuk HP */}
            <div
              aria-hidden="true"
              className="flex justify-center pt-2.5 pb-1 md:hidden"
            >
              <span className="h-1 w-10 rounded-full bg-border-control/50" />
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <h2
                  id={judulId}
                  className="text-[16px] font-semibold leading-snug text-fg"
                >
                  {judul}
                </h2>
                {deskripsi && (
                  <p
                    id={deskripsiId}
                    className="mt-1 text-[13px] text-fg-muted"
                  >
                    {deskripsi}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onTutup}
                aria-label="Tutup dialog"
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-fg-muted hover:bg-subtle hover:text-fg md:h-9 md:w-9"
              >
                <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            {/* Konten */}
            <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

            {/* Footer */}
            {footer && (
              <div className="flex flex-col-reverse gap-2 border-t border-border bg-subtle/40 px-5 py-3.5 sm:flex-row sm:justify-end">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export interface ModalKonfirmasiProps {
  terbuka: boolean;
  onTutup: () => void;
  onKonfirmasi: (catatan: string) => void | Promise<void>;
  judul: string;
  konsekuensi: string;
  labelKonfirmasi?: string;
  labelBatal?: string;
  varian?: "utama" | "bahaya";
  catatanWajib?: boolean;
  minCatatan?: number;
  labelCatatan?: string;
  placeholderCatatan?: string;
  sedangMemproses?: boolean;
  /** Sembunyikan kolom catatan (mis. konfirmasi keluar akun). */
  tanpaCatatan?: boolean;
}

/**
 * Modal konfirmasi aksi berisiko (DESIGN.md §3 & AUDIT.md H1/H4):
 * menampilkan konsekuensi, tombol batal, dan kolom catatan wajib sebelum tombol aktif.
 */
export function ModalKonfirmasi({
  terbuka,
  onTutup,
  onKonfirmasi,
  judul,
  konsekuensi,
  labelKonfirmasi = "Konfirmasi",
  labelBatal = "Batal",
  varian = "bahaya",
  catatanWajib = true,
  minCatatan = 10,
  labelCatatan = "Catatan keputusan",
  placeholderCatatan = "Tuliskan alasan keputusan ini (tercatat di jejak audit)…",
  sedangMemproses = false,
  tanpaCatatan = false,
}: ModalKonfirmasiProps) {
  const [catatan, setCatatan] = React.useState("");
  const [sudahSentuh, setSudahSentuh] = React.useState(false);
  const inputId = React.useId();

  function handleTutup() {
    setCatatan("");
    setSudahSentuh(false);
    onTutup();
  }

  const panjangBersih = catatan.trim().length;
  const catatanValid =
    tanpaCatatan || !catatanWajib || panjangBersih >= minCatatan;
  const pesanError =
    sudahSentuh && !catatanValid
      ? `Catatan wajib diisi minimal ${minCatatan} karakter.`
      : undefined;

  async function handleKonfirmasi() {
    setSudahSentuh(true);
    if (!catatanValid || sedangMemproses) return;
    await onKonfirmasi(catatan.trim());
    setCatatan("");
    setSudahSentuh(false);
  }

  return (
    <ResponsiveDialog
      terbuka={terbuka}
      onTutup={handleTutup}
      judul={judul}
      ukuran="sm"
      footer={
        <>
          <Button
            variant="sekunder"
            onClick={handleTutup}
            disabled={sedangMemproses}
            className="w-full sm:w-auto"
          >
            {labelBatal}
          </Button>
          <Button
            variant={varian}
            loading={sedangMemproses}
            disabled={!catatanValid || sedangMemproses}
            onClick={handleKonfirmasi}
            className="w-full sm:w-auto"
          >
            {labelKonfirmasi}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="rounded-control border border-border bg-subtle px-3.5 py-2.5 text-[13px] leading-relaxed text-fg">
          {konsekuensi}
        </p>

        {!tanpaCatatan && (
          <FormField
            label={labelCatatan}
            htmlFor={inputId}
            required={catatanWajib}
            error={pesanError}
            hint={
              catatanWajib
                ? `Minimal ${minCatatan} karakter (${panjangBersih}/${minCatatan}).`
                : undefined
            }
          >
            <Textarea
              id={inputId}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              onBlur={() => setSudahSentuh(true)}
              hasError={Boolean(pesanError)}
              placeholder={placeholderCatatan}
            />
          </FormField>
        )}
      </div>
    </ResponsiveDialog>
  );
}
