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
import { CONTOH_SEMUA_ADUAN } from "@/components/warga/data-contoh-aduan";
import { parseTanggalContoh } from "@/components/warga/detail-aduan-helper";
import type { StatusAduan } from "@/domain/status";
import { ambilBadgeWarga } from "../badge-warga";

export const metadata = {
  title: "Semua Aduan Warga — ADUHAI",
  description:
    "Lihat dan pantau berbagai aduan kerusakan infrastruktur yang disampaikan masyarakat.",
};

async function KontenSemuaLaporan() {
  await connection();
  const sesi = await requireRole("warga");
  const { jumlahNotifikasi } = await ambilBadgeWarga(sesi);

  let daftarAduan: ItemSemuaAduan[];
  try {
    const dataDb = await listAduanPublikTanpaCache(100);
    if (dataDb.length > 0) {
      daftarAduan = dataDb.map((a) => {
        const cocok = CONTOH_SEMUA_ADUAN.find(
          (c) =>
            c.kode.toLowerCase() === a.kode.toLowerCase() &&
            c.kategori.toLowerCase() === a.kategoriNama.toLowerCase(),
        );
        return {
          kode: a.kode,
          kategori: a.kategoriNama,
          status: a.status,
          dibuatPadaIso: new Date(a.dibuatPada).toISOString(),
          alamat: a.alamat,
          deskripsi: cocok?.deskripsi,
        };
      });
    } else {
      daftarAduan = CONTOH_SEMUA_ADUAN.map((c) => ({
        kode: c.kode,
        kategori: c.kategori,
        status: c.status as StatusAduan,
        dibuatPadaIso: parseTanggalContoh(c.tanggal).toISOString(),
        alamat: c.lokasi,
        deskripsi: c.deskripsi,
      }));
    }
  } catch (e) {
    console.error("Gagal memuat daftar aduan publik", e);
    daftarAduan = CONTOH_SEMUA_ADUAN.map((c) => ({
      kode: c.kode,
      kategori: c.kategori,
      status: c.status as StatusAduan,
      dibuatPadaIso: parseTanggalContoh(c.tanggal).toISOString(),
      alamat: c.lokasi,
      deskripsi: c.deskripsi,
    }));
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />

      <main className="flex-1 pb-16">
        <HalamanSemuaAduanClient daftarAduan={daftarAduan} />
      </main>

      <FooterWarga />
    </div>
  );
}

export default function HalamanSemuaLaporan() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-page">
          <div className="h-[72px] w-full border-b border-border bg-card px-6 py-4">
            <Skeleton className="h-8 w-48" />
          </div>
          <main className="wadah py-8">
            <Skeleton className="mb-4 h-8 w-64" />
            <Skeleton className="mb-8 h-5 w-96" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-56 w-full rounded-card" />
              ))}
            </div>
          </main>
        </div>
      }
    >
      <KontenSemuaLaporan />
    </Suspense>
  );
}
