"use client";

import * as React from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";

/**
 * Transisi antar-langkah formulir (HP → OTP, Data diri → Verifikasi): geser + fade 220ms.
 * Tujuan: pengguna melihat bahwa ia maju/mundur satu langkah, bukan pindah halaman.
 * `reducedMotion="user"` mematikan geseran bila prefers-reduced-motion aktif.
 */
export function GantiLayar({ kunci, arah, children }: { kunci: string; arah: 1 | -1; children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false} custom={arah}>
        <motion.div
          key={kunci}
          custom={arah}
          variants={{
            masuk: (a: number) => ({ opacity: 0, x: 24 * a }),
            tampil: { opacity: 1, x: 0 },
            keluar: (a: number) => ({ opacity: 0, x: -24 * a }),
          }}
          initial="masuk"
          animate="tampil"
          exit="keluar"
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}
