"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Menu, ShieldCheck, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { MenuProfil } from "@/components/layout/menu-profil";
import { MENU_WARGA } from "@/components/layout/navigasi-role";

export interface NavbarWargaProps {
  namaWarga: string;
  jumlahNotifikasi?: number;
}

function isAktif(pathname: string, href: string): boolean {
  if (href === "/warga") return pathname === "/warga";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Komponen Navigasi Bar Khusus Role Warga:
 * - Ukuran proporsional & sleek (tinggi 64px)
 * - Teks dan tombol proporsional, rapi, dan tidak memakan banyak layar
 */
export function NavbarWarga({
  namaWarga,
  jumlahNotifikasi = 0,
}: NavbarWargaProps) {
  const pathname = usePathname();
  const [menuHpTerbuka, setMenuHpTerbuka] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-[#F8FAFC]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand & Logo */}
        <div className="flex items-center gap-6">
          <Link
            href="/warga"
            className="flex items-center gap-2.5 group"
            aria-label="Beranda ADUHAI"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F2C59] text-white shadow-xs transition-transform group-hover:scale-105">
              <ShieldCheck className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
            </div>
            <div className="leading-none">
              <span className="block text-xl font-bold tracking-tight text-[#1E293B]">
                ADUHAI
              </span>
              <span className="hidden text-[11px] text-slate-500 font-normal sm:block mt-0.5">
                Aduan &amp; Hasil Analisis Infrastruktur
              </span>
            </div>
          </Link>

          {/* Menu Navigasi Desktop */}
          <nav aria-label="Navigasi Warga" className="hidden items-center gap-1 md:flex">
            {MENU_WARGA.map((item) => {
              const aktif = isAktif(pathname, item.href);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={aktif ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 items-center rounded-md px-3 text-[13.5px] transition-colors whitespace-nowrap",
                    aktif
                      ? "font-semibold text-[#0F2C59] bg-slate-200/60"
                      : "font-normal text-[#1E293B] hover:text-[#0F2C59] hover:bg-slate-100/70",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bagian Kanan: Notifikasi & Profil */}
        <div className="flex items-center gap-2.5">
          {/* Tombol Notifikasi */}
          <Link
            href="/warga/notifikasi"
            aria-label={
              jumlahNotifikasi > 0
                ? `Notifikasi (${jumlahNotifikasi} belum dibaca)`
                : "Notifikasi"
            }
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#1E293B] transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <Bell className="h-4 w-4 fill-[#1E293B]" strokeWidth={1.5} aria-hidden="true" />
            {jumlahNotifikasi > 0 && (
              <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white shadow-xs ring-2 ring-white">
                {jumlahNotifikasi > 99 ? "99+" : jumlahNotifikasi}
              </span>
            )}
          </Link>

          {/* Menu Profil Warga */}
          <MenuProfil
            nama={namaWarga}
            subjudul="Warga"
            hrefProfil="/warga/profil"
          />

          {/* Toggle Hamburger Mobile */}
          <button
            type="button"
            onClick={() => setMenuHpTerbuka((v) => !v)}
            aria-label={menuHpTerbuka ? "Tutup menu" : "Buka menu"}
            aria-expanded={menuHpTerbuka}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-[#1E293B] hover:bg-slate-100 md:hidden"
          >
            {menuHpTerbuka ? (
              <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Navigasi Mobile Responsif */}
      {menuHpTerbuka && (
        <nav
          aria-label="Navigasi mobile"
          className="border-t border-border bg-[#F8FAFC] px-4 py-2.5 md:hidden shadow-md animate-in fade-in-50 duration-150"
        >
          <ul className="space-y-1">
            {MENU_WARGA.map((item) => {
              const aktif = isAktif(pathname, item.href);
              const Ikon = item.ikon;
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    onClick={() => setMenuHpTerbuka(false)}
                    aria-current={aktif ? "page" : undefined}
                    className={cn(
                      "flex h-9 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors",
                      aktif
                        ? "bg-[#0F2C59] text-white"
                        : "text-[#1E293B] hover:bg-slate-200/60",
                    )}
                  >
                    <Ikon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
  );
}
