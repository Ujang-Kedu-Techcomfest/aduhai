"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/cn";

/**
 * Lima ruas tahap aduan. Ruas yang sudah dilalui terisi dari kiri ke kanan saat kartu terlihat,
 * supaya kemajuan penanganan terbaca sekilas. Dihormati otomatis oleh MotionConfig reducedMotion="user".
 */
export function GarisTahap({ jumlah, terisi }: { jumlah: number; terisi: number }) {
  return (
    <div className="flex gap-1" aria-hidden="true">
      {Array.from({ length: jumlah }, (_, i) => (
        <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
          {i < terisi && (
            <motion.span
              data-muncul=""
              className={cn("block h-full origin-left rounded-full bg-brand")}
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 0.35, delay: 0.15 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </span>
      ))}
    </div>
  );
}
