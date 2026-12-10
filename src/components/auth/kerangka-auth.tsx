import Link from "next/link";
import { ChevronLeft, ShieldCheck } from "lucide-react";
import { LatarGradasiAuth } from "./latar-gradasi-auth";

/**
 * Kerangka dua kolom halaman auth (dipakai layout grup `(auth)`): panel navy kiri tetap terpasang saat
 * berpindah Masuk ↔ Daftar ↔ Lupa sandi; hanya isi kanan yang berganti. Panel dikirim lewat `panel` dari
 * layout server: file ini juga diimpor formulir client, jadi tidak boleh mengimpor PanelAuth (membaca DB).
 */
export function KerangkaAuth({ panel, children }: { panel: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-page lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {panel}
      <main className="relative isolate flex flex-col overflow-hidden px-5 py-6 sm:px-8 lg:px-12">
        <LatarGradasiAuth />
        <Link
          href="/"
          className="group inline-flex h-11 w-fit items-center gap-1.5 rounded-control px-1 text-[14px] font-medium text-fg-muted-strong transition-all duration-[var(--duration-cepat)] ease-[var(--ease-out)] hover:font-semibold hover:text-brand active:scale-[0.97]"
        >
          <ChevronLeft
            className="h-4 w-4 transition-transform duration-[var(--duration-sedang)] ease-[var(--ease-out)] group-hover:-translate-x-1"
            strokeWidth={2.25}
            aria-hidden="true"
          />
          Kembali ke beranda
        </Link>
        {children}
      </main>
    </div>
  );
}

/** Isi kanan tiap halaman auth: formulir di tengah + catatan bantuan di bawahnya. */
export function IsiAuth({ children, catatan }: { children: React.ReactNode; catatan: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-8">
      <div className="w-full max-w-[448px]">{children}</div>
      <p className="mt-6 max-w-[460px] text-center text-[13px] text-fg-muted">{catatan}</p>
    </div>
  );
}

/** Kartu formulir putih di kanan. */
export function KartuAuth({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-large border border-border bg-card p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_16px_40px_-16px_rgb(15_44_89/0.18)] sm:p-9">
      {/* Logo hanya saat panel navy kiri tersembunyi (di bawah lg) */}
      <div className="flex items-center gap-2.5 lg:hidden" style={{ marginBottom: 24 }}>
        <span className="flex h-9 w-9 items-center justify-center rounded-control bg-brand text-fg-inverse">
          <ShieldCheck className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="leading-tight">
          <span className="block text-[16px] font-bold tracking-tight text-fg">ADUHAI</span>
          <span className="block text-[11.5px] text-fg-muted">Aduan &amp; Hasil Analisis Infrastruktur</span>
        </span>
      </div>
      {children}
    </div>
  );
}

