"use client";

import { motion } from "motion/react";

/** Transisi antar-halaman warga, sama dengan tamu: isi memudar masuk; navbar & footer di layout tetap diam. */
export default function TemplateWarga({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      className="flex flex-1 flex-col"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
