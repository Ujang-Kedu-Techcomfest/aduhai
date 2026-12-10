"use client";

import * as React from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

/**
 * Angka yang menghitung naik dari 0 saat pertama terlihat (format id-ID). Nilai akhir sudah ada di HTML
 * sejak awal (SSR & pembaca layar), animasi hanya mengganti teksnya. Langsung tampil bila kurangi gerak.
 */
export function AngkaNaik({
  nilai,
  desimal = 0,
  akhiran = "",
  className,
}: {
  nilai: number;
  desimal?: number;
  akhiran?: string;
  className?: string;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const terlihat = useInView(ref, { once: true, amount: 0.6 });
  const diam = useReducedMotion();
  const format = React.useCallback(
    (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: desimal, maximumFractionDigits: desimal }) + akhiran,
    [desimal, akhiran],
  );

  React.useEffect(() => {
    const el = ref.current;
    if (!el || !terlihat || diam) return;
    const kontrol = animate(0, nilai, {
      duration: 1.1,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        el.textContent = format(v);
      },
    });
    return () => kontrol.stop();
  }, [terlihat, diam, nilai, format]);

  return (
    <span ref={ref} className={className}>
      {format(nilai)}
    </span>
  );
}
