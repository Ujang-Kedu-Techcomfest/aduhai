"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * Bungkus konten agar muncul halus (fade + naik 16px) saat pertama terlihat di layar.
 * Mati otomatis bila pengguna memilih prefers-reduced-motion (MOTION.md).
 */
export function Muncul({
  children,
  tunda = 0,
  className,
  as = "div",
}: {
  children: React.ReactNode;
  /** Jeda dalam detik, untuk efek berurutan (stagger). */
  tunda?: number;
  className?: string;
  as?: "div" | "li" | "section";
}) {
  const kurangiGerak = useReducedMotion();
  const Komponen = motion[as];

  if (kurangiGerak) {
    const Polos = as;
    return <Polos className={className}>{children}</Polos>;
  }

  return (
    <Komponen
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -60px 0px" }}
      transition={{ duration: 0.5, delay: tunda, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Komponen>
  );
}
