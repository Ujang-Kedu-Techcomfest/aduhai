"use client";

import * as React from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/** "2026-12-11" → "11 Des 2026". String kosong → "". */
export function formatTanggalPendek(iso: string): string {
  if (!iso) return "";
  const [t, b, h] = iso.split("-").map(Number);
  return `${h} ${BULAN_PENDEK[b - 1]} ${t}`;
}

const keIso = (t: number, b: number, h: number) => `${t}-${String(b + 1).padStart(2, "0")}-${String(h).padStart(2, "0")}`;

/**
 * Pemilih tanggal berbahasa Indonesia (pengganti `<input type="date">` bawaan browser).
 * Nilai tetap string ISO `YYYY-MM-DD` ("" = kosong), jadi bisa langsung dikirim ke server.
 */
export function InputTanggal({
  value,
  onChange,
  min,
  max,
  placeholder = "Pilih tanggal",
  id,
  invalid,
  className,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
  sebaris = false,
}: {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  id?: string;
  invalid?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  /** true: kalender tampil di bawah tombol di dalam alur (untuk wadah ber-overflow-hidden, mis. menu periode). */
  sebaris?: boolean;
}) {
  const [terbuka, setTerbuka] = React.useState(false);
  const [keAtas, setKeAtas] = React.useState(false);
  const awal = value || min || new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const [tampil, setTampil] = React.useState(() => {
    const [t, b] = awal.split("-").map(Number);
    return { t, b: b - 1 };
  });
  const wadah = React.useRef<HTMLDivElement>(null);
  const idPanel = React.useId();

  React.useEffect(() => {
    if (!terbuka) return;
    const tutup = (e: MouseEvent) => {
      if (!wadah.current?.contains(e.target as Node)) setTerbuka(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setTerbuka(false);
    document.addEventListener("mousedown", tutup);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", tutup);
      document.removeEventListener("keydown", esc);
    };
  }, [terbuka]);

  function buka() {
    const [t, b] = (value || min || awal).split("-").map(Number);
    setTampil({ t, b: b - 1 });
    // Ruang di bawah tombol kurang dari tinggi kalender (~330 px): buka ke atas.
    const r = wadah.current?.getBoundingClientRect();
    setKeAtas(!!r && window.innerHeight - r.bottom < 340 && r.top > 340);
    setTerbuka((v) => !v);
  }

  const hariPertama = (new Date(Date.UTC(tampil.t, tampil.b, 1)).getUTCDay() + 6) % 7; // Senin = 0
  const jumlahHari = new Date(Date.UTC(tampil.t, tampil.b + 1, 0)).getUTCDate();
  const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const geser = (n: number) =>
    setTampil(({ t, b }) => {
      const x = b + n;
      return { t: t + Math.floor(x / 12), b: ((x % 12) + 12) % 12 };
    });

  return (
    <div ref={wadah} className={cn("relative", className)}>
      <button
        type="button"
        id={id}
        onClick={buka}
        aria-haspopup="dialog"
        aria-expanded={terbuka}
        aria-controls={terbuka ? idPanel : undefined}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        className={cn(
          "flex h-10 w-full cursor-pointer items-center gap-2 rounded-control border bg-card px-3 text-left text-[14px] font-normal transition-colors hover:border-fg-muted focus-visible:border-brand focus-visible:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus-visible:outline-none",
          invalid ? "border-status-bahaya-fg" : "border-border-control",
        )}
      >
        <Calendar className="h-4 w-4 shrink-0 text-fg-muted-strong" strokeWidth={2} aria-hidden="true" />
        <span className={cn("truncate", value ? "text-fg" : "text-fg-muted")}>{value ? formatTanggalPendek(value) : placeholder}</span>
      </button>

      {terbuka && (
        <div
          id={idPanel}
          role="dialog"
          aria-label="Pilih tanggal"
          className={cn(
            sebaris ? "mt-1.5 w-full" : cn("absolute left-0 z-50 w-[288px]", keAtas ? "bottom-full mb-1.5" : "top-full mt-1.5"),
            "rounded-card border border-border bg-card p-3 shadow-[0_12px_32px_-12px_rgb(15_44_89/0.35)] animate-[aduhai-muncul_160ms_var(--ease-out)_both]",
          )}
        >
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => geser(-1)} aria-label="Bulan sebelumnya" className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control text-fg-muted-strong hover:bg-subtle">
              <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
            <p className="text-[14px] font-semibold text-fg" aria-live="polite">
              {BULAN[tampil.b]} {tampil.t}
            </p>
            <button type="button" onClick={() => geser(1)} aria-label="Bulan berikutnya" className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control text-fg-muted-strong hover:bg-subtle">
              <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {HARI.map((h) => (
              <span key={h} className="pb-1 text-[11.5px] font-medium text-fg-muted">
                {h}
              </span>
            ))}
            {Array.from({ length: hariPertama }, (_, i) => (
              <span key={`k${i}`} />
            ))}
            {Array.from({ length: jumlahHari }, (_, i) => {
              const iso = keIso(tampil.t, tampil.b, i + 1);
              const mati = (!!min && iso < min) || (!!max && iso > max);
              const pilih = iso === value;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={mati}
                  onClick={() => {
                    onChange(iso);
                    setTerbuka(false);
                  }}
                  aria-pressed={pilih}
                  aria-label={formatTanggalPendek(iso)}
                  className={cn(
                    "h-9 cursor-pointer rounded-control text-[13px] tabular-nums transition-colors disabled:cursor-not-allowed disabled:text-fg-muted/40",
                    pilih ? "bg-brand font-semibold text-fg-inverse" : "text-fg hover:bg-subtle",
                    !pilih && iso === hariIni && "font-semibold text-brand ring-1 ring-inset ring-selection-border",
                  )}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
