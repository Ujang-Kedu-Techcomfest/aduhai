import Link from "next/link";
import { SearchX } from "lucide-react";
import { KELAS_AKSI_SEKUNDER, KELAS_AKSI_UTAMA, StatusHalaman } from "@/components/status-halaman";

/** 404 di dalam panel Operator OPD: sidebar gelap tetap tampil. */
export default function TidakDitemukanOpd() {
  return (
    <StatusHalaman
      kode="404"
      nada="netral"
      ikon={<SearchX className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
      judul="Data tugas tidak ditemukan"
      pesan="Tugas atau petugas yang Anda cari tidak ditemukan, bukan wewenang OPD Anda, atau alamatnya salah ketik."
      aksi={
        <>
          <Link href="/opd/tugas-aktif" className={KELAS_AKSI_UTAMA}>
            Ke Tugas Aktif
          </Link>
          <Link href="/opd" className={KELAS_AKSI_SEKUNDER}>
            Ke Beranda
          </Link>
        </>
      }
      tautanCepat={[
        { href: "/opd/tugas-masuk", label: "Tugas Masuk" },
        { href: "/opd/tindak-lanjut", label: "Perlu Tindak Lanjut" },
        { href: "/opd/tim", label: "Tim Petugas" },
        { href: "/opd/kinerja", label: "Kinerja OPD" },
        { href: "/opd/bantuan", label: "Bantuan" },
      ]}
    />
  );
}
