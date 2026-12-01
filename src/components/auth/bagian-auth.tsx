"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertCircle, Check, Lock } from "lucide-react";
import { cn } from "@/lib/cn";

/** Logo "G" untuk tombol masuk/daftar dengan Google (pedoman merek Google). */
function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

export function TombolGoogle({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-control border border-border-control bg-card text-[15px] font-semibold text-fg transition-[background-color,border-color,box-shadow,transform] duration-[var(--duration-cepat)] hover:border-fg-muted hover:bg-page hover:shadow-[0_4px_12px_-6px_rgb(15_44_89/0.25)] active:scale-[0.98]"
    >
      <LogoGoogle />
      {label}
    </button>
  );
}

/** Garis pemisah bertulisan, mis. "atau pakai nomor HP". */
export function Pemisah({ teks }: { teks: string }) {
  return (
    <div className="flex items-center gap-3 text-[13px] text-fg-muted">
      <span className="h-px flex-1 bg-border" />
      {teks}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

/** Stepper dua langkah pendaftaran: Data diri lalu Verifikasi HP. */
export function StepperDaftar({ langkah }: { langkah: 1 | 2 }) {
  const item = ["Data diri", "Verifikasi HP"];
  return (
    <ol
      className="grid w-full grid-cols-2 gap-3 text-[13px]"
      aria-label={`Langkah ${langkah} dari 2`}
    >
      {item.map((label, i) => {
        const no = i + 1;
        const selesai = no < langkah;
        const aktif = no === langkah;
        return (
          <li
            key={label}
            className="flex flex-col gap-2"
            aria-current={aktif ? "step" : undefined}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
            >
              <span
                className={cn(
                  "block h-full origin-left rounded-full transition-transform duration-[var(--duration-lambat)] ease-[var(--ease-out)]",
                  selesai
                    ? "scale-x-100 bg-gradient-to-r from-[#15803D] to-[#22C55E]"
                    : aktif
                      ? "scale-x-100 bg-gradient-to-r from-brand to-[#2F57C2]"
                      : "scale-x-0 bg-brand",
                )}
              />
            </span>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold leading-none tabular-nums transition-colors duration-[var(--duration-sedang)]",
                  selesai
                    ? "bg-status-sukses-bg text-status-sukses-fg"
                    : aktif
                      ? "bg-brand text-fg-inverse"
                      : "bg-subtle text-fg-muted-strong",
                )}
              >
                {selesai ? (
                  <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                ) : (
                  no
                )}
              </span>
              <span
                className={cn(
                  "truncate",
                  aktif || selesai
                    ? "font-semibold text-fg"
                    : "font-medium text-fg-muted",
                )}
              >
                {label}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Kotak catatan keamanan kode OTP. */
export function CatatanKeamanan() {
  return (
    <p className="flex gap-2.5 rounded-control bg-subtle px-4 py-3 text-[13px] leading-relaxed text-fg-muted-strong">
      <Lock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
      Jangan bagikan kode ini ke siapa pun, termasuk petugas ADUHAI. Kode berlaku 5 menit.
    </p>
  );
}

/** Pesan galat di atas formulir dengan ikon (!) dan hilang otomatis dalam beberapa detik. */
function IsiPesanGalat({
  pesan,
  durasiMs,
}: {
  pesan: string;
  durasiMs: number;
}) {
  const kurangiGerak = useReducedMotion();
  const [terlihat, setTerlihat] = React.useState(true);

  React.useEffect(() => {
    if (durasiMs <= 0) return;
    const timer = window.setTimeout(() => {
      setTerlihat(false);
    }, durasiMs);
    return () => window.clearTimeout(timer);
  }, [durasiMs]);

  return (
    <AnimatePresence>
      {terlihat && (
        <motion.div
          role="alert"
          initial={kurangiGerak ? { opacity: 1 } : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={kurangiGerak ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: kurangiGerak ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-start gap-2.5 rounded-control border border-status-bahaya-fg/30 bg-status-bahaya-bg px-4 py-3 text-[14px] font-medium leading-snug text-status-bahaya-fg"
        >
          <AlertCircle
            className="mt-[1px] h-[18px] w-[18px] shrink-0"
            strokeWidth={2.2}
            aria-hidden="true"
          />
          <span>{pesan}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PesanGalat({
  pesan,
  durasiMs = 5000,
}: {
  pesan: string;
  durasiMs?: number;
}) {
  return <IsiPesanGalat key={pesan} pesan={pesan} durasiMs={durasiMs} />;
}

/**
 * Kotak centang ADUHAI: kotak 18px bersudut lembut, terisi navy dengan centang putih saat dipilih.
 * Memakai <input type="checkbox"> asli (tersembunyi visual) agar keyboard & pembaca layar tetap jalan.
 */
export function KotakCentang({
  id,
  checked,
  onChange,
  invalid,
  children,
}: {
  id?: string;
  checked?: boolean;
  onChange?: (v: boolean) => void;
  invalid?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="group flex cursor-pointer items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange ? (e) => onChange(e.target.checked) : undefined}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "mt-[2px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border bg-card text-transparent",
          "transition-[background-color,border-color,box-shadow,color] duration-[var(--duration-cepat)]",
          "group-hover:border-brand peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white",
          "peer-focus-visible:shadow-[0_0_0_3px_rgb(15_44_89/0.15)]",
          invalid ? "border-status-bahaya-fg" : "border-border-control",
        )}
      >
        <Check className="h-3 w-3" strokeWidth={3.5} />
      </span>
      <span className="text-[13.5px] leading-[1.45] text-fg">{children}</span>
    </label>
  );
}
