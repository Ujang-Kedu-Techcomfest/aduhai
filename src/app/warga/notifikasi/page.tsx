import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import {
  muatNotifikasiWarga,
  type NotifWargaItem,
} from "@/server/dal/notifikasi-warga";
import { Skeleton } from "@/components/ui";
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

  let daftarNotif: NotifWargaItem[] = [];
  try {
    daftarNotif = await muatNotifikasiWarga(sesi);
  } catch (e) {
    console.error("Gagal memuat notifikasi warga", e);
  }

  return (
    <div className="flex flex-1 flex-col">

      <main className="flex-1 pb-12">
        <NotifikasiWargaClient daftarAwal={daftarNotif} sekarang={sekarang} />
      </main>
    </div>
  );
}

export default function HalamanNotifikasiWarga() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col">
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
