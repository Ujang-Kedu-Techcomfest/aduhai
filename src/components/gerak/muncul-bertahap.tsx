"use client";

import * as React from "react";

/**
 * Animasi masuk untuk halaman panjang yang dirender server: tiap anak langsung (atau kartu di dalam baris grid)
 * muncul halus saat digulir masuk layar, berurutan per baris. Elemen yang sudah terlihat saat dimuat tidak disembunyikan
 * (tanpa kedip); tanpa JS atau dengan "kurangi gerak" semuanya tampil biasa.
 */
export function MunculBertahap({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const akar = ref.current;
    if (!akar || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const target: HTMLElement[] = [];
    for (const anak of Array.from(akar.children) as HTMLElement[]) {
      const grid = getComputedStyle(anak).display === "grid" && anak.children.length > 1;
      (grid ? (Array.from(anak.children) as HTMLElement[]) : [anak]).forEach((el, i) => {
        if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
        el.style.opacity = "0";
        el.style.transform = "translateY(22px)";
        el.style.transition = `opacity 700ms cubic-bezier(0.16,1,0.3,1) ${i * 90}ms, transform 700ms cubic-bezier(0.16,1,0.3,1) ${i * 90}ms`;
        target.push(el);
      });
    }
    const io = new IntersectionObserver(
      (entri) => {
        for (const e of entri) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.style.opacity = "1";
          el.style.transform = "none";
          io.unobserve(el);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    target.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
