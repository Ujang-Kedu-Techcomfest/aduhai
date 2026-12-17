"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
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
  padat = false,
}: {
  items: ItemNavigasi[];
  berandaHref: string;
  pathname: string | null;
  padat?: boolean;
}) {
  const daftarRef = React.useRef<HTMLUListElement>(null);
  const idAktif = items.find((item) => !item.segera && isAktif(pathname, item, berandaHref))?.id ?? null;
  const [garis, setGaris] = React.useState<{ x: number; w: number } | null>(null);
  // Muat pertama: garis langsung di tempat; setelahnya baru meluncur saat pindah menu.
  const [animasikan, setAnimasikan] = React.useState(false);

  // Garis hanya bergeser horizontal (x & lebar) di dalam menu, diukur dari menu aktif.
  // Sengaja tidak memakai layoutId: itu mengukur relatif halaman, sehingga pindah halaman dari posisi
  // tergulir membuat garis "terbang" dari bawah ke atas pada header lengket.
  React.useLayoutEffect(() => {
    const ul = daftarRef.current;
    const ukur = () => {
      const el = idAktif ? ul?.querySelector<HTMLElement>(`[data-menu="${idAktif}"]`) : null;
      if (!ul || !el) return setGaris(null);
      // Selisih terhadap <ul> (bukan offsetLeft: induk <li> relative membuat offsetLeft selalu 0).
      const a = el.getBoundingClientRect();
      const b = ul.getBoundingClientRect();
      setGaris({ x: a.left - b.left, w: a.width });
    };
    ukur();
    window.addEventListener("resize", ukur);
    return () => window.removeEventListener("resize", ukur);
  }, [idAktif]);
  React.useEffect(() => {
    if (!garis || animasikan) return;
    const id = requestAnimationFrame(() => setAnimasikan(true));
    return () => cancelAnimationFrame(id);
  }, [garis, animasikan]);

  return (
    <nav aria-label="Navigasi utama" className="hidden h-full md:block">
      <ul ref={daftarRef} className={cn("relative flex h-full items-stretch", padat ? "gap-0.5 lg:gap-1.5 xl:gap-3" : "gap-1 lg:gap-3")}>
        {items.map((item) => {
          if (item.segera) {
            return (
              <li key={item.id} className="flex items-center">
                <span
                  aria-disabled="true"
                  title="Halaman ini sedang disiapkan"
                  className={cn(
                    "inline-flex cursor-not-allowed items-center gap-1.5 whitespace-nowrap font-medium text-fg-muted",
                    padat ? "px-2 text-[13.5px] lg:px-2.5 lg:text-[14.5px] xl:px-3" : "px-2.5 text-[14.5px] lg:px-3",
                  )}
                >
                  {item.label}
                  <LabelSegera />
                </span>
              </li>
            );
          }
          const aktif = item.id === idAktif;
          return (
            <li key={item.id} className="relative flex items-center">
              <Link
                href={item.href}
                data-menu={item.id}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-full items-center whitespace-nowrap transition-colors duration-[var(--duration-cepat)]",
                  padat ? "px-2 text-[13.5px] lg:px-2.5 lg:text-[14.5px] xl:px-3" : "px-2.5 text-[14.5px] lg:px-3",
                  aktif ? "font-semibold text-brand" : "font-medium text-fg-muted-strong hover:text-brand",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
        {garis && (
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-[2.5px] rounded-full bg-brand"
            initial={false}
            animate={{
              x: garis.x + (padat ? 8 : 10),
              width: Math.max(0, garis.w - (padat ? 16 : 20)),
            }}
            transition={animasikan ? { type: "spring", stiffness: 420, damping: 36 } : { duration: 0 }}
          />
        )}
      </ul>
    </nav>
  );
}

/** Aturan sorot tambahan per halaman, dihitung dari pathname yang SAMA dengan penanda garis (tidak tertinggal satu render). */
export type SusunItemMenu = (items: ItemNavigasi[], pathname: string | null, cari: URLSearchParams | null) => ItemNavigasi[];

function MenuUtamaDesktopAktif({
  items,
  berandaHref,
  susun,
  padat = false,
}: {
  items: ItemNavigasi[];
  berandaHref: string;
  susun?: SusunItemMenu;
  padat?: boolean;
}) {
  const pathname = usePathname();
  const cari = useSearchParams();
  return <MenuUtamaDesktopDaftar items={susun ? susun(items, pathname, cari) : items} berandaHref={berandaHref} pathname={pathname} padat={padat} />;
}

/** Menu utama desktop: tautan teks di tengah navbar; garis navy tipis meluncur ke menu aktif. */
export function MenuUtamaDesktop({
  items,
  berandaHref,
  susun,
  padat = false,
}: {
  items: ItemNavigasi[];
  berandaHref: string;
  susun?: SusunItemMenu;
  padat?: boolean;
}) {
  return (
    <React.Suspense fallback={<MenuUtamaDesktopDaftar items={items} berandaHref={berandaHref} pathname={null} padat={padat} />}>
      <MenuUtamaDesktopAktif items={items} berandaHref={berandaHref} susun={susun} padat={padat} />
    </React.Suspense>
  );
}

/** Menu utama HP (panel di bawah navbar). */
export function MenuUtamaHp({
  items: itemsDasar,
  berandaHref,
  onPilih,
  susun,
}: {
  items: ItemNavigasi[];
  berandaHref: string;
  onPilih: () => void;
  susun?: SusunItemMenu;
}) {
  const pathname = usePathname();
  const cari = useSearchParams();
  const items = susun ? susun(itemsDasar, pathname, cari) : itemsDasar;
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
