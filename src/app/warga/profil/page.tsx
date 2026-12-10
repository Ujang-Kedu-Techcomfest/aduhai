import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { getProfilWarga, type ProfilWarga } from "@/server/dal/profil";
import { Skeleton } from "@/components/ui";
import { ProfilWargaClient } from "./profil-client";

export const metadata = {
  title: "Profil Warga — ADUHAI",
  description:
    "Lihat informasi akun pendaftaran warga, domisili wilayah Semarang, dan ringkasan laporan Anda.",
};

async function KontenProfilWarga() {
  await connection();
  const sesi = await requireRole("warga");

  const hasilProfil = await getProfilWarga(sesi).catch((e) => {
    console.warn("Gagal memuat profil warga, memakai data sesi", e);
    return null;
  });
  const dataProfil: ProfilWarga = hasilProfil ?? {
    id: sesi.id,
    nama: sesi.nama,
    email: null,
    nik: null,
    noHp: null,
    kota: "Kota Semarang",
    kecamatan: null,
    kelurahan: null,
    aktif: true,
    totalLaporan: 0,
  };

  return (
    <div className="flex flex-1 flex-col">

      <main className="flex-1 pb-12">
        <ProfilWargaClient profil={dataProfil} />
      </main>
    </div>
  );
}

export default function HalamanProfilWarga() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col">
          <main className="wadah flex-1 space-y-6 py-8">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-36 w-full rounded-large" />
            <Skeleton className="h-80 w-full rounded-large" />
          </main>
        </div>
      }
    >
      <KontenProfilWarga />
    </Suspense>
  );
}
