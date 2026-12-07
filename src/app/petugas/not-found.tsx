import Link from "next/link";
import { SearchX } from "lucide-react";
import { KELAS_AKSI_SEKUNDER, KELAS_AKSI_UTAMA, StatusHalaman } from "@/components/status-halaman";

export default function TidakDitemukanPetugas() {
  return (
    <div className="px-4 py-6 lg:px-0">
      <StatusHalaman
        kode="404"
        nada="netral"
        ikon={<SearchX className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
        judul="Tugas tidak ditemukan"
        pesan="Tugas yang Anda cari tidak ditemukan, bukan ditugaskan kepada Anda, atau alamatnya salah ketik."
        aksi={
          <>
            <Link href="/petugas/tugas" className={KELAS_AKSI_UTAMA}>
              Ke Tugas Saya
            </Link>
            <Link href="/petugas" className={KELAS_AKSI_SEKUNDER}>
              Ke Beranda
            </Link>
          </>
        }
        tautanCepat={[
          { href: "/petugas/tindak-lanjut", label: "Tindak Lanjut" },
          { href: "/petugas/peta", label: "Peta Tugas" },
          { href: "/petugas/riwayat", label: "Riwayat Pekerjaan" },
          { href: "/petugas/bantuan", label: "Bantuan" },
        ]}
      />
    </div>
  );
}
