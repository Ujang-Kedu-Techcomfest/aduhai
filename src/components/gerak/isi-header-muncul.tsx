"use client";

import * as React from "react";
import { motion } from "motion/react";

/** Tanda modul: animasi masuk header hanya sekali per pemuatan situs, tidak diulang saat pindah menu. */
let sudahMuncul = false;

/**
 * Isi navbar yang turun halus (fade + turun 6px, tanpa blur agar ringan) saat situs pertama dibuka. Latar kaca header
 * tidak ikut dianimasikan agar backdrop-blur tidak berkedip. Kurangi gerak dihormati MotionConfig.
 */
export function IsiHeaderMuncul({ className, children }: { className?: string; children: React.ReactNode }) {
  const [awal] = React.useState(() => !sudahMuncul);
  React.useEffect(() => {
    sudahMuncul = true;
  }, []);
  return (
    <motion.div
      className={className}
      initial={awal ? { opacity: 0, y: -6 } : false}
      animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
