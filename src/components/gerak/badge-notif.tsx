"use client";

import * as React from "react";
import { motion } from "motion/react";

/** Jumlah terakhir yang pernah ditampilkan (navbar warga dipasang ulang tiap halaman). */
let jumlahTerakhir: number | null = null;

/**
 * Badge angka notifikasi: memantul kecil (pegas) hanya saat jumlahnya bertambah, bukan setiap pindah
 * halaman. Kurangi gerak dihormati MotionConfig.
 */
export function BadgeNotif({ jumlah, className }: { jumlah: number; className: string }) {
  const [pantul] = React.useState(() => jumlahTerakhir !== null && jumlah > jumlahTerakhir);
  React.useEffect(() => {
    jumlahTerakhir = jumlah;
  }, [jumlah]);
  return (
    <motion.span
      key={jumlah}
      className={className}
      initial={pantul ? { scale: 0.4 } : false}
      animate={{ scale: [null, 1.25, 1] }}
      transition={{ duration: 0.45, times: [0, 0.55, 1], ease: [0.34, 1.56, 0.64, 1] }}
    >
      {jumlah > 99 ? "99+" : jumlah}
    </motion.span>
  );
}
