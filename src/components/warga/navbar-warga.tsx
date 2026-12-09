"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, Menu, ShieldCheck, X } from "lucide-react";
import { MenuProfil } from "@/components/layout/menu-profil";
import { MENU_WARGA } from "@/components/layout/navigasi-role";
import { MenuUtamaDesktop, MenuUtamaHp } from "@/components/layout/menu-utama";

export interface NavbarWargaProps {
  namaWarga: string;
  jumlahNotifikasi?: number;
  /**
   * Default `true`: mengikuti aturan `MENU_WARGA` (`/warga/aduan/*` menyorot `Laporanku`).
   * Set `false` saat melihat daftar Semua Aduan atau detail aduan milik warga lain agar tidak masuk ke tab `Laporanku`.
   */
  sorotLaporanku?: boolean;
}

/**
 * Komponen Navigasi Bar Khusus Role Warga:
 * - Ukuran proporsional & sleek (tinggi 64px)
 * - Teks dan tombol proporsional, rapi, dan tidak memakan banyak layar
 */
export function NavbarWarga({
  namaWarga,
  jumlahNotifikasi = 0,
  sorotLaporanku = true,
}: NavbarWargaProps) {
  const [menuHpTerbuka, setMenuHpTerbuka] = React.useState(false);
  const itemsNavigasi = React.useMemo(
    () =>
      sorotLaporanku
        ? MENU_WARGA
        : MENU_WARGA.map((item) =>
            item.id === "laporanku" ? { ...item, aktifAwalan: undefined } : item,
          ),
    [sorotLaporanku],
  );

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-[#F8FAFC]/95 backdrop-blur-md">
      <div className="wadah flex h-[72px] items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        {/* Brand & Logo */}
        <div className="flex items-center gap-6 justify-self-start">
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

        </div>

        <MenuUtamaDesktop items={itemsNavigasi} berandaHref="/warga" />

        {/* Bagian Kanan: Notifikasi & Profil */}
        <div className="flex items-center gap-2.5 justify-self-end">
          {/* Tombol Notifikasi */}
          <Link
            href="/warga/notifikasi"
            aria-label={
              jumlahNotifikasi > 0
                ? `Notifikasi (${jumlahNotifikasi} belum dibaca)`
                : "Notifikasi"
            }
            className="group relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#1E293B] transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <Bell
              className="h-4 w-4 origin-top fill-[#1E293B] group-hover:animate-[aduhai-lonceng_520ms_var(--ease-out)]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            {jumlahNotifikasi > 0 && (
              <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white tabular-nums shadow-xs ring-2 ring-white">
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

      {menuHpTerbuka && (
        <MenuUtamaHp items={itemsNavigasi} berandaHref="/warga" onPilih={() => setMenuHpTerbuka(false)} />
      )}
    </header>
  );
}
