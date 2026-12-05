"use client";

import { MENU_OPERATOR, ShellPanel, type GrupNavigasi } from "@/components/layout";

type BadgeOperator = { tugasMasuk?: number; tugasAktif?: number; tindakLanjut?: number };

const ID_BADGE: Record<string, keyof BadgeOperator> = {
  "tugas-masuk": "tugasMasuk",
  "tugas-aktif": "tugasAktif",
  "tindak-lanjut": "tindakLanjut",
};

export function buatMenuOperator(badge?: BadgeOperator): GrupNavigasi[] {
  return MENU_OPERATOR.map((grup) => ({
    ...grup,
    items: grup.items.map((item) => {
      const kunci = ID_BADGE[item.id];
      const n = kunci ? badge?.[kunci] : undefined;
      return typeof n === "number" && n > 0 ? { ...item, badge: n } : item;
    }),
  }));
}

/** Shell Operator OPD: sidebar navy gradasi (Figma `Hi-fi / Operator / Sidebar`), topbar = nama OPD + "Operator · DPU". */
export function OpdShell({
  opd,
  badge,
  jumlahNotifikasi = 0,
  children,
}: {
  opd: { nama: string; singkatan: string };
  badge?: BadgeOperator;
  jumlahNotifikasi?: number;
  children: React.ReactNode;
}) {
  return (
    <ShellPanel
      tema="gelap"
      grupMenu={buatMenuOperator(badge)}
      berandaHref="/opd"
      namaPengguna={opd.nama}
      subjudulPengguna={`Operator · ${opd.singkatan}`}
      hrefProfil="/opd/profil"
      hrefNotifikasi="/opd/notifikasi"
      hrefBantuan="/opd/bantuan"
      jumlahNotifikasi={jumlahNotifikasi}
      singkatanOpd={opd.singkatan}
    >
      {children}
    </ShellPanel>
  );
}
