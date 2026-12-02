"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { KELAS_TOMBOL_SEKUNDER, KELAS_TOMBOL_UTAMA } from "@/components/admin/halaman-admin";
import { StatusHalaman } from "@/components/admin/status-halaman";

/** Batas galat semua halaman admin: sidebar tetap tampil, admin bisa mencoba lagi tanpa memuat ulang aplikasi. */
export default function GalatAdmin({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  React.useEffect(() => {
    console.error("[admin] gagal memuat halaman", error);
  }, [error]);

  return (
    <StatusHalaman
      nada="bahaya"
      ikon={<AlertTriangle className="h-6 w-6" strokeWidth={2} />}
      judul="Halaman gagal dimuat"
      pesan={
        <>
          Koneksi ke server sedang lambat atau terputus. Data Anda aman; coba muat ulang sebentar lagi.
          {error.digest && <span className="mt-2 block text-[12px] text-fg-muted">Kode galat: {error.digest}</span>}
        </>
      }
    >
      <button type="button" onClick={() => retry()} className={KELAS_TOMBOL_UTAMA}>
        Coba lagi
      </button>
      <Link href="/admin" className={KELAS_TOMBOL_SEKUNDER}>
        Ke Dashboard
      </Link>
    </StatusHalaman>
  );
}
