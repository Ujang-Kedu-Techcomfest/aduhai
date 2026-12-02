import Link from "next/link";
import { SearchX } from "lucide-react";
import { KELAS_TOMBOL_SEKUNDER, KELAS_TOMBOL_UTAMA } from "@/components/admin/halaman-admin";
import { StatusHalaman } from "@/components/admin/status-halaman";

/** 404 di dalam admin: id aduan/OPD/warga tidak ada atau alamat salah ketik. Sidebar tetap tampil. */
export default function TidakDitemukanAdmin() {
  return (
    <StatusHalaman
      nada="netral"
      ikon={<SearchX className="h-6 w-6" strokeWidth={2} />}
      judul="Data tidak ditemukan"
      pesan="Aduan, OPD, atau warga yang Anda cari tidak ada, sudah dihapus, atau alamatnya salah."
    >
      <Link href="/admin/aduan" className={KELAS_TOMBOL_UTAMA}>
        Ke Daftar Aduan
      </Link>
      <Link href="/admin" className={KELAS_TOMBOL_SEKUNDER}>
        Ke Dashboard
      </Link>
    </StatusHalaman>
  );
}
