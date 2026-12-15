"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

/**
 * Header lengket tamu & warga: putih solid (tetap terbaca di atas hero navy, foto, maupun peta).
 * Di puncak halaman tanpa garis; begitu digulir muncul garis bawah tipis + bayangan halus.
 */
export function HeaderLengket({ className, children }: { className?: string; children: React.ReactNode }) {
  const [tergulir, setTergulir] = React.useState(false);
  React.useEffect(() => {
    const cek = () => setTergulir(window.scrollY > 4);
    cek();
    window.addEventListener("scroll", cek, { passive: true });
    return () => window.removeEventListener("scroll", cek);
  }, []);
  return (
    <header
      data-tergulir={tergulir || undefined}
      className={cn(
        "sticky top-0 border-b border-transparent bg-white transition-[border-color,box-shadow] duration-200",
        "data-[tergulir]:border-border data-[tergulir]:shadow-[0_8px_24px_-16px_rgb(15_44_89/0.28)]",
        className,
      )}
    >
      {children}
    </header>
  );
}
