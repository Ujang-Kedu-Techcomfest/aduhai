import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { bacaPrefNotifikasi } from "@/server/dal/admin-kelola";
import { muatNotifikasiAdmin } from "@/server/dal/notifikasi-admin";
import { NotifikasiAdmin } from "@/components/admin/notifikasi-admin";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Notifikasi | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("admin");
  const sekarang = new Date();
  const [data, notif] = await Promise.all([muatNotifikasiAdmin(sesi), bacaPrefNotifikasi(sesi)]);
  return <NotifikasiAdmin data={data} pref={notif.pref} sekarang={sekarang.getTime()} />;
}

export default function HalamanNotifikasi() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-9 w-[560px] max-w-full rounded-full" />
          <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
            <Skeleton className="h-[480px] rounded-card" />
            <Skeleton className="h-56 rounded-card" />
          </div>
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
