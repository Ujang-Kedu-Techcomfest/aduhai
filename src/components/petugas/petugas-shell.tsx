"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { bacaRingkasShellPetugasAksi } from "@/app/petugas/actions";
import {
  BOTTOM_NAV_PETUGAS,
  MENU_PETUGAS_DESKTOP,
  ShellPanel,
  type GrupNavigasi,
  type ItemNavigasi,
} from "@/components/layout";
import { useNotifikasiRealtime } from "@/lib/notifikasi-realtime";
import type { ShellPetugasData } from "@/server/dal/petugas-tampilan";

const KonteksShellPetugas = React.createContext<ShellPetugasData | null>(null);

export function useShellPetugas(): ShellPetugasData {
  const ctx = React.useContext(KonteksShellPetugas);
  if (!ctx) {
    return {
      userId: "",
      nama: "Petugas Lapangan",
      opd: { nama: "Dinas Terkait", singkatan: "OPD" },
      wilayahNama: null,
      badge: { tugasAktif: 0, tindakLanjut: 0 },
      jumlahNotifikasi: 0,
    };
  }
  return ctx;
}

const ID_BADGE_MENU: Record<string, keyof ShellPetugasData["badge"]> = {
  tugas: "tugasAktif",
  "tindak-lanjut": "tindakLanjut",
};

function buatMenuDesktop(badge: ShellPetugasData["badge"]): GrupNavigasi[] {
  return MENU_PETUGAS_DESKTOP.map((grup) => ({
    ...grup,
    items: grup.items.map((item) => {
      const k = ID_BADGE_MENU[item.id];
      const n = k ? badge[k] : undefined;
      return typeof n === "number" && n > 0 ? { ...item, badge: n } : item;
    }),
  }));
}

function buatBottomNav(badge: ShellPetugasData["badge"]): ItemNavigasi[] {
  return BOTTOM_NAV_PETUGAS.map((item) => {
    const k = ID_BADGE_MENU[item.id];
    const n = k ? badge[k] : undefined;
    return typeof n === "number" && n > 0 ? { ...item, badge: n } : item;
  });
}

/** Layar HP yang memakai bar aksi bawah menempel / kamera penuh tanpa bottom nav pil. */
function layarPenuhHp(pathname: string): boolean {
  return (
    pathname.startsWith("/petugas/aduan/") ||
    pathname.startsWith("/petugas/bukti/") ||
    pathname.startsWith("/petugas/notifikasi")
  );
}

/**
 * Shell Petugas Lapangan:
 * - >= lg: sidebar navy gradasi + topbar putih (avatar inisial pribadi `BS`, lonceng, `Petugas Lapangan · DPU`).
 * - < lg: header khusus tiap layar HP + bottom nav pil navy mengambang (disembunyikan pada layar detail/kamera/notifikasi).
 * - Berlangganan Realtime `notifikasi` untuk menyegarkan angka lonceng & antrean tanpa reload.
 */
export function PetugasShell({
  awal,
  children,
}: {
  awal: ShellPetugasData;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [pembaruan, setPembaruan] = React.useState<{
    basis: ShellPetugasData;
    nilai: ShellPetugasData;
  } | null>(null);

  const data = pembaruan && pembaruan.basis === awal ? pembaruan.nilai : awal;

  const segarkan = React.useCallback(() => {
    void bacaRingkasShellPetugasAksi().then((h) => {
      if (h.ok) setPembaruan({ basis: awal, nilai: h.data });
    });
  }, [awal]);

  useNotifikasiRealtime({
    userId: data.userId,
    onBaru: segarkan,
    onBerubah: segarkan,
    onTersambung: segarkan,
  });

  const grupMenu = React.useMemo(() => buatMenuDesktop(data.badge), [data.badge]);
  const itemBottom = React.useMemo(() => buatBottomNav(data.badge), [data.badge]);

  return (
    <KonteksShellPetugas.Provider value={data}>
      {/* Penanda tema: globals.css memetakan semua warna status ke keluarga navy selama penanda ini ada. */}
      <span data-tema-petugas hidden />
      <ShellPanel
        tema="gelap"
        grupMenu={grupMenu}
        berandaHref="/petugas"
        namaPengguna={data.nama}
        subjudulPengguna={`Petugas Lapangan · ${data.opd.singkatan}`}
        subjudulSidebar={`Petugas · ${data.opd.singkatan}`}
        hrefProfil="/petugas/profil"
        hrefNotifikasi="/petugas/notifikasi"
        hrefBantuan="/petugas/bantuan"
        jumlahNotifikasi={data.jumlahNotifikasi}
        singkatanOpd={data.opd.singkatan}
        pakaiInisialProfil
        tampilkanBottomNavHp
        sembunyikanTopbarHp
        sembunyikanBottomNavHp={layarPenuhHp(pathname)}
        itemBottomNavHp={itemBottom}
      >
        {children}
      </ShellPanel>
    </KonteksShellPetugas.Provider>
  );
}
