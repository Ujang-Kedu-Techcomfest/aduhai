"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { KELAS_AKSI_SEKUNDER, KELAS_AKSI_UTAMA, StatusHalaman } from "@/components/status-halaman";

export default function GalatPetugas({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="px-4 py-6 lg:px-0">
      <StatusHalaman
        kode="500"
        nada="bahaya"
        ikon={<AlertTriangle className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
        judul="Halaman gagal dimuat"
        pesan="Terjadi kendala saat mengambil data tugas lapangan. Silakan muat ulang atau kembali ke Beranda."
        aksi={
          <>
            <button type="button" onClick={reset} className={KELAS_AKSI_UTAMA}>
              Coba Lagi
            </button>
            <Link href="/petugas" className={KELAS_AKSI_SEKUNDER}>
              Ke Beranda
            </Link>
          </>
        }
      />
    </div>
  );
}
