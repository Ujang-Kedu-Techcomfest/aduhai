import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listAduanPublikTanpaCache } from "@/server/dal/publik";
import { Skeleton } from "@/components/ui";
import { NavbarWarga, FooterWarga } from "@/components/warga";
import {
  HalamanSemuaAduanClient,
  type ItemSemuaAduan,
} from "./halaman-semua-aduan-client";
import { ambilBadgeWarga } from "../badge-warga";

export const metadata = {
  title: "Semua Aduan Warga — ADUHAI",
  description:
    "Lihat dan pantau berbagai aduan kerusakan infrastruktur yang disampaikan masyarakat.",
};

async function KontenSemuaLaporan({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await connection();
  const sesi = await requireRole("warga");
  const { jumlahNotifikasi } = await ambilBadgeWarga(sesi);
  const { q } = await searchParams;
  const kataAwal = (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 100) ?? "";

  let daftarAduan: ItemSemuaAduan[] = [];
  let gagalMuat = false;
  try {
    const dataDb = await listAduanPublikTanpaCache(100);
    daftarAduan = dataDb.map((a) => ({
      kode: a.kode,
      kategori: a.kategoriNama,
      status: a.status,
      dibuatPadaIso: new Date(a.dibuatPada).toISOString(),
      alamat: a.alamat,
      deskripsi: a.deskripsi ?? undefined,
    }));
  } catch (e) {
    console.error("Gagal memuat daftar aduan publik", e);
    gagalMuat = true;
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga
        namaWarga={sesi.nama}
        jumlahNotifikasi={jumlahNotifikasi}
        sorotLaporanku={false}
      />

      <main className="flex-1 pb-16">
        {gagalMuat ? (
          <div className="wadah py-8">
            <div
              role="alert"
              className="rounded-card border border-status-bahaya-fg/30 bg-status-bahaya-bg px-5 py-4 text-sm text-status-bahaya-fg"
            >
              Daftar semua aduan tidak dapat dimuat dari server saat ini. Muat ulang halaman beberapa saat lagi.
            </div>
          </div>
        ) : (
          <HalamanSemuaAduanClient daftarAduan={daftarAduan} kataAwal={kataAwal} />
        )}
      </main>

      <FooterWarga />
    </div>
  );
}

export default function HalamanSemuaLaporan({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-page">
          <div className="h-16 w-full border-b border-border bg-card px-6 py-4">
            <Skeleton className="h-8 w-48" />
          </div>
          <main className="wadah py-8">
            <Skeleton className="mb-4 h-8 w-64" />
            <Skeleton className="mb-8 h-5 w-96" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-56 w-full rounded-card" />
              ))}
            </div>
          </main>
        </div>
      }
    >
      <KontenSemuaLaporan searchParams={searchParams} />
    </Suspense>
  );
}
