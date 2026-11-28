"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, FilePlus2, Menu, ShieldCheck, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { MenuProfil } from "./menu-profil";
import { MENU_PUBLIK, MENU_WARGA, type ItemNavigasi } from "./navigasi-role";

function isAktif(pathname: string, href: string, berandaHref: string): boolean {
  if (href === berandaHref) return pathname === berandaHref;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function FooterAduhai() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 py-8 text-[13px] text-fg-muted sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="font-semibold text-fg">
            ADUHAI — Aduan &amp; Hasil Analisis Infrastruktur
          </p>
          <p className="mt-1">
            Pemerintah Kota Semarang · Layanan Darurat:{" "}
            <strong className="font-semibold text-fg">112</strong> · Senin–Jumat
            08.00–16.00 WIB
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/peta" className="hover:text-brand">
            Peta &amp; Aduan
          </Link>
          <Link href="/statistik" className="hover:text-brand">
            Statistik
          </Link>
          <Link href="/bantuan" className="hover:text-brand">
            Hubungi Kami
          </Link>
        </div>
      </div>
    </footer>
  );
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
  const pathname = usePathname();
  const [menuHpTerbuka, setMenuHpTerbuka] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href={berandaHref}
            className="flex items-center gap-2.5"
            aria-label="Beranda ADUHAI"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-control bg-brand text-fg-inverse">
              <ShieldCheck className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block text-[17px] font-bold tracking-tight text-brand">
                ADUHAI
              </span>
              <span className="hidden text-[11px] text-fg-muted sm:block">
                Aduan &amp; Hasil Analisis Infrastruktur
              </span>
            </div>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
            {items.map((item) => {
              const aktif = isAktif(pathname, item.href, berandaHref);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={aktif ? "page" : undefined}
                  className={cn(
                    "inline-flex h-10 items-center rounded-control px-3 text-[14px] font-medium transition-colors whitespace-nowrap",
                    aktif
                      ? "bg-brand-soft font-semibold text-brand"
                      : "text-fg hover:bg-subtle",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {kanan}
          <button
            type="button"
            onClick={() => setMenuHpTerbuka((v) => !v)}
            aria-label={menuHpTerbuka ? "Tutup menu" : "Buka menu"}
            aria-expanded={menuHpTerbuka}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-control text-fg hover:bg-subtle md:hidden"
          >
            {menuHpTerbuka ? (
              <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Menu responsif HP */}
      {menuHpTerbuka && (
        <nav
          aria-label="Navigasi mobile"
          className="border-t border-border bg-card px-4 py-3 md:hidden"
        >
          <ul className="space-y-1">
            {items.map((item) => {
              const aktif = isAktif(pathname, item.href, berandaHref);
              const Ikon = item.ikon;
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    onClick={() => setMenuHpTerbuka(false)}
                    aria-current={aktif ? "page" : undefined}
                    className={cn(
                      "flex h-10 items-center gap-2.5 rounded-control px-3 text-[14px] font-medium",
                      aktif
                        ? "bg-brand-soft font-semibold text-brand"
                        : "text-fg hover:bg-subtle",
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

/** Shell halaman Publik / Tamu (tanpa login). */
export function ShellPublik({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarPublikWarga
        items={MENU_PUBLIK}
        berandaHref="/"
        kanan={
          <Link
            href="/masuk"
            className="inline-flex h-10 items-center justify-center rounded-control bg-brand px-4 text-[14px] font-medium text-fg-inverse transition-colors hover:bg-brand-hover whitespace-nowrap"
          >
            Masuk / Daftar
          </Link>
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
