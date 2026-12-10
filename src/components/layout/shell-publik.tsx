"use client";

import * as React from "react";
import { IsiHeaderMuncul } from "@/components/gerak/isi-header-muncul";
import { IkonTukar } from "@/components/gerak/ikon-tukar";
import Link from "next/link";
import { Bell, FilePlus2, Menu, ShieldCheck, X, LogIn } from "lucide-react";
import { FooterSitus } from "./footer-situs";
import { MenuProfil } from "./menu-profil";
import { MenuUtamaDesktop, MenuUtamaHp } from "./menu-utama";
import { MENU_PUBLIK, MENU_WARGA, type ItemNavigasi } from "./navigasi-role";

function FooterAduhai() {
  return <FooterSitus mode="publik" />;
}

function NavbarPublikWarga({
  items,
  berandaHref,
  kanan,
}: {
  items: ItemNavigasi[];
  berandaHref: string;
  kanan: React.ReactNode;
}) {
  const [menuHpTerbuka, setMenuHpTerbuka] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-white/70 bg-white/75 shadow-[0_1px_0_rgb(15_44_89/0.05),0_10px_30px_-18px_rgb(15_44_89/0.25)] backdrop-blur-xl backdrop-saturate-150">
      <IsiHeaderMuncul className="wadah flex h-16 items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <Link href={berandaHref} className="flex min-h-11 items-center gap-2.5 justify-self-start" aria-label="Beranda ADUHAI">
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#2F57C2] via-[#1A3D78] to-[#0F2C59] text-white shadow-[0_6px_16px_-6px_rgb(47_87_194/0.7)] ring-1 ring-white/20">
            <ShieldCheck className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block text-[17px] font-bold leading-tight tracking-tight text-brand">ADUHAI</span>
            <span className="hidden text-[11px] text-fg-muted lg:block">Aduan &amp; Hasil Analisis Infrastruktur</span>
          </span>
        </Link>

        <MenuUtamaDesktop items={items} berandaHref={berandaHref} />

        <div className="flex items-center gap-2 justify-self-end">
          {kanan}
          <button
            type="button"
            onClick={() => setMenuHpTerbuka((v) => !v)}
            aria-label={menuHpTerbuka ? "Tutup menu" : "Buka menu"}
            aria-expanded={menuHpTerbuka}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-control text-fg hover:bg-subtle md:hidden"
          >
            <IkonTukar aktif={menuHpTerbuka} ikonDiam={Menu} ikonAktif={X} />
          </button>
        </div>
      </IsiHeaderMuncul>

      {menuHpTerbuka && (
        <MenuUtamaHp items={items} berandaHref={berandaHref} onPilih={() => setMenuHpTerbuka(false)} />
      )}
    </header>
  );
}

/** Shell halaman Publik / Tamu (tanpa login). */
export function ShellPublik({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarPublikWarga
        items={MENU_PUBLIK}
        berandaHref="/"
        kanan={
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/daftar"
              className="group relative hidden h-10 items-center justify-center whitespace-nowrap px-3 text-[14px] font-semibold text-brand transition-[color,transform] duration-200 hover:text-brand-hover active:scale-[0.97] sm:inline-flex"
            >
              Daftar
              <span
                aria-hidden="true"
                className="absolute inset-x-3 bottom-1.5 h-[2px] origin-left scale-x-0 rounded-full bg-brand transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-x-100"
              />
            </Link>
            <Link
              href="/masuk"
              className="group inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-control bg-brand px-4 text-[14px] font-semibold text-fg-inverse shadow-[0_1px_2px_rgb(15_44_89/0.2),0_6px_16px_-6px_rgb(15_44_89/0.45)] transition-[background-color,box-shadow,transform] duration-[var(--duration-cepat)] hover:bg-brand-hover hover:shadow-[0_1px_2px_rgb(15_44_89/0.2),0_10px_22px_-8px_rgb(15_44_89/0.55)] active:scale-[0.97] sm:px-5"
            >
              <LogIn
                className="h-[18px] w-[18px] transition-transform duration-[var(--duration-sedang)] group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
              Masuk
            </Link>
          </div>
        }
      />
      <main className="flex-1">{children}</main>
      <FooterAduhai />
    </div>
  );
}

/** Shell halaman Warga (sudah login). */
export function ShellWarga({
  namaWarga,
  jumlahNotifikasi = 0,
  children,
}: {
  namaWarga: string;
  jumlahNotifikasi?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarPublikWarga
        items={MENU_WARGA}
        berandaHref="/warga"
        kanan={
          <div className="flex items-center gap-2">
            <Link
              href="/warga/lapor"
              className="inline-flex h-10 items-center gap-1.5 rounded-control bg-brand px-3.5 text-[14px] font-medium text-fg-inverse transition-colors hover:bg-brand-hover whitespace-nowrap"
            >
              <FilePlus2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              <span>Lapor</span>
            </Link>
            <Link
              href="/warga/notifikasi"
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
              nama={namaWarga}
              subjudul="Warga"
              hrefProfil="/warga/profil"
            />
          </div>
        }
      />
      <main className="flex-1">{children}</main>
      <FooterAduhai />
    </div>
  );
}
