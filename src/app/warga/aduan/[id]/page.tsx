import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { getAduan, getAduanWargaByKode } from "@/server/dal/aduan";
import { getTimelineAduan } from "@/server/dal/laporan";
import { getAduanPublikTanpaCache } from "@/server/dal/publik";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import {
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
  const [{ jumlahNotifikasi }, { ambang }] = await Promise.all([ambilBadgeWarga(sesi), bacaPengaturan()]);

  // Aduan milik warga ini (uuid atau kode ADH-/ADU-) dicari langsung di DB bersama timeline-nya. Aduan warga lain
  // yang terbuka di peta publik (tautan dari "Semua laporan") dimuat satu per kode, tanpa timeline.
  const milik = isUuid(bersih) ? await getAduan(sesi, bersih) : await getAduanWargaByKode(sesi, bersih);
  let detail: DetailAduanData;
  if (milik) {
    detail = petakanDetailDariDb(milik, (await getTimelineAduan(sesi, milik.id)) ?? [], ambang);
  } else {
    const publik = isUuid(bersih) ? null : await getAduanPublikTanpaCache(bersih).catch((e) => {
      console.error("Gagal memuat aduan publik untuk detail", e);
      return null;
    });
    if (!publik) notFound();
    detail = petakanDetailDariDb(publik, [], ambang);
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
