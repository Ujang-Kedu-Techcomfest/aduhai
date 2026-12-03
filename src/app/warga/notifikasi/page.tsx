import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import {
  muatNotifikasiWarga,
  type NotifWargaItem,
} from "@/server/dal/notifikasi-warga";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import { buatContohNotifikasiWarga } from "@/components/warga/notifikasi-helper";
import { NotifikasiWargaClient } from "./notifikasi-client";

export const metadata = {
  title: "Notifikasi Warga — ADUHAI",
  description:
    "Pantau pembaruan status laporan, disposisi dinas, dan perbaikan yang perlu diverifikasi.",
};

async function KontenNotifikasiWarga() {
  await connection();
  const sesi = await requireRole("warga");
  const sekarang = new Date().getTime();

  let daftarNotif: NotifWargaItem[];
  try {
    daftarNotif = await muatNotifikasiWarga(sesi);
  } catch (e) {
    console.warn("Gagal memuat notifikasi warga, memakai data contoh", e);
    daftarNotif = buatContohNotifikasiWarga(sekarang);
  }

  const jumlahBelumDibaca = daftarNotif.filter((n) => !n.dibaca).length;

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga
        namaWarga={sesi.nama}
        jumlahNotifikasi={jumlahBelumDibaca}
      />

      <main className="flex-1 pb-12">
        <NotifikasiWargaClient daftarAwal={daftarNotif} sekarang={sekarang} />
      </main>

      <FooterWarga />
    </div>
  );
}

export default function HalamanNotifikasiWarga() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-page">
          <div className="h-[72px] w-full border-b border-border bg-card px-6 py-4">
            <div className="wadah flex items-center justify-between">
              <Skeleton className="h-8 w-36" />
              <Skeleton className="h-8 w-72 hidden md:block" />
              <Skeleton className="h-9 w-28" />
            </div>
          </div>
          <main className="wadah flex-1 space-y-6 py-8">
            <Skeleton className="h-12 w-72" />
            <Skeleton className="h-9 w-[460px] max-w-full rounded-full" />
            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
              <Skeleton className="h-[460px] rounded-large" />
              <Skeleton className="h-60 rounded-large" />
            </div>
          </main>
        </div>
      }
    >
      <KontenNotifikasiWarga />
    </Suspense>
  );
}
