"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import type { ItemNavigasi } from "./navigasi-role";

function isAktif(pathname: string | null, item: ItemNavigasi, berandaHref: string): boolean {
  if (!pathname) return false;
  if (item.href === berandaHref) return pathname === berandaHref;
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return true;
  return item.aktifAwalan?.some((awalan) => pathname.startsWith(awalan)) ?? false;
}

function LabelSegera() {
  return (
    <span className="rounded-full bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-fg-muted-strong">
      Segera
    </span>
  );
}

function MenuUtamaDesktopDaftar({
  items,
  berandaHref,
  pathname,
}: {
  items: ItemNavigasi[];
  berandaHref: string;
  pathname: string | null;
}) {
  return (
    <nav aria-label="Navigasi utama" className="hidden h-full md:block">
      <ul className="flex h-full items-stretch gap-1 lg:gap-3">
        {items.map((item) => {
          if (item.segera) {
            return (
              <li key={item.id} className="flex items-center">
                <span
                  aria-disabled="true"
                  title="Halaman ini sedang disiapkan"
                  className="inline-flex cursor-not-allowed items-center gap-1.5 whitespace-nowrap px-2.5 text-[14.5px] font-medium text-fg-muted lg:px-3"
                >
                  {item.label}
                  <LabelSegera />
                </span>
              </li>
            );
          }
          const aktif = isAktif(pathname, item, berandaHref);
          return (
            <li key={item.id} className="relative flex items-center">
              <Link
                href={item.href}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-full items-center whitespace-nowrap px-2.5 text-[14.5px] transition-colors duration-[var(--duration-cepat)] lg:px-3",
                  aktif ? "font-semibold text-brand" : "font-medium text-fg-muted-strong hover:text-brand",
                )}
              >
                {item.label}
              </Link>
              {aktif && (
                <motion.span
                  layoutId="garis-menu-utama"
                  aria-hidden="true"
                  className="absolute inset-x-2.5 bottom-0 h-[2.5px] rounded-full bg-brand lg:inset-x-3"
                  transition={{ type: "spring", stiffness: 420, damping: 36 }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MenuUtamaDesktopAktif({ items, berandaHref }: { items: ItemNavigasi[]; berandaHref: string }) {
  const pathname = usePathname();
  return <MenuUtamaDesktopDaftar items={items} berandaHref={berandaHref} pathname={pathname} />;
}

/** Menu utama desktop: tautan teks di tengah navbar; garis navy tipis meluncur ke menu aktif. */
export function MenuUtamaDesktop({ items, berandaHref }: { items: ItemNavigasi[]; berandaHref: string }) {
  return (
    <React.Suspense fallback={<MenuUtamaDesktopDaftar items={items} berandaHref={berandaHref} pathname={null} />}>
      <MenuUtamaDesktopAktif items={items} berandaHref={berandaHref} />
    </React.Suspense>
  );
}

/** Menu utama HP (panel di bawah navbar). */
export function MenuUtamaHp({
  items,
  berandaHref,
  onPilih,
}: {
  items: ItemNavigasi[];
  berandaHref: string;
  onPilih: () => void;
}) {
  const pathname = usePathname();
  return (
    <motion.nav
      aria-label="Navigasi utama"
      className="overflow-hidden border-t border-slate-200/70 bg-white/95 backdrop-blur-xl md:hidden"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
    >
      <ul className="wadah space-y-1 py-3">
        {items.map((item) => {
          const Ikon = item.ikon;
          if (item.segera) {
            return (
              <li key={item.id}>
                <span
                  aria-disabled="true"
                  className="flex h-11 cursor-not-allowed items-center gap-3 px-3 text-[15px] font-medium text-fg-muted"
                >
                  <Ikon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  {item.label}
                  <LabelSegera />
                </span>
              </li>
            );
          }
          const aktif = isAktif(pathname, item, berandaHref);
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                onClick={onPilih}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-control px-3 text-[15px] transition-colors",
                  aktif
                    ? "bg-brand-soft font-semibold text-brand"
                    : "font-medium text-fg hover:bg-subtle",
                )}
              >
                <Ikon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </motion.nav>
  );
}
