"use client";

import * as React from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

const FORMAT = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/**
 * Angka yang menghitung naik sekali saat pertama terlihat (± 0,9 detik).
 * Teks akhir selalu ada di DOM sejak awal (aman untuk SEO & screen reader).
 */
export function HitungNaik({
  nilai,
  akhiran = "",
  className,
}: {
  nilai: number;
  akhiran?: string;
  className?: string;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const terlihat = useInView(ref, { once: true });
  const kurangiGerak = useReducedMotion();
  const teksAkhir = `${FORMAT.format(nilai)}${akhiran}`;

  React.useEffect(() => {
    const el = ref.current;
    if (!el || !terlihat || kurangiGerak) return;
    const kontrol = animate(0, nilai, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        el.textContent = `${FORMAT.format(Number.isInteger(nilai) ? Math.round(v) : v)}${akhiran}`;
      },
    });
    return () => kontrol.stop();
  }, [terlihat, kurangiGerak, nilai, akhiran]);

  return (
    <span ref={ref} className={className}>
      {teksAkhir}
    </span>
  );
}
