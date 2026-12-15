"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

const KUNCI_KINI = "aduhai-rute-kini";
const KUNCI_SEBELUM = "aduhai-rute-sebelum";

/**
 * Mencatat rute sebelumnya (per tab) agar tombol "Kembali" bisa kembali ke halaman asal yang sebenarnya.
 * Dibungkus Suspense: dengan cacheComponents, usePathname() di luar Suspense menggagalkan prerender build.
 */
export function RekamRute() {
  return (
    <React.Suspense fallback={null}>
      <IsiRekamRute />
    </React.Suspense>
  );
}

function IsiRekamRute() {
  const pathname = usePathname();
  React.useEffect(() => {
    try {
      const kini = sessionStorage.getItem(KUNCI_KINI);
      if (kini && kini !== pathname) sessionStorage.setItem(KUNCI_SEBELUM, kini);
      sessionStorage.setItem(KUNCI_KINI, pathname);
    } catch {
      /* penyimpanan sesi tidak tersedia: tombol kembali memakai tujuan bawaan */
    }
  }, [pathname]);
  return null;
}

/** Rute sebelumnya di tab ini (null bila tidak ada / halaman dibuka langsung). */
export function bacaRuteSebelum(): string | null {
  try {
    return sessionStorage.getItem(KUNCI_SEBELUM);
  } catch {
    return null;
  }
}
