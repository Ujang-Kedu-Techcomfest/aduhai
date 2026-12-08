"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, FilePlus2, Menu, ShieldCheck, X, LogIn } from "lucide-react";
import { MenuProfil } from "./menu-profil";
import { MenuUtamaDesktop, MenuUtamaHp } from "./menu-utama";
import { MENU_PUBLIK, MENU_WARGA, type ItemNavigasi } from "./navigasi-role";

function FooterAduhai() {
  return (
    <footer className="bg-brand text-fg-inverse">
      <div className="wadah grid gap-8 py-12 text-[13px] sm:grid-cols-2 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-5">
          <p className="text-[18px] font-bold tracking-tight">ADUHAI</p>
          <p className="text-[12px] font-medium text-white/75">
            Aduan &amp; Hasil Analisis Infrastruktur
          </p>
          <p className="max-w-sm leading-relaxed text-white/80">
            ADUHAI membantu warga melaporkan kerusakan fasilitas umum, memantau
            proses perbaikan, dan memastikan setiap laporan mendapat tindak
            lanjut yang terbukti tuntas.
          </p>
          <p className="pt-2 text-[12px] text-white/75">
            Jl. Prof. H. Soedarto, S.H., Tembalang, Semarang, Jawa Tengah 50275
          </p>
        </div>

        <div className="space-y-2.5 lg:col-span-3">
          <p className="text-[14px] font-semibold">Menu</p>
          <ul className="space-y-2 text-white/80">
            {MENU_PUBLIK.map((item) =>
              item.segera ? (
                <li key={item.id} className="text-white/55">
                  {item.label} <span className="text-[11px]">(segera)</span>
                </li>
              ) : (
                <li key={item.id}>
                  <Link href={item.href} className="inline-flex min-h-11 items-center hover:text-white hover:underline md:min-h-0">
                    {item.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </div>

        <div className="space-y-2.5 lg:col-span-4">
          <p className="text-[14px] font-semibold">Hubungi Kami</p>
          <p className="leading-relaxed text-white/80">
            Aduan darurat (pohon tumbang, banjir): hubungi{" "}
            <strong className="font-semibold text-white">112</strong>.
          </p>
          <p className="text-white/75">
            Jam layanan admin: Senin–Jumat, 08.00–16.00 WIB.
          </p>
          <p className="pt-1 text-[12px] text-white/80">
            Telp: +62-8809-2232-2321
          </p>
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
  const [menuHpTerbuka, setMenuHpTerbuka] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card">
      <div className="wadah flex h-[72px] items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <Link href={berandaHref} className="flex min-h-11 items-center gap-2.5 justify-self-start" aria-label="Beranda ADUHAI">
          <span className="flex h-10 w-10 items-center justify-center rounded-control bg-brand text-fg-inverse">
            <ShieldCheck className="h-[22px] w-[22px]" strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block text-[19px] font-bold tracking-tight text-brand">ADUHAI</span>
            <span className="hidden text-[12px] text-fg-muted lg:block">Aduan &amp; Hasil Analisis Infrastruktur</span>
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
            {menuHpTerbuka ? (
              <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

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
          <div className="flex items-center gap-3">
            <span className="hidden text-[13px] font-medium text-oranye-strong sm:inline">
              Tamu
            </span>
            <Link
              href="/masuk"
              className="group inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control bg-brand px-4 text-[15px] font-semibold text-fg-inverse transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-brand-hover active:scale-[0.97] sm:px-5"
            >
              <LogIn
                className="h-[18px] w-[18px] transition-transform duration-[var(--duration-sedang)] group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span className="sm:hidden">Masuk</span>
              <span className="hidden sm:inline">Masuk / Daftar</span>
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
