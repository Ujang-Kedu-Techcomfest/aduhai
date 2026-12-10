"use client";

import { motion } from "motion/react";

/** Bar progres yang mengisi dari kiri saat pertama terlihat. */
export function BarIsi({ persen, tunda = 0, className = "bg-brand" }: { persen: number; tunda?: number; className?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle" aria-hidden="true">
      <motion.div
        className={`h-full origin-left rounded-full ${className}`}
        style={{ width: `${persen}%` }}
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, amount: 0.8 }}
        transition={{ duration: 0.8, delay: tunda, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}
