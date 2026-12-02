import Link from "next/link";
import { SearchX } from "lucide-react";
import { KELAS_AKSI_SEKUNDER, KELAS_AKSI_UTAMA, StatusHalaman } from "@/components/status-halaman";

/** 404 di dalam admin: id aduan/OPD/warga tidak ada atau alamat salah ketik. Sidebar tetap tampil. */
export default function TidakDitemukanAdmin() {
  return (
    <StatusHalaman
      kode="404"
      nada="netral"
      ikon={<SearchX className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
      judul="Data tidak ditemukan"
      pesan="Aduan, OPD, atau warga yang Anda cari tidak ada, sudah dihapus, atau alamatnya salah ketik."
      aksi={
        <>
          <Link href="/admin/aduan" className={KELAS_AKSI_UTAMA}>
            Ke Daftar Aduan
          </Link>
          <Link href="/admin" className={KELAS_AKSI_SEKUNDER}>
            Ke Dashboard
          </Link>
        </>
      }
      tautanCepat={[
        { href: "/admin/laporan-masuk", label: "Laporan Masuk" },
        { href: "/admin/verifikasi-bukti", label: "Verifikasi Bukti" },
        { href: "/admin/opd", label: "OPD & Petugas" },
        { href: "/admin/warga", label: "Warga" },
        { href: "/admin/bantuan", label: "Bantuan" },
      ]}
    />
  );
}
