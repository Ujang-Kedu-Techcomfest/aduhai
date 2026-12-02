import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { Skeleton, EmptyState } from "@/components/ui";
import { NavbarWarga, FooterWarga } from "@/components/warga";
import { PlusCircle, FileText } from "lucide-react";

export const metadata = {
  title: "Laporanku - ADUHAI",
  description: "Riwayat dan status laporan aduan yang telah Anda kirimkan.",
};

async function KontenLaporanku() {
  await connection();
  const sesi = await requireRole("warga");

  // TODO (Poin 4 Roadmap): Ambil data riwayat aduan milik akun warga yang sedang login
  const riwayatAduanWarga: Array<{
    id: string;
    kode: string;
    kategori: string;
    status: string;
    tanggal: string;
    deskripsi: string;
  }> = [];

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga namaWarga={sesi.nama} />

      <main className="flex-1 pb-16">
        <div className="wadah pt-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E293B]">
                Laporanku
              </h1>
              <p className="mt-1 text-sm text-[#1E293B]/70">
                Pantau status dan perkembangan laporan kerusakan yang telah Anda buat.
              </p>
            </div>

            <Link
              href="/warga/lapor"
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F2C59] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#14386f] transition-colors self-start sm:self-auto"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Buat Laporan Baru</span>
            </Link>
          </div>

          {riwayatAduanWarga.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-12 shadow-xs">
              <EmptyState
                ikon={<FileText className="h-5 w-5" />}
                judul="Belum Ada Laporan"
                deskripsi="Anda belum pernah membuat laporan kerusakan infrastruktur. Jika melihat jalan berlubang atau pohon tumbang di sekitarmu, laporkan sekarang."
                aksi={
                  <Link
                    href="/warga/lapor"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#0F2C59] px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-[#14386f] transition-colors"
                  >
                    <PlusCircle className="h-4 w-4" />
                    <span>Lapor Sekarang</span>
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Tempat render kartu aduan milik pengguna */}
            </div>
          )}
        </div>
      </main>

      <FooterWarga />
    </div>
  );
}

export default function HalamanLaporanku() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-page">
          <div className="h-[72px] w-full border-b border-border bg-card px-6 py-4">
            <Skeleton className="h-8 w-48" />
          </div>
          <main className="wadah py-8">
            <Skeleton className="h-8 w-48 mb-3" />
            <Skeleton className="h-5 w-80 mb-8" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </main>
        </div>
      }
    >
      <KontenLaporanku />
    </Suspense>
  );
}
