import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { getProfilWarga, type ProfilWarga } from "@/server/dal/profil";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import { ambilBadgeWarga } from "../badge-warga";
import { ProfilWargaClient } from "./profil-client";

export const metadata = {
  title: "Profil Warga — ADUHAI",
  description:
    "Lihat informasi akun pendaftaran warga, domisili wilayah Semarang, dan ringkasan laporan Anda.",
};

async function KontenProfilWarga() {
  await connection();
  const sesi = await requireRole("warga");

  const [hasilProfil, { jumlahNotifikasi }] = await Promise.all([
    getProfilWarga(sesi).catch((e) => {
      console.warn("Gagal memuat profil warga, memakai data sesi", e);
      return null;
    }),
    ambilBadgeWarga(sesi),
  ]);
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
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />

      <main className="flex-1 pb-12">
        <ProfilWargaClient profil={dataProfil} />
      </main>

      <FooterWarga />
    </div>
  );
}

export default function HalamanProfilWarga() {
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
