"use client";
import { TandaAduhai } from "@/components/layout/tanda-aduhai";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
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
import { BOTTOM_NAV_PETUGAS, type GrupNavigasi, type ItemNavigasi } from "./navigasi-role";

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
  /** Halaman Bantuan & Panduan; tanpa ini tombol menampilkan ringkasan singkat. */
  hrefBantuan?: string;
  singkatanOpd?: string | null;
  /** Pakai avatar inisial pribadi di MenuProfil topbar (mis. Petugas Lapangan), walau sidebar tetap memakai lencana OPD. */
  pakaiInisialProfil?: boolean;
  /** Sembunyikan topbar standar di bawah `lg` ketika layar HP punya header khusus sesuai Figma. */
  sembunyikanTopbarHp?: boolean;
  /** Sembunyikan bottom nav HP di layar alur penuh (mis. kamera bukti / bar aksi bawah menempel). */
  sembunyikanBottomNavHp?: boolean;
  /** Daftar item kustom untuk bottom nav HP (mis. dengan angka badge dinamis). */
  itemBottomNavHp?: ItemNavigasi[];
  /** Subjudul khusus di bawah logo sidebar (bawaan: `subjudulPengguna`). */
  subjudulSidebar?: string;
  tampilkanPapanPublik?: boolean;
  tampilkanBottomNavHp?: boolean;
  children: React.ReactNode;
}

/** Ukuran sesuai DESIGN.md §2.3: sidebar 248 / 72 px, topbar 64 px. */
const LEBAR_SIDEBAR = 248;
const LEBAR_RINGKAS = 72;
const GERAK = { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const };

function isItemAktif(
  pathname: string,
  item: ItemNavigasi,
  berandaHref: string,
  dariId?: string | null,
): boolean {
  // Bila halaman detail dibuka dari menu tertentu (`?dari=<id-menu>`), sorot menu asal tersebut.
  if (dariId) return item.id === dariId;
  if (item.href === berandaHref) return pathname === berandaHref;
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return true;
  return item.aktifAwalan?.some((awalan) => pathname.startsWith(awalan)) ?? false;
}

/** Baca query `?dari=` di dalam Suspense agar tidak memicu CSR bailout di layout Cache Components. */
function SinkronDari({
  grupMenu,
  itemTambahan,
  onDari,
}: {
  grupMenu: GrupNavigasi[];
  itemTambahan?: ItemNavigasi[];
  onDari: (id: string | null) => void;
}) {
  const sp = useSearchParams();
  const nilai = sp.get("dari");
  const valid = React.useMemo(
    () =>
      nilai &&
      (grupMenu.some((g) => g.items.some((i) => i.id === nilai)) ||
        (itemTambahan?.some((i) => i.id === nilai) ?? false))
        ? nilai
        : null,
    [nilai, grupMenu, itemTambahan],
  );
  React.useEffect(() => {
    onDari(valid);
  }, [valid, onDari]);
  return null;
}

/** Logo: lencana OPD (operator/petugas) atau perisai ADUHAI (admin). */
function Logo({ singkatanOpd, gelap }: { singkatanOpd?: string | null; gelap: boolean }) {
  if (singkatanOpd) return <LencanaOpd singkatan={singkatanOpd} ukuran="lg" onDark={gelap} />;
  return (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-control",
        gelap ? "text-white" : "text-brand",
      )}
    >
      <TandaAduhai className="h-[38px] w-[38px]" />
    </span>
  );
}

/** Tooltip nama menu di mode Ringkas (DESIGN.md §3). Tampil saat hover & fokus keyboard. */
function Tooltip({ teks }: { teks: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-control bg-fg px-2.5 py-1.5 text-[12.5px] font-medium text-fg-inverse opacity-0 shadow-card transition-[opacity,translate] duration-[var(--duration-cepat)] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
    >
      {teks}
    </span>
  );
}

