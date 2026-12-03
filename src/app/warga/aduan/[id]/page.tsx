import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { getAduan } from "@/server/dal/aduan";
import { getTimelineAduan } from "@/server/dal/laporan";
import { listAduanPublikTanpaCache } from "@/server/dal/publik";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import {
  cariDetailContohAduan,
  isUuid,
  petakanDetailDariDb,
  type DetailAduanData,
} from "@/components/warga/detail-aduan-helper";
import { ambilBadgeWarga } from "../../badge-warga";
import { DetailAduanClient } from "./detail-aduan-client";

export const metadata = {
  title: "Detail Laporan — ADUHAI Warga",
  description:
    "Pantau rincian aduan kerusakan fasilitas umum, skor prioritas, riwayat penanganan, dan bukti perbaikan.",
};

async function KontenDetailAduan({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [{ id }, sesi] = await Promise.all([params, requireRole("warga")]);
  const bersih = decodeURIComponent(id).trim();
  const { jumlahNotifikasi } = await ambilBadgeWarga(sesi);

  let detail: DetailAduanData | null = null;

  if (isUuid(bersih)) {
    const [aduanDb, timelineDb] = await Promise.all([
      getAduan(sesi, bersih),
      getTimelineAduan(sesi, bersih),
    ]);
    if (!aduanDb) {
      notFound();
    }
    detail = petakanDetailDariDb(aduanDb, timelineDb ?? []);
  } else {
    try {
      const daftarPublik = await listAduanPublikTanpaCache(100);
      const cocokDb = daftarPublik.find(
        (a) => a.kode.toLowerCase() === bersih.toLowerCase(),
      );
      if (cocokDb) {
        const contoh = cariDetailContohAduan(cocokDb.kode);
        detail = petakanDetailDariDb(cocokDb, []);
        if (
          contoh &&
          contoh.kategori.toLowerCase() === cocokDb.kategoriNama.toLowerCase()
        ) {
          detail = {
            ...detail,
            judul: contoh.judul,
            deskripsi: contoh.deskripsi,
            jenisKerusakan: contoh.jenisKerusakan,
            keparahan: contoh.keparahan,
            jumlahPelapor: contoh.jumlahPelapor,
            skorPrioritas: contoh.skorPrioritas,
            tingkatPrioritas: contoh.tingkatPrioritas,
            analisisAi: {
              ...detail.analisisAi,
              ringkasan: contoh.analisisAi.ringkasan,
              dampak: contoh.analisisAi.dampak,
            },
          };
        }
      }
    } catch (e) {
      console.error("Gagal memuat aduan publik untuk detail", e);
    }

    if (!detail) {
      detail = cariDetailContohAduan(bersih);
    }

    if (!detail) {
      notFound();
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />
      <main className="flex-1 pb-12">
        <DetailAduanClient detail={detail} />
      </main>
      <FooterWarga />
    </div>
  );
}

export default function HalamanDetailAduanWarga({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-page">
          <div className="h-[72px] w-full border-b border-border bg-card px-6 py-4">
            <Skeleton className="h-8 w-48" />
          </div>
          <main className="wadah space-y-6 py-8">
            <Skeleton className="h-10 w-72" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Skeleton className="h-96 rounded-xl lg:col-span-7" />
              <Skeleton className="h-96 rounded-xl lg:col-span-5" />
            </div>
          </main>
        </div>
      }
    >
      <KontenDetailAduan params={params} />
    </Suspense>
  );
}
