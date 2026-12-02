import type { Metadata } from "next";
import Link from "next/link";
import { MapPinOff } from "lucide-react";
import { KELAS_AKSI_SEKUNDER, KELAS_AKSI_UTAMA, StatusHalaman } from "@/components/status-halaman";

export const metadata: Metadata = { title: "Halaman tidak ditemukan | ADUHAI" };

/** 404 umum (publik, warga, OPD, petugas). */
export default function TidakDitemukan() {
  return (
    <StatusHalaman
      layarPenuh
      kode="404"
      nada="netral"
      ikon={<MapPinOff className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
      judul="Halaman tidak ditemukan"
      pesan="Alamat yang Anda buka tidak ada atau sudah dipindahkan. Periksa lagi tautannya, atau kembali ke beranda."
      aksi={
        <>
          <Link href="/" className={KELAS_AKSI_UTAMA}>
            Ke Beranda
          </Link>
          <Link href="/masuk" className={KELAS_AKSI_SEKUNDER}>
            Masuk
          </Link>
        </>
      }
      tautanCepat={[
        { href: "/warga/lapor", label: "Buat laporan" },
        { href: "/warga/laporanku", label: "Laporanku" },
        { href: "/daftar", label: "Daftar akun" },
      ]}
    />
  );
}
