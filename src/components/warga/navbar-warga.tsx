"use client";

import * as React from "react";
import { IsiHeaderMuncul } from "@/components/gerak/isi-header-muncul";
import { IkonTukar } from "@/components/gerak/ikon-tukar";
import { BadgeNotif } from "@/components/gerak/badge-notif";
import Link from "next/link";
import { Bell, Menu, ShieldCheck, X } from "lucide-react";
import { MenuProfil } from "@/components/layout/menu-profil";
import { MENU_WARGA } from "@/components/layout/navigasi-role";
import { MenuUtamaDesktop, MenuUtamaHp } from "@/components/layout/menu-utama";
import { useSorotLaporanku } from "./sorot-laporanku";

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
  const sorotDariHalaman = useSorotLaporanku();
  const sorot = sorotDariHalaman ?? sorotLaporanku;
  const itemsNavigasi = React.useMemo(
    () =>
      sorot
        ? MENU_WARGA
        : MENU_WARGA.map((item) =>
            item.id === "laporanku" ? { ...item, aktifAwalan: undefined } : item,
          ),
    [sorot],
  );

  return (
    <header className="sticky top-0 z-40 border-b border-white/70 bg-white/75 shadow-[0_1px_0_rgb(15_44_89/0.05),0_10px_30px_-18px_rgb(15_44_89/0.25)] backdrop-blur-xl backdrop-saturate-150">
      <IsiHeaderMuncul className="wadah flex h-16 items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        {/* Brand & Logo */}
        <div className="flex items-center gap-6 justify-self-start">
          <Link
            href="/warga"
            className="flex items-center gap-2.5 group"
            aria-label="Beranda ADUHAI"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#2F57C2] via-[#1A3D78] to-[#0F2C59] text-white shadow-[0_6px_16px_-6px_rgb(47_87_194/0.7)] ring-1 ring-white/20 transition-transform group-hover:scale-105">
              <ShieldCheck className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
            </div>
            <div className="leading-none">
              <span className="block text-[17px] font-bold leading-tight tracking-tight text-brand">
                ADUHAI
              </span>
              <span className="hidden text-[11px] text-slate-500 font-normal sm:block">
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
            className="group relative flex h-9 w-9 items-center justify-center rounded-control border border-border bg-card text-fg-muted-strong transition-colors hover:border-brand/30 hover:text-brand"
          >
            <Bell
              className="h-[18px] w-[18px] origin-top group-hover:animate-[aduhai-lonceng_520ms_var(--ease-out)]"
              strokeWidth={2}
              aria-hidden="true"
            />
            {jumlahNotifikasi > 0 && (
              <BadgeNotif
                jumlah={jumlahNotifikasi}
                className="absolute -right-1.5 -top-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-oranye px-1 text-[10.5px] font-bold leading-none text-white tabular-nums ring-2 ring-white"
              />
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
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-control border border-border bg-card text-fg hover:bg-subtle md:hidden"
          >
            <IkonTukar aktif={menuHpTerbuka} ikonDiam={Menu} ikonAktif={X} />
          </button>
        </div>
      </IsiHeaderMuncul>

      {menuHpTerbuka && (
        <MenuUtamaHp items={itemsNavigasi} berandaHref="/warga" onPilih={() => setMenuHpTerbuka(false)} />
      )}
    </header>
  );
}
