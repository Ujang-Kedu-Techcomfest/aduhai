"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, LogOut, User } from "lucide-react";
import { keluar } from "@/app/masuk/actions";
import { AvatarInisial, LencanaOpd } from "@/components/ui";
import { cn } from "@/lib/cn";

/**
 * Menu profil dropdown di kanan atas topbar (DESIGN.md §3 & 28 Nov):
 * menampilkan identitas pelaku (inisial / lencana OPD), tautan Profil, dan Keluar.
 */
export function MenuProfil({
  nama,
  subjudul,
  hrefProfil,
  singkatanOpd,
}: {
  nama: string;
  subjudul: string;
  hrefProfil: string;
  singkatanOpd?: string | null;
}) {
  const [terbuka, setTerbuka] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!terbuka) return;
    function tutupJikaLuar(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setTerbuka(false);
      }
    }
    function tutupEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setTerbuka(false);
    }
    document.addEventListener("mousedown", tutupJikaLuar);
    document.addEventListener("keydown", tutupEscape);
    return () => {
      document.removeEventListener("mousedown", tutupJikaLuar);
      document.removeEventListener("keydown", tutupEscape);
    };
  }, [terbuka]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={terbuka}
        aria-haspopup="menu"
        onClick={() => setTerbuka((v) => !v)}
        className={cn(
          "flex min-h-11 cursor-pointer items-center gap-[10px] rounded-[8px] px-1.5 py-0.5 transition-colors hover:bg-subtle sm:min-w-[200px] sm:justify-end sm:px-0 sm:py-0 md:min-h-[36px]",
          terbuka && "bg-subtle sm:bg-transparent",
        )}
      >
        {singkatanOpd ? (
          <LencanaOpd singkatan={singkatanOpd} ukuran="md" className="h-9 w-9 text-[11px]" />
        ) : (
          <AvatarInisial nama={nama} ukuran="topbar" varian="brand" />
        )}
        <div className="hidden flex-col items-start pt-[2px] text-left leading-[normal] sm:flex">
          <p className="max-w-[144px] truncate text-[14px] font-semibold leading-[normal] text-[#334155]">
            {nama}
          </p>
          <p className="max-w-[144px] truncate text-[12px] font-normal leading-[normal] text-fg-muted">
            {subjudul}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-fg-muted transition-transform duration-150",
            terbuka && "rotate-180",
          )}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>

      {terbuka && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-56 rounded-card border border-border bg-card p-1.5 shadow-card"
        >
          <div className="border-b border-border px-3 py-2 sm:hidden">
            <p className="truncate text-[13px] font-semibold text-fg">{nama}</p>
            <p className="truncate text-[11px] text-fg-muted">{subjudul}</p>
          </div>
          <Link
            role="menuitem"
            href={hrefProfil}
            onClick={() => setTerbuka(false)}
            className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-fg transition-colors hover:bg-subtle"
          >
            <User className="h-4 w-4 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            <span>Profil saya</span>
          </Link>
          <form action={keluar}>
            <button
              type="submit"
              role="menuitem"
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-medium text-status-bahaya-fg transition-colors hover:bg-status-bahaya-bg/60"
            >
              <LogOut className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
