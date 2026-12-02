"use client";

import * as React from "react";
import Link from "next/link";
import { RotateCw, WifiOff } from "lucide-react";
import { KELAS_AKSI_SEKUNDER, KELAS_AKSI_UTAMA, StatusHalaman } from "@/components/status-halaman";

/** Galat umum (publik, warga, OPD, petugas). Admin punya `app/admin/error.tsx` sendiri. */
export default function Galat({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  React.useEffect(() => {
    console.error("[aduhai] gagal memuat halaman", error);
  }, [error]);

  return (
    <StatusHalaman
      layarPenuh
      kode="500"
      nada="bahaya"
      ikon={<WifiOff className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
      judul="Ada gangguan sebentar"
      pesan={
        <>
          Halaman ini gagal dimuat. Biasanya karena koneksi sedang lambat. Laporan Anda tetap aman.
          {error.digest && <span className="mt-2 block font-mono text-[12px] text-fg-muted">Kode galat: {error.digest}</span>}
        </>
      }
      aksi={
        <>
          <button type="button" onClick={() => retry()} className={KELAS_AKSI_UTAMA}>
            <RotateCw className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            Coba lagi
          </button>
          <Link href="/" className={KELAS_AKSI_SEKUNDER}>
            Ke Beranda
          </Link>
        </>
      }
    />
  );
}
