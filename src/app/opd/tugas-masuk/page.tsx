import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { hariIniJakarta } from "@/lib/tanggal";
import { requireRole } from "@/server/auth";
import { listPetugasOpd } from "@/server/dal/akun-dinas";
import { listTugasMasuk } from "@/server/dal/opd-tugas";
import { daftarOpdLain, infoTampilanAduan, namaOpdSesi } from "@/server/dal/opd-tampilan";
import { TugasMasukOpd } from "@/components/opd/tugas-masuk";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Tugas Masuk | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("operator");
  const [daftar, petugas, opd, opdLain] = await Promise.all([
    listTugasMasuk(sesi),
    listPetugasOpd(sesi).catch(() => []),
    namaOpdSesi(sesi),
    daftarOpdLain(sesi).catch(() => []),
  ]);
  const info = await infoTampilanAduan(
    sesi,
    daftar.map((d) => d.id),
  ).catch(() => ({}));

  return (
    <TugasMasukOpd
      daftar={daftar}
      infoAduan={info}
      petugas={petugas}
      opd={opd}
      opdLain={opdLain}
      hariIni={hariIniJakarta()}
    />
  );
}

export default function HalamanTugasMasukOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-96 max-w-full" />
          <Skeleton className="h-10 w-full" />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-card" />
          ))}
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
