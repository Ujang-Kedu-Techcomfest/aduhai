"use client";

import * as React from "react";
import { motion } from "motion/react";

/**
 * Muncul halus (fade + naik 20px + blur memudar) satu kali saat pertama terlihat di layar.
 * `segera` = animasi langsung saat dimuat (untuk hero), bukan menunggu di-scroll.
 * Dihormati otomatis oleh <MotionConfig reducedMotion="user"> di RootLayout.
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
  const Komponen = motion[as];
  const tampil = { opacity: 1, y: 0, filter: "blur(0px)" };

  return (
    <Komponen
      data-muncul=""
      className={className}
      initial={{ opacity: 0, y: 20, filter: "blur(6px)" }}
      {...(segera
        ? { animate: tampil }
        : {
            whileInView: tampil,
            viewport: { once: true, amount: 0.15, margin: "0px 0px -8% 0px" },
          })}
      transition={{ duration: 0.75, delay: tunda, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </Komponen>
  );
}
