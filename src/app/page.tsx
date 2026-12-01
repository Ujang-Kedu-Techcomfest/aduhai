import { Suspense } from "react";
import { listAduanPublik } from "@/server/dal/publik";
import { ShellPublik } from "@/components/layout";
import { Skeleton } from "@/components/ui";
import {
  CaraKerjaAduhai,
  DaftarAduanTerbaru,
  HeroBeranda,
  TransparansiWilayah,
  type KartuAduanProps,
} from "@/components/warga";

function formatTanggalIndonesia(d: Date | string | number): string {
  const objDate =
    typeof d === "string" || typeof d === "number" ? new Date(d) : d;
  if (Number.isNaN(objDate.getTime())) return "-";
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
}

async function BagianAduanTerbaru() {
  const dataDb = await listAduanPublik(5);
  const aduanTerbaru: KartuAduanProps[] = dataDb.map((item, idx) => ({
    id: String(idx + 1),
    kode: item.kode,
    kategori: item.kategoriNama,
    status: item.status,
    tanggal: formatTanggalIndonesia(item.dibuatPada),
    deskripsi: item.alamat
      ? `Laporan kerusakan di ${item.alamat}. Perlu penanganan segera oleh dinas terkait.`
      : `Laporan penanganan fasilitas ${item.kategoriNama.toLowerCase()} di Kota Semarang.`,
    lokasi: item.alamat ?? "Kota Semarang",
  }));

  return <DaftarAduanTerbaru daftarAduan={aduanTerbaru} mode="publik" />;
}

export default function BerandaTamu() {
  return (
    <ShellPublik>
      <HeroBeranda mode="publik" />
      <Suspense
        fallback={
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <Skeleton className="h-72 w-full rounded-[15px]" />
          </div>
        }
      >
        <BagianAduanTerbaru />
      </Suspense>
      <CaraKerjaAduhai />
      <TransparansiWilayah />
    </ShellPublik>
  );
}
