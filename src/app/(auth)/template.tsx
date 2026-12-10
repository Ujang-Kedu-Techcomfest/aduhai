"use client";

import { motion, useReducedMotion } from "motion/react";

/** Dipasang ulang tiap pindah halaman auth: hanya isi kanan yang beranimasi masuk. */
export default function TemplateAuth({ children }: { children: React.ReactNode }) {
  const diam = useReducedMotion();
  return (
    <motion.div
      className="flex flex-1 flex-col"
      initial={diam ? false : { opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
