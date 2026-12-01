import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PanelAuth } from "./panel-auth";

/** Kerangka dua kolom halaman Masuk & Daftar: panel navy kiri, formulir kanan. */
export function KerangkaAuth({ children, catatan }: { children: React.ReactNode; catatan: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-page lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <PanelAuth />
      <main className="flex flex-col px-5 py-6 sm:px-8 lg:px-12">
        <Link
          href="/"
          className="group -ml-2 inline-flex h-11 w-fit items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-fg-muted-strong transition-[background-color,color,transform] duration-[var(--duration-sedang)] ease-[var(--ease-out)] hover:bg-brand-soft hover:text-brand active:scale-[0.97]"
        >
          <ChevronLeft
            className="h-4 w-4 transition-transform duration-[var(--duration-sedang)] ease-[var(--ease-out)] group-hover:-translate-x-1"
            strokeWidth={2.25}
            aria-hidden="true"
          />
          Kembali ke beranda
        </Link>
        <div className="flex flex-1 flex-col items-center justify-center py-8">
          <div className="w-full max-w-[448px]">{children}</div>
          <p className="mt-6 max-w-[460px] text-center text-[13px] text-fg-muted">{catatan}</p>
        </div>
      </main>
    </div>
  );
}

/** Kartu formulir putih di kanan. */
export function KartuAuth({ children }: { children: React.ReactNode }) {
  return <div className="rounded-large border border-border bg-card p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_16px_40px_-16px_rgb(15_44_89/0.18)] sm:p-9">{children}</div>;
}
