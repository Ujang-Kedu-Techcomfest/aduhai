"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

const JEDA_KETIK_MS = 400;

/**
 * Pencarian tanpa tombol "Cari": dropdown langsung menerapkan filter, kolom teks mencari setelah jeda mengetik.
 * Hasil diperbarui di tempat (tanpa muat ulang halaman / lompat scroll). Tanpa JS, form GET biasa tetap jalan (Enter).
 * `filter` = isi form (kontrol bernama), `children` = hasil yang dipudarkan selama memuat.
 */
export function FormCariOtomatis({
  filter,
  children,
  className,
}: {
  filter: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const form = React.useRef<HTMLFormElement>(null);
  const pewaktu = React.useRef<number>(0);
  const [memuat, mulai] = React.useTransition();

  const terapkan = React.useCallback(() => {
    window.clearTimeout(pewaktu.current);
    const el = form.current;
    if (!el) return;
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(el)) {
      const s = String(v).trim();
      if (s && !(k === "urut" && s === "terbaru")) p.set(k, s);
    }
    const qs = p.toString();
    // Filter berubah → kembali ke halaman 1 (parameter halaman tidak ikut).
    mulai(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }, [pathname, router]);

  React.useEffect(() => {
    const el = form.current;
    // Dropdown kustom (components/ui/select) memancarkan "aduhai-pilih"; tunggu input tersembunyinya diperbarui.
    const saatPilih = () => window.setTimeout(terapkan, 0);
    el?.addEventListener("aduhai-pilih", saatPilih);
    return () => {
      el?.removeEventListener("aduhai-pilih", saatPilih);
      window.clearTimeout(pewaktu.current);
    };
  }, [terapkan]);

  return (
    <div data-memuat={memuat || undefined} className="group/cari space-y-6">
      <form
        ref={form}
        action={pathname}
        method="get"
        role="search"
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          terapkan();
        }}
        onChange={(e) => {
          // Pilihan dropdown: langsung. Kolom teks ditangani onInput (dengan jeda).
          if ((e.target as HTMLElement).tagName === "SELECT") terapkan();
        }}
        onInput={(e) => {
          if ((e.target as HTMLElement).tagName !== "INPUT") return;
          window.clearTimeout(pewaktu.current);
          pewaktu.current = window.setTimeout(terapkan, JEDA_KETIK_MS);
        }}
      >
        {filter}
      </form>
      <div
        aria-busy={memuat}
        className="relative space-y-6 transition-opacity duration-200 group-data-[memuat]/cari:pointer-events-none group-data-[memuat]/cari:opacity-60"
      >
        {memuat && (
          <span
            role="status"
            className="absolute left-1/2 top-3 z-10 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-fg-muted-strong shadow-card"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Memuat…
          </span>
        )}
        {children}
      </div>
    </div>
  );
}
