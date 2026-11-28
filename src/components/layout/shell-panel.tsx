"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  ExternalLink,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  X,
} from "lucide-react";
import { LencanaOpd } from "@/components/ui";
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
}: {
  tema: TemaSidebar;
  grupMenu: GrupNavigasi[];
  berandaHref: string;
  pathname: string;
  ringkas: boolean;
  singkatanOpd?: string | null;
  onToggleRingkas?: () => void;
  onPilihItem?: () => void;
}) {
  const gelap = tema === "gelap";

  return (
    <div
      className={cn(
        "flex h-full flex-col",
        gelap
          ? "bg-gradient-to-b from-sidebar-dark-from to-sidebar-dark-to text-sidebar-dark-text"
          : "bg-card text-fg border-r border-border",
      )}
    >
      {/* Header brand */}
      <div
        className={cn(
          "flex h-16 shrink-0 items-center justify-between px-4",
          gelap ? "border-b border-white/10" : "border-b border-border",
        )}
      >
        <Link
          href={berandaHref}
          onClick={onPilihItem}
          className={cn(
            "flex items-center gap-2.5 overflow-hidden",
            ringkas && "mx-auto",
          )}
          aria-label="Beranda ADUHAI"
        >
          {singkatanOpd ? (
            <LencanaOpd singkatan={singkatanOpd} ukuran="md" onDark={gelap} />
          ) : (
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-control",
                gelap ? "bg-white/15 text-fg-inverse" : "bg-brand text-fg-inverse",
              )}
            >
              <ShieldCheck className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </span>
          )}
          {!ringkas && (
            <div className="min-w-0">
              <p
                className={cn(
                  "truncate text-[16px] font-bold tracking-tight leading-tight",
                  gelap ? "text-fg-inverse" : "text-brand",
                )}
              >
                ADUHAI
              </p>
              <p
                className={cn(
                  "truncate text-[11px] leading-tight",
                  gelap ? "text-sidebar-dark-icon" : "text-fg-muted",
                )}
              >
                {singkatanOpd ? `Portal ${singkatanOpd}` : "Admin Kota"}
              </p>
            </div>
          )}
        </Link>

        {onToggleRingkas && !ringkas && (
          <button
            type="button"
            onClick={onToggleRingkas}
            aria-label="Ciutkan sidebar"
            title="Ciutkan sidebar"
            className={cn(
              "hidden h-8 w-8 cursor-pointer items-center justify-center rounded-control transition-colors md:inline-flex",
              gelap
                ? "text-sidebar-dark-icon hover:bg-white/10 hover:text-fg-inverse"
                : "text-fg-muted hover:bg-subtle hover:text-fg",
            )}
          >
            <PanelLeftClose className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Daftar grup menu */}
      <nav
        aria-label="Menu utama"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {grupMenu.map((grup) => (
          <div key={grup.judul} className="space-y-1">
            {!ringkas && (
              <p
                className={cn(
                  "px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.06em]",
                  gelap ? "text-sidebar-dark-icon/80" : "text-fg-muted",
                )}
              >
                {grup.judul}
              </p>
            )}
            <ul className="space-y-1">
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
                        "relative flex h-10 items-center gap-3 rounded-control px-3 text-[14px] transition-colors",
                        ringkas && "justify-center px-0",
                        aktif
                          ? gelap
                            ? "bg-card font-semibold text-brand"
                            : "bg-brand font-semibold text-fg-inverse"
                          : gelap
                            ? "text-sidebar-dark-text hover:bg-white/10"
                            : "text-fg hover:bg-subtle",
                      )}
                    >
                      <Ikon
                        className={cn(
                          "h-5 w-5 shrink-0",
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
                                "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                                aktif
                                  ? gelap
                                    ? "bg-brand text-fg-inverse"
                                    : "bg-card text-brand"
                                  : gelap
                                    ? "bg-badge-champagne-bg text-badge-champagne-fg"
                                    : "bg-attention-bg text-attention-fg",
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
                              "absolute right-2.5 top-2 h-2 w-2 rounded-full",
                              gelap ? "bg-badge-champagne-bg" : "bg-accent-gold",
                            )}
                          />
                        )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Tombol lebarkan saat mode Ringkas */}
      {onToggleRingkas && ringkas && (
        <div
          className={cn(
            "hidden p-3 md:flex md:justify-center",
            gelap ? "border-t border-white/10" : "border-t border-border",
          )}
        >
          <button
            type="button"
            onClick={onToggleRingkas}
            aria-label="Lebarkan sidebar"
            title="Lebarkan sidebar"
            className={cn(
              "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-control transition-colors",
              gelap
                ? "text-sidebar-dark-icon hover:bg-white/10 hover:text-fg-inverse"
                : "text-fg-muted hover:bg-subtle hover:text-fg",
            )}
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Shell utama untuk Admin Kota, Operator OPD, dan Petugas Lapangan.
 * Mendukung sidebar Lebar (248px) / Ringkas (72px), topbar sticky 64px,
 * drawer mobile, dan bottom navigation HP untuk Petugas Lapangan.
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
  const [ringkas, setRingkas] = React.useState(false);
  const [drawerTerbuka, setDrawerTerbuka] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-page">
      {/* Sidebar Desktop */}
      <aside
        className={cn(
          "hidden shrink-0 transition-[width] duration-200 md:sticky md:top-0 md:block md:h-screen",
          ringkas ? "md:w-[72px]" : "md:w-[248px]",
        )}
      >
        <IsiSidebar
          tema={tema}
          grupMenu={grupMenu}
          berandaHref={berandaHref}
          pathname={pathname}
          ringkas={ringkas}
          singkatanOpd={singkatanOpd}
          onToggleRingkas={() => setRingkas((v) => !v)}
        />
      </aside>

      {/* Drawer Mobile / Tablet */}
      {drawerTerbuka && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            aria-hidden="true"
            onClick={() => setDrawerTerbuka(false)}
            className="fixed inset-0 bg-black/40"
          />
          <div className="relative z-10 h-full w-[264px]">
            <button
              type="button"
              onClick={() => setDrawerTerbuka(false)}
              aria-label="Tutup menu"
              className="absolute right-3 top-3.5 z-20 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-control bg-card/90 text-fg shadow-sm"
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
            />
          </div>
        </div>
      )}

      {/* Kolom Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar Sticky 64px (tanpa kolom cari per DESIGN.md §3) */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            {!tampilkanBottomNavHp && (
              <button
                type="button"
                onClick={() => setDrawerTerbuka(true)}
                aria-label="Buka menu navigasi"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-control text-fg hover:bg-subtle md:hidden"
              >
                <Menu className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            {tampilkanBottomNavHp && (
              <Link
                href={berandaHref}
                className="flex items-center gap-2 md:hidden"
              >
                {singkatanOpd ? (
                  <LencanaOpd singkatan={singkatanOpd} ukuran="sm" />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-control bg-brand text-fg-inverse">
                    <ShieldCheck className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </span>
                )}
                <span className="text-[15px] font-bold tracking-tight text-brand">
                  ADUHAI
                </span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2">
            {tampilkanPapanPublik && (
              <Link
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden h-9 items-center gap-1.5 rounded-control border border-border-control bg-card px-3 text-[13px] font-medium text-fg transition-colors hover:bg-subtle sm:inline-flex"
              >
                <span>Lihat Papan Publik</span>
                <ExternalLink className="h-3.5 w-3.5 text-fg-muted" strokeWidth={2} aria-hidden="true" />
              </Link>
            )}

            <Link
              href={hrefNotifikasi}
              aria-label={
                jumlahNotifikasi > 0
                  ? `Notifikasi (${jumlahNotifikasi} belum dibaca)`
                  : "Notifikasi"
              }
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-control text-fg hover:bg-subtle"
            >
              <Bell className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              {jumlahNotifikasi > 0 && (
                <span className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-attention-bg px-1 text-[10px] font-bold text-attention-fg ring-1 ring-attention-border">
                  {jumlahNotifikasi > 99 ? "99+" : jumlahNotifikasi}
                </span>
              )}
            </Link>

            <MenuProfil
              nama={namaPengguna}
              subjudul={subjudulPengguna}
              hrefProfil={hrefProfil}
              singkatanOpd={singkatanOpd}
            />
          </div>
        </header>

        {/* Area Konten */}
        <main
          className={cn(
            "flex-1 px-4 py-6 sm:px-8",
            tampilkanBottomNavHp && "pb-24 md:pb-6",
          )}
        >
          {children}
        </main>
      </div>

      {/* Bottom Navigation HP khusus Petugas Lapangan (DESIGN.md 26 Nov) */}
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
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card px-2 py-1.5 md:hidden"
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
                  "flex flex-col items-center justify-center gap-0.5 rounded-control py-1.5 text-[11px] font-medium transition-colors",
                  aktif
                    ? "bg-brand text-fg-inverse"
                    : "text-fg-muted hover:bg-subtle hover:text-fg",
                )}
              >
                <Ikon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                <span className="truncate max-w-full px-1">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
