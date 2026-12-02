"use client";

import * as React from "react";
import Link from "next/link";
import { RotateCw, WifiOff } from "lucide-react";
import { KELAS_AKSI_SEKUNDER, KELAS_AKSI_UTAMA, StatusHalaman } from "@/components/status-halaman";

/** Batas galat semua halaman admin: sidebar tetap tampil, admin bisa mencoba lagi tanpa memuat ulang aplikasi. */
export default function GalatAdmin({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  React.useEffect(() => {
    console.error("[admin] gagal memuat halaman", error);
  }, [error]);

  return (
    <StatusHalaman
      kode="500"
      nada="bahaya"
      ikon={<WifiOff className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
      judul="Halaman gagal dimuat"
      pesan={
        <>
          Koneksi ke server sedang lambat atau terputus. Data Anda aman, tidak ada yang berubah.
          {error.digest && <span className="mt-2 block font-mono text-[12px] text-fg-muted">Kode galat: {error.digest}</span>}
        </>
      }
      aksi={
        <>
          <button type="button" onClick={() => retry()} className={KELAS_AKSI_UTAMA}>
            <RotateCw className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            Coba lagi
          </button>
          <Link href="/admin" className={KELAS_AKSI_SEKUNDER}>
            Ke Dashboard
          </Link>
        </>
      }
    />
  );
}
