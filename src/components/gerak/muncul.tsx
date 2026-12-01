"use client";

import * as React from "react";
import { motion } from "motion/react";

/**
 * Muncul halus (fade + naik 16px) satu kali saat pertama terlihat di layar.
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
  const tampil = { opacity: 1, y: 0 };

  return (
    <Komponen
      data-muncul=""
      className={className}
      initial={{ opacity: 0, y: 16 }}
      {...(segera
        ? { animate: tampil }
        : {
            whileInView: tampil,
            viewport: { once: true, amount: "some" },
          })}
      transition={{ duration: 0.4, delay: tunda, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Komponen>
  );
}
