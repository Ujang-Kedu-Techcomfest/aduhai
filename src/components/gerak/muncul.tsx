"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * Muncul halus (fade + naik 16px) satu kali saat pertama terlihat di layar.
 * `segera` = animasi langsung saat dimuat (untuk hero), bukan menunggu di-scroll.
 * Mati otomatis bila prefers-reduced-motion aktif (MOTION.md).
 */
export function Muncul({
  children,
  tunda = 0,
  segera = false,
  className,
  as = "div",
}: {
  children: React.ReactNode;
  tunda?: number;
  segera?: boolean;
  className?: string;
  as?: "div" | "li";
}) {
  const kurangiGerak = useReducedMotion();
  if (kurangiGerak) {
    const Polos = as;
    return <Polos className={className}>{children}</Polos>;
  }
  const Komponen = motion[as];
  const tampil = { opacity: 1, y: 0 };
  return (
    <Komponen
      className={className}
      initial={{ opacity: 0, y: 16 }}
      {...(segera ? { animate: tampil } : { whileInView: tampil, viewport: { once: true, margin: "0px 0px -60px 0px" } })}
      transition={{ duration: 0.5, delay: tunda, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Komponen>
  );
}
