"use client";
import { HeaderLengket } from "@/components/layout/header-lengket";
import { RekamRute } from "@/components/layout/rekam-rute";
import { BrandAduhai } from "@/components/layout/brand-aduhai";

import * as React from "react";

const abaikanLangganan = () => () => {};
import { IsiHeaderMuncul } from "@/components/gerak/isi-header-muncul";
import { IkonTukar } from "@/components/gerak/ikon-tukar";
import { BadgeNotif } from "@/components/gerak/badge-notif";
import Link from "next/link";
import { Bell, Menu, X } from "lucide-react";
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
  // Detail aduan yang dibuka dari beranda/daftar/peta membawa `?dari=semua`: langsung tahu milik umum,
  // tanpa menunggu halaman detail selesai dimuat (mencegah garis meluncur ke Laporanku lalu hilang).
  const dariSemua = React.useSyncExternalStore(
    abaikanLangganan,
    () => new URLSearchParams(window.location.search).get("dari") === "semua",
    () => false,
  );
  // Dibaca dari alamat (bukan usePathname) agar navbar tidak perlu Suspense saat prerender (cacheComponents).
  const diDetail = React.useSyncExternalStore(
    abaikanLangganan,
    () => window.location.pathname.startsWith("/warga/aduan/"),
    () => false,
  );
  const sorot = sorotDariHalaman ?? (diDetail ? !dariSemua : sorotLaporanku);
  const itemsNavigasi = React.useMemo(
    () =>
      sorot
        ? MENU_WARGA
        : MENU_WARGA.map((item) =>
            item.id === "laporanku"
              ? { ...item, aktifAwalan: undefined }
              : item.id === "peta"
                ? // Aduan warga lain: bagian dari "Peta & Aduan", bukan menu yang hilang sorotnya.
                  { ...item, aktifAwalan: [...(item.aktifAwalan ?? []), "/warga/aduan/"] }
                : item,
          ),
    [sorot],
  );

  return (
    <>
    <RekamRute />
    <HeaderLengket className="z-40">
      <IsiHeaderMuncul className="wadah flex h-16 items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <BrandAduhai href="/warga" />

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
    </HeaderLengket>
    </>
  );
}
