import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listAduanPublikTanpaCache } from "@/server/dal/publik";
import { Skeleton } from "@/components/ui";
import {
  NavbarWarga,
  HeroBeranda,
  DaftarAduanTerbaru,
  CaraKerjaAduhai,
  TransparansiWilayah,
  FooterWarga,
  type KartuAduanProps,
} from "@/components/warga";

/**
 * Format tanggal ramah pengguna: "17 Okt 2026, 12.55"
 */
function formatTanggalIndonesia(d: Date | string | number): string {
  try {
    const objDate = typeof d === "string" || typeof d === "number" ? new Date(d) : d;
    if (isNaN(objDate.getTime())) return "17 Okt 2026, 12.55";
    const tgl = objDate.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const jam = objDate
      .toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
      .replace(":", ".");
    return `${tgl}, ${jam}`;
  } catch {
    return "17 Okt 2026, 12.55";
  }
}

async function IsiBerandaWarga() {
  // Sinyal bahwa komponen ini membaca data request-bound dinamis (sesi pengguna & waktu laporan)
  await connection();

  // 1. Guard role: pastikan sesi login sebagai role warga
  const sesi = await requireRole("warga");

  // 2. Ambil data aduan publik terbaru (dengan fallback aman jika database belum terisi)
  let aduanTerbaru: KartuAduanProps[] = [];
  try {
    const dataDb = await listAduanPublikTanpaCache(5);
    if (dataDb && dataDb.length > 0) {
      aduanTerbaru = dataDb.map((item, idx) => ({
        id: String(idx + 1),
        kode: item.kode,
        kategori: item.kategoriNama,
        status: item.status,
        tanggal: formatTanggalIndonesia(new Date(item.dibuatPada)),
        deskripsi: item.alamat
          ? `Laporan kerusakan di ${item.alamat}. Perlu penanganan segera oleh dinas terkait.`
          : `Laporan penanganan fasilitas ${item.kategoriNama.toLowerCase()} di Kota Semarang.`,
        lokasi: item.alamat ?? "Kota Semarang",
      }));
    }
  } catch {
    // Gunakan fallback default yang sudah terpasang di komponen jika DB belum terkoneksi
    aduanTerbaru = [];
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      {/* 1. Navigasi Bar Khusus Warga */}
      <NavbarWarga namaWarga={sesi.nama} />

      {/* 2. Konten Utama Beranda Warga — tiap seksi punya background berbeda & tegas */}
      <main className="flex-1">
        {/* Hero: Navy #0F2C59 + ombak lengkung */}
        <HeroBeranda />

        {/* Pengaduan Terbaru: Warm cream #F0E4D7 */}
        <DaftarAduanTerbaru daftarAduan={aduanTerbaru} />

        {/* Cara Kerja ADUHAI: Putih bersih #FFFFFF */}
        <CaraKerjaAduhai />

        {/* Transparansi Wilayah: Abu muda #F1F5F9 + siluet kota Semarang */}
        <TransparansiWilayah />
      </main>

      {/* 3. Footer: Navy #0F2C59 */}
      <FooterWarga />
    </div>
  );
}

export default function BerandaWarga() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC]">
          <div className="h-20 border-b border-border bg-white" />
          <div className="mx-auto w-full max-w-[1182px] px-4 py-12 space-y-8">
            <Skeleton className="h-16 w-full rounded-2xl" />
            <Skeleton className="h-[420px] w-full rounded-[20px]" />
            <Skeleton className="h-72 w-full rounded-[15px]" />
          </div>
        </div>
      }
    >
      <IsiBerandaWarga />
    </Suspense>
  );
}