function IsiSidebar({
  tema,
  grupMenu,
  berandaHref,
  pathname,
  dariId,
  hrefBantuan,
  ringkas,
  singkatanOpd,
  subjudulSidebar,
  onToggleRingkas,
  onPilihItem,
  onKlikBantuan,
}: {
  tema: TemaSidebar;
  grupMenu: GrupNavigasi[];
  berandaHref: string;
  pathname: string;
  dariId?: string | null;
  hrefBantuan?: string;
  ringkas: boolean;
  singkatanOpd?: string | null;
  subjudulSidebar?: string;
  onToggleRingkas?: () => void;
  onPilihItem?: () => void;
  onKlikBantuan?: () => void;
}) {
  const gelap = tema === "gelap";
  const bantuanAktif =
    !dariId && !!hrefBantuan && (pathname === hrefBantuan || pathname.startsWith(`${hrefBantuan}/`));
  const navRef = React.useRef<HTMLElement>(null);
  const [sorot, setSorot] = React.useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [animasiSorot, setAnimasiSorot] = React.useState(false);
  React.useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const ukur = () => {
      const el = nav.querySelector<HTMLElement>('a[aria-current="page"]');
      if (!el) return setSorot(null);
      const a = el.getBoundingClientRect();
      const b = nav.getBoundingClientRect();
      setSorot({ x: a.left - b.left + nav.scrollLeft, y: a.top - b.top + nav.scrollTop, w: a.width, h: a.height });
    };
    ukur();
    const ro = new ResizeObserver(ukur);
    ro.observe(nav);
    return () => ro.disconnect();
  }, [pathname, dariId, ringkas]);
  React.useEffect(() => {
    if (!sorot || animasiSorot) return;
    const id = requestAnimationFrame(() => setAnimasiSorot(true));
    return () => cancelAnimationFrame(id);
  }, [sorot, animasiSorot]);

  return (
    <div
      className={cn(
        "flex h-full flex-col",
        gelap
          ? "bg-gradient-to-b from-sidebar-dark-from to-sidebar-dark-to text-sidebar-dark-text"
          : "bg-card text-fg",
      )}
    >
      {/* Brand: setinggi topbar (64px) agar garis bawahnya segaris */}
      <div
        className={cn(
          "flex h-16 shrink-0 items-center gap-3",
          ringkas ? "justify-center px-3" : "px-4",
        )}
      >
        <Link
          href={berandaHref}
          onClick={onPilihItem}
          aria-label="Beranda ADUHAI"
          className="flex min-w-0 flex-1 items-center gap-3 rounded-control"
        >
          <Logo singkatanOpd={singkatanOpd} gelap={gelap} />
          <AnimatePresence initial={false}>
            {!ringkas && (
              <motion.span
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.18 }}
                className="min-w-0 leading-tight"
              >
                <span className={cn("block truncate text-[17px] font-bold tracking-tight", gelap ? "text-fg-inverse" : "text-brand")}>
                  ADUHAI
                </span>
                <span className={cn("block truncate text-[12px]", gelap ? "text-sidebar-dark-icon" : "text-fg-muted")}>
                  {subjudulSidebar ?? (singkatanOpd ? `Portal ${singkatanOpd}` : "Kota Semarang")}
                </span>
              </motion.span>
            )}
          </AnimatePresence>
        </Link>
        {onToggleRingkas && !ringkas && (
          <button
            type="button"
            onClick={onToggleRingkas}
            aria-label="Ciutkan sidebar"
            className={cn(
              "group relative hidden h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-control transition-colors lg:inline-flex",
              gelap ? "text-sidebar-dark-icon hover:bg-white/10 hover:text-fg-inverse" : "text-fg-muted hover:bg-subtle hover:text-fg",
            )}
          >
            <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
            <Tooltip teks="Ciutkan sidebar" />
          </button>
        )}
      </div>

      <nav
        ref={navRef}
        aria-label="Menu utama"
        className={cn("relative flex-1 px-3 pb-3 pt-4", ringkas ? "overflow-visible" : "overflow-y-auto overflow-x-hidden")}
      >
        {/* Penanda aktif: satu kotak yang meluncur di DALAM sidebar (diukur dari menu aktif). Sengaja tanpa
            layoutId, yang mengukur relatif halaman sehingga penanda "terbang" saat pindah dari posisi tergulir. */}
        {sorot && (
          <motion.span
            aria-hidden="true"
            className={cn("pointer-events-none absolute left-0 top-0 rounded-control", gelap ? "bg-card" : "bg-brand")}
            initial={false}
            animate={{ x: sorot.x, y: sorot.y, width: sorot.w, height: sorot.h }}
            transition={animasiSorot ? GERAK : { duration: 0 }}
          />
        )}
        {onToggleRingkas && ringkas && (
          <button
            type="button"
            onClick={onToggleRingkas}
            aria-label="Lebarkan sidebar"
            className={cn(
              "group relative mb-2 hidden h-10 w-full cursor-pointer items-center justify-center rounded-control transition-colors lg:flex",
              gelap ? "text-sidebar-dark-icon hover:bg-white/10 hover:text-fg-inverse" : "text-fg-muted hover:bg-subtle hover:text-fg",
            )}
          >
            <PanelLeftOpen className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            <Tooltip teks="Lebarkan sidebar" />
          </button>
        )}

        {grupMenu.map((grup, gi) => (
          <div key={grup.judul} className={cn(gi > 0 && "mt-6")}>
            {ringkas ? (
              gi > 0 && <span aria-hidden="true" className={cn("mx-auto mb-3 block h-px w-8", gelap ? "bg-white/15" : "bg-border")} />
            ) : (
              <p
                className={cn(
                  "px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.06em]",
                  gelap ? "text-sidebar-dark-icon" : "text-fg-muted",
                )}
              >
                {grup.judul}
              </p>
            )}
            <ul className="flex flex-col gap-1.5">
              {grup.items.map((item) => {
                const aktif = isItemAktif(pathname, item, berandaHref, dariId);
                const Ikon = item.ikon;
                const adaBadge = typeof item.badge === "number" && item.badge > 0;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onClick={onPilihItem}
                      aria-label={ringkas ? item.label : undefined}
                      aria-current={aktif ? "page" : undefined}
                      className={cn(
                        "group relative flex h-11 items-center gap-3 rounded-control text-[14px] transition-colors duration-[var(--duration-cepat)] lg:h-10",
                        ringkas ? "justify-center" : "px-3",
                        aktif
                          ? gelap
                            ? "font-semibold text-brand"
                            : "font-semibold text-fg-inverse"
                          : gelap
                            ? "font-medium text-sidebar-dark-text hover:bg-white/10 hover:text-fg-inverse"
                            : "font-medium text-fg-muted-strong hover:bg-subtle hover:text-fg",
                      )}
                    >
                      <Ikon
                        className={cn(
                          "relative h-5 w-5 shrink-0 transition-[color,transform] duration-[var(--duration-cepat)]",
                          !aktif && "group-hover:scale-110",
                          aktif
                            ? gelap
                              ? "text-brand"
                              : "text-fg-inverse"
                            : gelap
                              ? "text-sidebar-dark-icon group-hover:text-fg-inverse"
                              : "text-fg-muted group-hover:text-brand",
                        )}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      {!ringkas && <span className="relative flex-1 truncate">{item.label}</span>}
                      {adaBadge && (
                        <span
                          className={cn(
                            "inline-flex items-center justify-center rounded-full font-semibold tabular-nums",
                            ringkas
                              ? cn(
                                  // Menempel di pojok kanan-atas ikon, tetap di dalam pill menu.
                                  "absolute left-1/2 top-0.5 ml-1 h-4 min-w-4 px-1 text-[10px] leading-none ring-2",
                                  aktif && !gelap ? "ring-brand" : gelap ? "ring-transparent" : "ring-card",
                                )
                              : "relative h-[22px] min-w-[22px] px-1.5 text-[12px]",
                            aktif
                              ? gelap
                                ? "bg-brand text-fg-inverse"
                                : "bg-card text-brand"
                              : gelap
                                ? "bg-badge-champagne-bg text-badge-champagne-fg"
                                : "bg-attention-bg text-attention-fg ring-1 ring-inset ring-attention-border",
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                      {ringkas && <Tooltip teks={adaBadge ? `${item.label} (${item.badge})` : item.label} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cn("shrink-0 border-t p-3", gelap ? "border-white/10" : "border-border")}>
        <button
          type="button"
          onClick={onKlikBantuan}
          aria-label={ringkas ? "Bantuan & Panduan" : undefined}
          aria-current={bantuanAktif ? "page" : undefined}
          className={cn(
            "group relative flex h-11 w-full cursor-pointer items-center gap-3 rounded-control text-[14px] transition-colors lg:h-10",
            ringkas ? "justify-center" : "px-3",
            bantuanAktif
              ? gelap
                ? "font-semibold text-brand"
                : "font-semibold text-fg-inverse"
              : gelap
                ? "font-medium text-sidebar-dark-icon hover:bg-white/10 hover:text-fg-inverse"
                : "font-medium text-fg-muted-strong hover:bg-subtle hover:text-fg",
          )}
        >
          {bantuanAktif && (
            <span aria-hidden="true" className={cn("absolute inset-0 rounded-control", gelap ? "bg-card" : "bg-brand")} />
          )}
          <HelpCircle
            className={cn(
              "relative h-5 w-5 shrink-0 transition-transform duration-[var(--duration-cepat)]",
              !bantuanAktif && "group-hover:rotate-12",
              bantuanAktif && (gelap ? "text-brand" : "text-fg-inverse"),
            )}
            strokeWidth={2}
            aria-hidden="true"
          />
          {!ringkas && <span className="relative truncate">Bantuan &amp; Panduan</span>}
          {ringkas && <Tooltip teks="Bantuan & Panduan" />}
        </button>
      </div>
    </div>
  );
}

/**
 * Shell utama Admin Kota, Operator OPD, dan Petugas Lapangan (RESPONSIF.md):
 * - >= lg: sidebar Lebar 248px / Ringkas 72px (dianimasikan), topbar 64px sticky
 * - < lg: drawer dari kiri (Esc, latar, fokus)
 * - Petugas HP (< md): bottom nav fixed dengan safe-area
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
  hrefBantuan,
  singkatanOpd,
  pakaiInisialProfil = false,
  sembunyikanTopbarHp = false,
  sembunyikanBottomNavHp = false,
  itemBottomNavHp,
  subjudulSidebar,
  tampilkanPapanPublik = false,
  tampilkanBottomNavHp = false,
  children,
}: ShellPanelProps) {
  const pathname = usePathname();
  const { tampilkanToast } = useToast();
  const [ringkas, setRingkas] = React.useState(false);
  const [drawerTerbuka, setDrawerTerbuka] = React.useState(false);
  const [dariId, setDariId] = React.useState<string | null>(null);
  const drawerRef = React.useRef<HTMLDivElement>(null);
  const notifAktif = pathname === hrefNotifikasi || pathname.startsWith(`${hrefNotifikasi}/`);
  const profilAktif = pathname === hrefProfil || pathname.startsWith(`${hrefProfil}/`);

  const router = useRouter();
  function bukaPanduan() {
    setDrawerTerbuka(false);
    if (hrefBantuan) return router.push(hrefBantuan);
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
    const timer = window.setTimeout(() => drawerRef.current?.focus(), 10);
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

  const kontrolTopbar =
    "inline-flex h-10 cursor-pointer items-center justify-center rounded-control border border-border bg-card text-fg transition-[background-color,border-color,transform] duration-[var(--duration-cepat)] hover:border-border-control hover:bg-subtle active:scale-[0.96]";

  return (
    <div className="flex min-h-screen bg-page">
      <React.Suspense fallback={null}>
        <SinkronDari grupMenu={grupMenu} itemTambahan={itemBottomNavHp ?? BOTTOM_NAV_PETUGAS} onDari={setDariId} />
      </React.Suspense>

      {/* Sidebar desktop >= lg */}
      <motion.aside
        initial={false}
        animate={{ width: ringkas ? LEBAR_RINGKAS : LEBAR_SIDEBAR }}
        transition={GERAK}
        className={cn("relative z-40 hidden shrink-0 border-r lg:block", tema === "gelap" ? "border-transparent bg-sidebar-dark-to" : "border-border bg-card")}
      >
        <div className="sticky top-0 h-dvh">
          <IsiSidebar
            tema={tema}
            grupMenu={grupMenu}
            berandaHref={berandaHref}
            pathname={pathname}
            dariId={dariId}
            hrefBantuan={hrefBantuan}
            ringkas={ringkas}
            singkatanOpd={singkatanOpd}
            subjudulSidebar={subjudulSidebar}
            onToggleRingkas={() => setRingkas((v) => !v)}
            onKlikBantuan={bukaPanduan}
          />
        </div>
      </motion.aside>

      {/* Drawer HP & tablet (< lg) */}
      <AnimatePresence>
        {drawerTerbuka && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setDrawerTerbuka(false)}
              className="fixed inset-0 bg-fg/45 backdrop-blur-[2px]"
            />
            <motion.div
              ref={drawerRef}
              tabIndex={-1}
              initial={{ x: -LEBAR_SIDEBAR - 16 }}
              animate={{ x: 0 }}
              exit={{ x: -LEBAR_SIDEBAR - 16 }}
              transition={GERAK}
              style={{ width: LEBAR_SIDEBAR + 16 }}
              className="relative z-10 h-full shadow-[8px_0_32px_-12px_rgb(0_0_0/0.35)] outline-none"
            >
              <button
                type="button"
                onClick={() => setDrawerTerbuka(false)}
                aria-label="Tutup menu"
                className="absolute right-3 top-3 z-20 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-control text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
              >
                <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </button>
              <IsiSidebar
                tema={tema}
                grupMenu={grupMenu}
                berandaHref={berandaHref}
                pathname={pathname}
                dariId={dariId}
                hrefBantuan={hrefBantuan}
                ringkas={false}
                singkatanOpd={singkatanOpd}
                onPilihItem={() => setDrawerTerbuka(false)}
                onKlikBantuan={bukaPanduan}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Kolom utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={cn(
            "sticky top-0 z-30 h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-sm md:px-6 lg:px-8",
            sembunyikanTopbarHp ? "hidden lg:flex" : "flex",
          )}
        >
          <div className="flex items-center gap-2">
            {!tampilkanBottomNavHp && (
              <button
                type="button"
                onClick={() => setDrawerTerbuka(true)}
                aria-label="Buka menu navigasi"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-control text-fg transition-colors hover:bg-subtle lg:hidden"
              >
                <Menu className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            {tampilkanBottomNavHp && (
              <Link href={berandaHref} className="flex items-center gap-2.5 lg:hidden">
                <Logo singkatanOpd={singkatanOpd} gelap={false} />
                <span className="text-[16px] font-bold text-brand">ADUHAI</span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href={hrefNotifikasi}
              aria-current={notifAktif ? "page" : undefined}
              aria-label={jumlahNotifikasi > 0 ? `Notifikasi (${jumlahNotifikasi} belum dibaca)` : "Notifikasi"}
              className={cn(
                kontrolTopbar,
                "group relative w-11 sm:w-10",
                notifAktif && "border-brand bg-selection-bg text-brand",
              )}
            >
              <Bell className="h-5 w-5 origin-top group-hover:animate-[aduhai-lonceng_520ms_var(--ease-out)]" strokeWidth={2} aria-hidden="true" />
              {jumlahNotifikasi > 0 && (
                <span aria-hidden="true" className="absolute right-2 top-2 flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-accent-gold animate-denyut" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-gold ring-2 ring-card" />
                </span>
              )}
            </Link>

            {tampilkanPapanPublik && (
              <Link
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Lihat Papan Publik"
                className={cn(kontrolTopbar, "group w-11 gap-2 text-[13.5px] font-medium sm:w-auto sm:px-4")}
              >
                <ExternalLink
                  className="h-4 w-4 shrink-0 text-fg-muted transition-[color,transform] duration-[var(--duration-cepat)] group-hover:-translate-y-px group-hover:translate-x-px group-hover:text-brand"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span className="hidden whitespace-nowrap sm:inline">Lihat Papan Publik</span>
              </Link>
            )}

            <MenuProfil
              nama={namaPengguna}
              subjudul={subjudulPengguna}
              hrefProfil={hrefProfil}
              singkatanOpd={pakaiInisialProfil ? null : singkatanOpd}
              aktif={profilAktif}
            />
          </div>
        </header>

        {/* Area kerja: padding 32px (atas 24) sesuai DESIGN.md §2.3 */}
        <main
          className={cn(
            "min-w-0 flex-1",
            sembunyikanTopbarHp
              ? "px-0 py-0 lg:px-8 lg:pb-8 lg:pt-6"
              : "px-4 py-5 md:px-6 md:py-6 lg:px-8 lg:pb-8 lg:pt-6",
            tampilkanBottomNavHp && !sembunyikanBottomNavHp && "pb-24 lg:pb-8",
          )}
        >
          {children}
        </main>
      </div>

      {tampilkanBottomNavHp && !sembunyikanBottomNavHp && (
        <BottomNavPetugas pathname={pathname} items={itemBottomNavHp ?? BOTTOM_NAV_PETUGAS} dariId={dariId} />
      )}
    </div>
  );
}

function BottomNavPetugas({
  pathname,
  items,
  dariId,
}: {
  pathname: string;
  items: ItemNavigasi[];
  dariId?: string | null;
}) {
  return (
    <nav
      aria-label="Navigasi bawah petugas"
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl rounded-full bg-gradient-to-b from-[#173A73] to-[#0B1F3F] p-1.5 shadow-[0_12px_28px_-6px_rgb(11_31_63/0.48)] ring-1 ring-white/10 lg:hidden"
    >
      <ul className="flex items-center justify-between gap-1">
        {items.map((item) => {
          const aktif = isItemAktif(pathname, item, "/petugas", dariId);
          const Ikon = item.ikon;
          const adaBadge = typeof item.badge === "number" && item.badge > 0;
          return (
            <li key={item.id} className={cn(aktif ? "shrink-0" : "min-w-0 flex-1")}>
              <Link
                href={item.href}
                aria-current={aktif ? "page" : undefined}
                aria-label={aktif ? undefined : adaBadge ? `${item.label} (${item.badge})` : item.label}
                className={cn(
                  "relative flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full transition-colors",
                  aktif ? "px-3.5 text-[13px] font-semibold text-brand" : "min-w-11 text-sidebar-dark-icon hover:text-fg-inverse",
                )}
              >
                {aktif && (
                  <motion.span
                    layoutId="indikator-bottom-nav"
                    transition={GERAK}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-card shadow-xs"
                  />
                )}
                <span className="relative inline-flex items-center justify-center">
                  <Ikon className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  {adaBadge && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none tabular-nums",
                        aktif
                          ? "bg-badge-champagne-bg text-badge-champagne-fg ring-1 ring-card"
                          : "bg-badge-champagne-bg text-badge-champagne-fg ring-2 ring-[#112A56]",
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </span>
                {aktif && <span className="relative whitespace-nowrap">{item.label}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
