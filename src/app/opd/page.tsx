import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { getBerandaOperator } from "@/server/dal/beranda-opd";
import { listTugasAktif } from "@/server/dal/opd-tugas";
import { infoTampilanAduan, namaOpdSesi, wilayahKerjaOpd } from "@/server/dal/opd-tampilan";
import { BerandaOperator } from "@/components/opd/beranda-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Beranda Operator OPD | ADUHAI" };

function sapaanWib(now: Date): string {
  const jam = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Jakarta",
    }).format(now),
  );
  if (jam >= 4 && jam < 11) return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 19) return "Selamat sore";
  return "Selamat malam";
}

async function Isi() {
  await connection();
  const sesi = await requireRole("operator");
  const sekarang = new Date();

  const [opd, wilayah, ringkasan, semuaAktif] = await Promise.all([
    namaOpdSesi(sesi),
    wilayahKerjaOpd(sesi).catch(() => []),
    getBerandaOperator(sesi, { sekarang }),
    listTugasAktif(sesi, { status: "dikerjakan", urut: "prioritas", limit: 30 }).catch(() => []),
  ]);

  const ids = [
    ...ringkasan.kerjakanDulu.map((t) => t.id),
    ...ringkasan.perluPerhatian.map((p) => p.aduanId),
  ];
  const infoAduan = await infoTampilanAduan(sesi, ids).catch(() => ({}));

  return (
    <BerandaOperator
      sapaan={sapaanWib(sekarang)}
      opd={opd}
      wilayah={wilayah}
      ringkasan={ringkasan}
      infoAduan={infoAduan}
      titikPeta={semuaAktif.map((t) => ({
        id: t.id,
        lat: t.titik.lat,
        lng: t.titik.lng,
        skor: t.skorPrioritas,
      }))}
    />
  );
}

export default function HalamanBerandaOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-72" />
            <Skeleton className="h-5 w-96 max-w-full" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28 rounded-card" />
            ))}
          </div>
          <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
            <Skeleton className="h-96 rounded-card" />
            <div className="flex flex-col gap-4">
              <Skeleton className="h-40 rounded-card" />
              <Skeleton className="h-56 rounded-card" />
              <Skeleton className="h-28 rounded-card" />
            </div>
          </div>
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
