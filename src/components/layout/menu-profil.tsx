"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, LogOut, User } from "lucide-react";
import { KonfirmasiKeluar } from "@/components/auth/form-keluar";
import { AvatarInisial, LencanaOpd } from "@/components/ui";
import { cn } from "@/lib/cn";

/**
 * Menu profil di kanan atas topbar (DESIGN.md §3): identitas pelaku (inisial / lencana OPD),
 * tautan Profil, dan Keluar. Tinggi 40px, sama dengan kontrol topbar lain.
 */
export function MenuProfil({
  nama,
  subjudul,
  hrefProfil,
  singkatanOpd,
  aktif = false,
  ringkas = false,
}: {
  nama: string;
  subjudul: string;
  hrefProfil: string;
  singkatanOpd?: string | null;
  aktif?: boolean;
  ringkas?: boolean;
}) {
  const [terbuka, setTerbuka] = React.useState(false);
  const [konfirmKeluar, setKonfirmKeluar] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!terbuka) return;
    function tutupJikaLuar(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setTerbuka(false);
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

  const kelasItem =
    "flex h-10 w-full cursor-pointer items-center gap-3 rounded-control px-3 text-left text-[14px] font-medium transition-colors";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={terbuka}
        aria-haspopup="menu"
        onClick={() => setTerbuka((v) => !v)}
        className={cn(
          "group flex h-11 cursor-pointer items-center gap-2.5 rounded-control py-1 pl-1 pr-2 transition-colors duration-[var(--duration-cepat)] hover:bg-subtle sm:h-10",
          terbuka && "bg-subtle",
        )}
      >
        {singkatanOpd ? (
          <LencanaOpd singkatan={singkatanOpd} ukuran="md" className="h-9 w-9 text-[11px]" />
        ) : (
          <AvatarInisial nama={nama} ukuran="topbar" varian="brand" />
        )}
        <span
          className={cn(
            "hidden min-w-0 flex-col items-start text-left sm:flex",
            ringkas && "md:hidden lg:flex",
          )}
        >
          <span
            className={cn(
              "truncate text-[13.5px] font-semibold leading-tight text-fg",
              ringkas ? "max-w-[115px] xl:max-w-[160px]" : "max-w-[160px]",
            )}
          >
            {nama}
          </span>
          <span
            className={cn(
              "truncate text-[12px] leading-tight text-fg-muted",
              ringkas ? "max-w-[115px] xl:max-w-[160px]" : "max-w-[160px]",
            )}
          >
            {subjudul}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-fg-muted transition-transform duration-[var(--duration-sedang)] group-hover:text-fg",
            terbuka && "rotate-180",
          )}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {terbuka && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 z-50 mt-2 w-60 origin-top-right rounded-card border border-border bg-card p-1.5 shadow-[0_2px_4px_rgb(0_0_0/0.04),0_16px_32px_-12px_rgb(15_44_89/0.25)]"
          >
            <div className="mb-1 border-b border-border px-3 pb-2.5 pt-1.5">
              <p className="truncate text-[14px] font-semibold text-fg">{nama}</p>
              <p className="truncate text-[12.5px] text-fg-muted">{subjudul}</p>
            </div>
            <Link
              role="menuitem"
              href={hrefProfil}
              aria-current={aktif ? "page" : undefined}
              onClick={() => setTerbuka(false)}
              className={cn(
                kelasItem,
                "group/item",
                aktif ? "bg-selection-bg font-semibold text-brand" : "text-fg hover:bg-subtle",
              )}
            >
              <User
                className={cn(
                  "h-[18px] w-[18px] transition-colors",
                  aktif ? "text-brand" : "text-fg-muted group-hover/item:text-brand",
                )}
                strokeWidth={2}
                aria-hidden="true"
              />
              Profil saya
            </Link>
            <div>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setTerbuka(false);
                  setKonfirmKeluar(true);
                }} className={cn(kelasItem, "group/item text-status-bahaya-fg hover:bg-status-bahaya-bg")}>
                <LogOut className="h-[18px] w-[18px] transition-transform group-hover/item:translate-x-0.5" strokeWidth={2} aria-hidden="true" />
                Keluar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <KonfirmasiKeluar terbuka={konfirmKeluar} onTutup={() => setKonfirmKeluar(false)} />
    </div>
  );
}
