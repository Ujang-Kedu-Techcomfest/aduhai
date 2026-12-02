"use client";

import * as React from "react";
import { motion, useInView } from "motion/react";
import { cn } from "@/lib/cn";

/**
 * Lima ruas tahap aduan. Ruas yang sudah dilalui terisi dari kiri ke kanan saat baris terlihat,
 * supaya kemajuan penanganan terbaca sekilas. Dihormati otomatis oleh MotionConfig reducedMotion="user".
 */
export function GarisTahap({ jumlah, terisi }: { jumlah: number; terisi: number }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const terlihat = useInView(ref, { once: true, amount: "some" });

  return (
    <div ref={ref} className="flex gap-1" aria-hidden="true">
      {Array.from({ length: jumlah }, (_, i) => (
        <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
          {i < terisi && (
            <motion.span
              data-muncul=""
              className={cn("block h-full origin-left rounded-full bg-brand")}
              initial={{ scaleX: 0 }}
              animate={terlihat ? { scaleX: 1 } : { scaleX: 0 }}
              transition={{ duration: 0.3, delay: 0.08 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </span>
      ))}
    </div>
  );
}
