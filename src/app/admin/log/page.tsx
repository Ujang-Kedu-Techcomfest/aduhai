import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listLogAktivitas, listPelakuLog } from "@/server/dal/log-aktivitas";
import { LogAktivitas } from "@/components/admin/log-aktivitas";
import { Skeleton } from "@/components/ui";
import { bacaFilter, type ParamLog } from "./filter";

export const metadata: Metadata = { title: "Log Aktivitas | ADUHAI" };

async function Isi({ searchParams }: { searchParams: Promise<ParamLog> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { hal, per, ...filter } = bacaFilter(await searchParams);
  const [{ baris, total }, pelaku] = await Promise.all([
    listLogAktivitas(sesi, filter, { nomor: hal, ukuran: per }),
    listPelakuLog(sesi),
  ]);
  return <LogAktivitas baris={baris} total={total} halaman={hal} perHalaman={per} filter={filter} pelaku={pelaku} />;
}

export default function HalamanLogAktivitas(props: { searchParams: Promise<ParamLog> }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 p-4 md:p-6 lg:px-8 lg:pt-6 lg:pb-8">
          <Skeleton className="h-16 w-96" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-[520px] rounded-card" />
        </div>
      }
    >
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
