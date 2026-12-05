import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import {
  getVerifikasiPerbaikan,
  listVerifikasiPerbaikan,
} from "@/server/dal/tanggapan";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import {
  petakanVerifikasiKeUi,
  type ItemVerifikasiUi,
} from "@/components/warga/verifikasi-helper";
import { ambilBadgeWarga } from "../badge-warga";
import { VerifikasiClient } from "./verifikasi-client";

export const metadata = {
  title: "Verifikasi Perbaikan — ADUHAI",
  description:
    "Periksa foto sebelum dan sesudah perbaikan oleh dinas, lalu berikan penilaian kepuasan atau laporkan ulang bila belum tuntas.",
};

async function KontenVerifikasiPerbaikan({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string }>;
}) {
  await connection();
  const [sesi, sp] = await Promise.all([requireRole("warga"), searchParams]);
  const kodeAwal = typeof sp.kode === "string" ? sp.kode.trim() : "";
  const { jumlahNotifikasi } = await ambilBadgeWarga(sesi);

  let daftarVerifikasi: ItemVerifikasiUi[];

  try {
    const daftarDb = await listVerifikasiPerbaikan(sesi, { tab: "semua" });
    if (daftarDb.length > 0) {
      const idxCocok = kodeAwal
        ? daftarDb.findIndex(
            (d) => d.kode.toLowerCase() === kodeAwal.toLowerCase(),
          )
        : 0;
      const targetIdx = idxCocok >= 0 ? idxCocok : 0;

      let detailTarget: Awaited<ReturnType<typeof getVerifikasiPerbaikan>> =
        null;
      try {
        detailTarget = await getVerifikasiPerbaikan(
          sesi,
          daftarDb[targetIdx].aduanId,
        );
      } catch (errDetail) {
        console.warn(
          "Gagal memuat detail foto verifikasi terpilih",
          errDetail,
        );
      }

      daftarVerifikasi = daftarDb.map((item, idx) =>
        petakanVerifikasiKeUi(item, idx === targetIdx ? detailTarget : null),
      );
    } else {
      daftarVerifikasi = [];
    }
  } catch (e) {
    // Tanpa data contoh: bila DB gagal, daftar kosong (halaman menampilkan keadaan kosong) dan galat dicatat.
    console.error("Gagal memuat daftar verifikasi perbaikan", e);
    daftarVerifikasi = [];
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />

      <main className="flex-1 pb-12">
        <VerifikasiClient
          daftarAwal={daftarVerifikasi}
          kodeAwal={kodeAwal}
        />
      </main>

      <FooterWarga />
    </div>
  );
}

export default function HalamanVerifikasiPerbaikan({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string }>;
}) {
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
            <Skeleton className="h-14 w-full rounded-large" />
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-[580px] w-full rounded-large" />
          </main>
        </div>
      }
    >
      <KontenVerifikasiPerbaikan searchParams={searchParams} />
    </Suspense>
  );
}
