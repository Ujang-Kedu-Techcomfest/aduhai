"use client";

import { MENU_ADMIN, ShellPanel, type GrupNavigasi } from "@/components/layout";

export function buatMenuAdmin(badge?: {
  laporanMasuk?: number;
  verifikasiBukti?: number;
}): GrupNavigasi[] {
  return MENU_ADMIN.map((grup) => ({
    ...grup,
    items: grup.items.map((item) => {
      if (item.id === "laporan-masuk" && typeof badge?.laporanMasuk === "number") {
        return { ...item, badge: badge.laporanMasuk };
      }
      if (
        item.id === "verifikasi-bukti" &&
        typeof badge?.verifikasiBukti === "number"
      ) {
        return { ...item, badge: badge.verifikasiBukti };
      }
      return item;
    }),
  }));
}

export function AdminShell({
  nama,
  badge,
  jumlahNotifikasi = 0,
  children,
}: {
  nama: string;
  badge?: { laporanMasuk?: number; verifikasiBukti?: number };
  jumlahNotifikasi?: number;
  children: React.ReactNode;
}) {
  return (
    <ShellPanel
      tema="terang"
      grupMenu={buatMenuAdmin(badge)}
      berandaHref="/admin"
      namaPengguna={nama}
      subjudulPengguna="Admin · Diskominfo"
      hrefProfil="/admin/profil"
      hrefNotifikasi="/admin/notifikasi"
      hrefBantuan="/admin/bantuan"
      jumlahNotifikasi={jumlahNotifikasi}
      tampilkanPapanPublik
    >
      {children}
    </ShellPanel>
  );
}
