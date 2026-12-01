"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Bell,
  ExternalLink,
  HelpCircle,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { LencanaOpd, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { MenuProfil } from "./menu-profil";
import {
  BOTTOM_NAV_PETUGAS,
  type GrupNavigasi,
  type ItemNavigasi,
} from "./navigasi-role";

export type TemaSidebar = "terang" | "gelap";

export interface ShellPanelProps {
  tema: TemaSidebar;
  grupMenu: GrupNavigasi[];
  berandaHref: string;
  namaPengguna: string;
  subjudulPengguna: string;
  hrefProfil: string;
  hrefNotifikasi: string;
  jumlahNotifikasi?: number;
  singkatanOpd?: string | null;
  tampilkanPapanPublik?: boolean;
  tampilkanBottomNavHp?: boolean;
  children: React.ReactNode;
}

function isItemAktif(pathname: string, href: string, berandaHref: string): boolean {
  if (href === berandaHref) {
    return pathname === berandaHref;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function IsiSidebar({
  tema,
  grupMenu,
  berandaHref,
  pathname,
  ringkas,
  singkatanOpd,
  onToggleRingkas,
  onPilihItem,
  onKlikBantuan,
}: {
  tema: TemaSidebar;
  grupMenu: GrupNavigasi[];
  berandaHref: string;
  pathname: string;
  ringkas: boolean;
  singkatanOpd?: string | null;
  onToggleRingkas?: () => void;
  onPilihItem?: () => void;
  onKlikBantuan?: () => void;
}) {
  const gelap = tema === "gelap";

  return (
    <div
      className={cn(
        "flex h-full flex-col gap-[3px] py-5",
        ringkas ? "px-2.5" : "px-3.5",
        gelap
          ? "bg-gradient-to-b from-sidebar-dark-from to-sidebar-dark-to text-sidebar-dark-text"
          : "border-r border-border bg-card text-fg lg:border-r-0",
      )}
    >
      {/* Header brand */}
      {ringkas ? (
        <div className="flex h-[74px] shrink-0 flex-col items-center gap-2.5 pb-2.5">
          <Link
            href={berandaHref}
            onClick={onPilihItem}
            aria-label="Beranda ADUHAI"
            className="inline-flex items-center justify-center"
          >
            {singkatanOpd ? (
              <LencanaOpd singkatan={singkatanOpd} ukuran="sm" onDark={gelap} />
            ) : (
              <span
                aria-hidden="true"
                className={cn(
                  "block h-7 w-7 shrink-0 rounded-[7px]",
                  gelap ? "bg-white/15" : "bg-brand",
                )}
              />
            )}
          </Link>
          {onToggleRingkas && (
            <button
              type="button"
              onClick={onToggleRingkas}
              aria-label="Lebarkan sidebar"
              title="Lebarkan sidebar"
              className={cn(
                "hidden cursor-pointer items-center justify-center rounded-[7px] p-1 transition-colors lg:inline-flex",
                gelap
                  ? "text-sidebar-dark-icon hover:bg-white/10 hover:text-fg-inverse"
                  : "text-fg-muted hover:bg-subtle hover:text-fg",
              )}
            >
              <PanelLeftOpen className="h-[17px] w-[17px]" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-2 pb-4">
          <Link
            href={berandaHref}
            onClick={onPilihItem}
            className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden"
            aria-label="Beranda ADUHAI"
          >
            {singkatanOpd ? (
              <LencanaOpd singkatan={singkatanOpd} ukuran="sm" onDark={gelap} />
            ) : (
              <span
                aria-hidden="true"
                className={cn(
                  "block h-7 w-7 shrink-0 rounded-[7px]",
                  gelap ? "bg-white/15" : "bg-brand",
                )}
              />
            )}
            <div className="min-w-0 flex-1 leading-[normal]">
              <p
                className={cn(
                  "truncate text-[15.5px] font-bold leading-[19px]",
                  gelap ? "text-fg-inverse" : "text-brand",
                )}
              >
                ADUHAI
              </p>
              <p
                className={cn(
                  "truncate text-[10px] font-normal leading-[12.5px]",
                  gelap ? "text-sidebar-dark-icon" : "text-fg-muted",
                )}
              >
                {singkatanOpd ? `Portal ${singkatanOpd}` : "Kota Semarang"}
              </p>
            </div>
          </Link>

          {onToggleRingkas && (
            <button
              type="button"
              onClick={onToggleRingkas}
              aria-label="Ciutkan sidebar"
              title="Ciutkan sidebar"
              className={cn(
                "hidden shrink-0 cursor-pointer items-center justify-center rounded-[7px] p-1 transition-colors lg:inline-flex",
                gelap
                  ? "text-sidebar-dark-icon hover:bg-white/10 hover:text-fg-inverse"
                  : "text-fg-muted hover:bg-subtle hover:text-fg",
              )}
            >
              <PanelLeftClose className="h-[17px] w-[17px]" strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Daftar grup menu */}
      <nav aria-label="Menu utama" className="flex flex-1 flex-col gap-[3px] overflow-y-auto">
        {grupMenu.map((grup) => (
          <div key={grup.judul} className="flex flex-col gap-[3px]">
            {ringkas ? (
              <div className="flex items-center justify-center py-1.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-px w-7",
                    gelap ? "bg-white/15" : "bg-border",
                  )}
                />
              </div>
            ) : (
              <p
                className={cn(
                  "pt-3 pb-1 pl-2.5 text-[10px] font-semibold uppercase leading-[12px] tracking-[0.55px]",
                  gelap ? "text-sidebar-dark-icon/80" : "text-fg-muted",
                )}
              >
                {grup.judul}
              </p>
            )}
            <ul className="flex flex-col gap-[3px]">
              {grup.items.map((item) => {
                const aktif = isItemAktif(pathname, item.href, berandaHref);
                const Ikon = item.ikon;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onClick={onPilihItem}
                      aria-label={ringkas ? item.label : undefined}
                      aria-current={aktif ? "page" : undefined}
                      title={ringkas ? item.label : undefined}
                      className={cn(
                        "relative flex min-h-11 items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-[13px] leading-[16px] transition-colors duration-[var(--duration-cepat)] lg:min-h-0",
                        ringkas && "justify-center px-2",
                        aktif
                          ? gelap
                            ? "bg-card font-semibold text-brand"
                            : "bg-brand font-semibold text-fg-inverse"
                          : gelap
                            ? "font-medium text-sidebar-dark-text hover:bg-white/10"
                            : "font-medium text-fg hover:bg-subtle",
                      )}
                    >
                      <Ikon
                        className={cn(
                          "h-[17px] w-[17px] shrink-0",
                          aktif
                            ? gelap
                              ? "text-brand"
                              : "text-fg-inverse"
                            : gelap
                              ? "text-sidebar-dark-icon"
                              : "text-fg-muted",
                        )}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      {!ringkas && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {typeof item.badge === "number" && item.badge > 0 && (
                            <span
                              className={cn(
                                "inline-flex h-[20px] min-w-[21px] items-center justify-center rounded-full border px-1.5 text-[11px] font-semibold leading-none tabular-nums",
                                aktif
                                  ? gelap
                                    ? "border-transparent bg-brand text-fg-inverse"
                                    : "border-transparent bg-card text-brand"
                                  : gelap
                                    ? "border-badge-champagne-bg bg-badge-champagne-bg text-badge-champagne-fg"
                                    : "border-attention-border bg-attention-bg text-attention-fg",
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                      {ringkas &&
                        typeof item.badge === "number" &&
                        item.badge > 0 && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute left-[22px] -top-0.5 inline-flex items-center justify-center rounded-full border px-1 py-px text-[10px] font-semibold leading-none tabular-nums",
                              gelap
                                ? "border-badge-champagne-bg bg-badge-champagne-bg text-badge-champagne-fg"
                                : "border-attention-border bg-attention-bg text-attention-fg",
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer Bantuan & Panduan */}
      <div className="mt-auto">
        <button
          type="button"
          onClick={onKlikBantuan}
          aria-label={ringkas ? "Bantuan & Panduan" : undefined}
          title={ringkas ? "Bantuan & Panduan" : undefined}
          className={cn(
            "flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-[13px] font-medium leading-[16px] transition-colors lg:min-h-0",
            ringkas && "justify-center px-2",
            gelap
              ? "text-sidebar-dark-icon hover:bg-white/10 hover:text-fg-inverse"
              : "text-fg-muted hover:bg-subtle hover:text-fg",
          )}
        >
          <HelpCircle className="h-[17px] w-[17px] shrink-0" strokeWidth={2} aria-hidden="true" />
          {!ringkas && <span className="truncate">Bantuan &amp; Panduan</span>}
        </button>
      </div>
    </div>
  );
}

/**
 * Shell utama untuk Admin Kota, Operator OPD, dan Petugas Lapangan (RESPONSIF.md):
 * - >= lg (1024px): sidebar Lebar (248px) / Ringkas (72px)
 * - < lg: drawer slide dari kiri dengan Esc, backdrop, dan manajemen fokus
 * - Petugas HP (< md): bottom nav fixed dengan env(safe-area-inset-bottom)
 */
export function ShellPanel({
  tema,
  grupMenu,
  berandaHref,
  namaPengguna,
  subjudulPengguna,
  hrefProfil,
  hrefNotifikasi,
  jumlahNotifikasi = 0,
  singkatanOpd,
  tampilkanPapanPublik = false,
  tampilkanBottomNavHp = false,
  children,
}: ShellPanelProps) {
  const pathname = usePathname();
  const kurangiGerak = useReducedMotion();
  const { tampilkanToast } = useToast();
  const [ringkas, setRingkas] = React.useState(false);
  const [drawerTerbuka, setDrawerTerbuka] = React.useState(false);
  const drawerRef = React.useRef<HTMLDivElement>(null);

  function bukaPanduan() {
    setDrawerTerbuka(false);
    tampilkanToast({
      jenis: "sukses",
      pesan:
        "Panduan operasional: verifikasi laporan urut skor prioritas tertinggi, tinjau bukti ragu AI, dan pantau ketepatan OPD.",
    });
  }

  React.useEffect(() => {
    if (!drawerTerbuka) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = window.setTimeout(() => {
      drawerRef.current?.focus();
    }, 10);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawerTerbuka(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      prevFocus?.focus?.();
    };
  }, [drawerTerbuka]);

  return (
    <div className="flex min-h-screen bg-page">
      {/* Sidebar Desktop >= lg */}
      <aside
        className={cn(
          "hidden shrink-0 transition-[width] duration-[var(--duration-sedang)] ease-[var(--ease-in-out)] lg:block",
          tema === "gelap"
            ? "bg-sidebar-dark-to"
            : "border-r border-border bg-card",
          ringkas ? "lg:w-[62px]" : "lg:w-[212px]",
        )}
      >
        <div className="lg:sticky lg:top-0 lg:h-dvh">
          <IsiSidebar
            tema={tema}
            grupMenu={grupMenu}
            berandaHref={berandaHref}
            pathname={pathname}
            ringkas={ringkas}
            singkatanOpd={singkatanOpd}
            onToggleRingkas={() => setRingkas((v) => !v)}
            onKlikBantuan={bukaPanduan}
          />
        </div>
      </aside>

      {/* Drawer Mobile & Tablet (< lg) */}
      <AnimatePresence>
        {drawerTerbuka && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
          >
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: kurangiGerak ? 0 : 0.2 }}
              onClick={() => setDrawerTerbuka(false)}
              className="fixed inset-0 bg-black/45"
            />
            <motion.div
              ref={drawerRef}
              tabIndex={-1}
              initial={kurangiGerak ? { x: 0 } : { x: -264 }}
              animate={{ x: 0 }}
              exit={kurangiGerak ? { opacity: 0 } : { x: -264 }}
              transition={{
                duration: kurangiGerak ? 0 : 0.26,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="relative z-10 h-full w-[264px] outline-none"
            >
              <button
                type="button"
                onClick={() => setDrawerTerbuka(false)}
                aria-label="Tutup menu"
                className="absolute right-3 top-3 z-20 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-control bg-card/95 text-fg shadow-sm"
              >
                <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </button>
              <IsiSidebar
                tema={tema}
                grupMenu={grupMenu}
                berandaHref={berandaHref}
                pathname={pathname}
                ringkas={false}
                singkatanOpd={singkatanOpd}
                onPilihItem={() => setDrawerTerbuka(false)}
                onKlikBantuan={bukaPanduan}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Kolom Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar Sticky 54px di desktop */}
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2.5 border-b border-border bg-card px-4 py-2 md:h-[54px] md:px-6 lg:px-7">
          <div className="flex items-center gap-2.5">
            {!tampilkanBottomNavHp && (
              <button
                type="button"
                onClick={() => setDrawerTerbuka(true)}
                aria-label="Buka menu navigasi"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[8px] text-fg hover:bg-subtle lg:hidden"
              >
                <Menu className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            {tampilkanBottomNavHp && (
              <Link
                href={berandaHref}
                className="flex items-center gap-2 lg:hidden"
              >
                {singkatanOpd ? (
                  <LencanaOpd singkatan={singkatanOpd} ukuran="sm" />
                ) : (
                  <span aria-hidden="true" className="block h-7 w-7 rounded-[7px] bg-brand" />
                )}
                <span className="text-[15px] font-bold leading-[normal] text-brand">
                  ADUHAI
                </span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={hrefNotifikasi}
              aria-label={
                jumlahNotifikasi > 0
                  ? `Notifikasi (${jumlahNotifikasi} belum dibaca)`
                  : "Notifikasi"
              }
              className="relative inline-flex h-11 w-11 items-center justify-center rounded-[7px] border border-border bg-card text-fg transition-colors hover:bg-subtle md:h-[36px] md:w-[36px]"
            >
              <Bell className="h-[17px] w-[17px] text-fg" strokeWidth={2} aria-hidden="true" />
              {jumlahNotifikasi > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute right-[8px] top-[7px] h-[7px] w-[7px] rounded-full bg-[#CA8A04]"
                />
              )}
            </Link>

            {tampilkanPapanPublik && (
              <Link
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden h-[34px] items-center justify-center gap-1.5 rounded-[7px] border border-border bg-card px-3.5 text-[12.5px] font-medium leading-[normal] text-fg transition-colors hover:bg-subtle sm:inline-flex"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-fg" strokeWidth={2} aria-hidden="true" />
                <span>Lihat Papan Publik</span>
              </Link>
            )}

            <MenuProfil
              nama={namaPengguna}
              subjudul={subjudulPengguna}
              hrefProfil={hrefProfil}
              singkatanOpd={singkatanOpd}
            />
          </div>
        </header>

        {/* Area Konten: HP 16px, md 24px, lg 28px horizontal & 20px atas */}
        <main
          className={cn(
            "min-w-0 flex-1 px-4 py-5 md:px-6 md:py-5 lg:px-7 lg:pt-5 lg:pb-7",
            tampilkanBottomNavHp && "pb-24 md:pb-6 lg:pb-7",
          )}
        >
          {children}
        </main>
      </div>

      {/* Bottom Navigation HP khusus Petugas Lapangan */}
      {tampilkanBottomNavHp && (
        <BottomNavPetugas pathname={pathname} items={BOTTOM_NAV_PETUGAS} />
      )}
    </div>
  );
}

function BottomNavPetugas({
  pathname,
  items,
}: {
  pathname: string;
  items: ItemNavigasi[];
}) {
  return (
    <nav
      aria-label="Navigasi bawah petugas"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden"
    >
      <ul className="grid grid-cols-5 gap-1">
        {items.map((item) => {
          const aktif = isItemAktif(pathname, item.href, "/petugas");
          const Ikon = item.ikon;
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-control py-1 text-[11px] font-medium transition-colors",
                  aktif
                    ? "bg-brand text-fg-inverse"
                    : "text-fg-muted hover:bg-subtle hover:text-fg",
                )}
              >
                <Ikon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                <span className="max-w-full truncate px-1">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
