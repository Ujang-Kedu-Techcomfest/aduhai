"use client";

import { motion } from "motion/react";

/**
 * Transisi antar-halaman tamu: isi halaman memudar masuk (opacity saja, ringan) setiap pindah menu.
 * Header & footer ada di layout sehingga tetap diam; kurangi gerak dihormati MotionConfig.
 */
export default function TemplatePublik({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}>
      {children}
    </motion.div>
  );
}
