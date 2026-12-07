import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listTugasPetugas, ringkasanBerandaPetugas } from "@/server/dal/petugas";
import {
  infoTampilanTugasPetugas,
  kinerjaLengkapPetugasBulanIni,
  ringkasShellPetugas,
} from "@/server/dal/petugas-tampilan";
import { BerandaPetugasClient } from "@/components/petugas/beranda-petugas";
import { sapaanWaktuJakarta } from "@/components/petugas/jenis-label";
import { Skeleton } from "@/components/ui";

async function IsiBerandaPetugas() {
  await connection();
  const sesi = await requireRole("petugas");
  const sekarang = new Date();
  const [shell, ringkasan, kinerja, semuaAktif] = await Promise.all([
    ringkasShellPetugas(sesi),
    ringkasanBerandaPetugas(sesi),
    kinerjaLengkapPetugasBulanIni(sesi, sekarang),
    listTugasPetugas(sesi, { tab: "aktif" }),
  ]);

  const ids = [
    ...ringkasan.kerjakanDulu.map((t) => t.id),
    ...ringkasan.perluPerhatian.map((p) => p.aduanId),
  ];
  const infoAduan = await infoTampilanTugasPetugas(sesi, ids);

  return (
    <BerandaPetugasClient
      sapaan={sapaanWaktuJakarta(sekarang)}
      nama={sesi.nama}
      opd={shell.opd}
      wilayahNama={shell.wilayahNama}
      ringkasan={ringkasan}
      kinerja={kinerja}
      semuaAktif={semuaAktif}
      infoAduan={infoAduan}
    />
  );
}

export default function HalamanBerandaPetugas() {
  return (
    <Suspense fallback={<KerangkaBeranda />}>
      <IsiBerandaPetugas />
    </Suspense>
  );
}

function KerangkaBeranda() {
  return (
    <div className="space-y-5 px-4 py-4 lg:px-0">
      <Skeleton className="h-56 rounded-card lg:h-28" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-card lg:col-span-2" />
        <Skeleton className="h-80 rounded-card" />
      </div>
    </div>
  );
}
