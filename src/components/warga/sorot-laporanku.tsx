"use client";

import * as React from "react";

/**
 * Navbar warga ada di layout (tidak ikut dirender ulang tiap halaman), jadi halaman detail aduan memberi tahu
 * lewat penanda kecil ini apakah tab `Laporanku` perlu disorot (aduan milik sendiri) atau tidak (aduan warga lain).
 */
let nilaiSorot: boolean | null = null;
const pendengar = new Set<() => void>();
const kabari = () => pendengar.forEach((f) => f());
const langganan = (f: () => void) => {
  pendengar.add(f);
  return () => pendengar.delete(f);
};

export function useSorotLaporanku(): boolean | null {
  return React.useSyncExternalStore(langganan, () => nilaiSorot, () => null);
}

export function AturSorotLaporanku({ nilai }: { nilai: boolean }) {
  React.useEffect(() => {
    nilaiSorot = nilai;
    kabari();
    return () => {
      nilaiSorot = null;
      kabari();
    };
  }, [nilai]);
  return null;
}
