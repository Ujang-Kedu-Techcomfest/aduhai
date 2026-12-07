import { Suspense } from "react";
import { connection } from "next/server";
import { normalisasiHalaman } from "@/domain/publik";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { requireRole } from "@/server/auth";
import {
  HASIL_RIWAYAT,
  listRiwayatPekerjaan,
  type HasilRiwayat,
} from "@/server/dal/riwayat-pekerjaan";
import { infoTampilanTugasPetugas } from "@/server/dal/petugas-tampilan";
import { RiwayatPetugasClient } from "@/components/petugas/riwayat-petugas";
import { Skeleton } from "@/components/ui";

function hitungDariBulan(bulan: string, sekarang: Date): string | undefined {
  if (bulan === "semua") return undefined;
  const n = bulan === "1" ? 30 : bulan === "6" ? 180 : 90;
  return tambahHari(hariIniJakarta(sekarang), -n);
}

async function IsiRiwayatPetugas({
  searchParams,
}: {
  searchParams: Promise<{
    cari?: string;
    hasil?: string;
    bulan?: string;
    halaman?: string;
    ukuran?: string;
  }>;
}) {
  await connection();
  const [sesi, sp] = await Promise.all([requireRole("petugas"), searchParams]);
  const sekarang = new Date();

  const bulan = sp.bulan && ["1", "3", "6", "semua"].includes(sp.bulan) ? sp.bulan : "3";
  const hasil =
    sp.hasil && (HASIL_RIWAYAT as readonly string[]).includes(sp.hasil)
      ? (sp.hasil as HasilRiwayat)
      : undefined;
  const dari = hitungDariBulan(bulan, sekarang);
  const { halaman, ukuran } = normalisasiHalaman(
    sp.halaman ? Number(sp.halaman) : 1,
    sp.ukuran ? Number(sp.ukuran) : 10,
  );

  const data = await listRiwayatPekerjaan(sesi, {
    cari: sp.cari,
    hasil,
    dari,
    halaman,
    ukuran,
  });

  const infoAduan = await infoTampilanTugasPetugas(
    sesi,
    data.item.map((i) => i.aduanId),
    { utamakanBuktiLolos: true },
  );

  return (
    <RiwayatPetugasClient
      item={data.item}
      total={data.total}
      halaman={halaman}
      ukuran={ukuran}
      cariAwal={sp.cari ?? ""}
      hasilAwal={hasil ?? ""}
      bulanAwal={bulan}
      dariTanggal={dari}
      infoAduan={infoAduan}
    />
  );
}

export default function HalamanRiwayatPetugas({
  searchParams,
}: {
  searchParams: Promise<{
    cari?: string;
    hasil?: string;
    bulan?: string;
    halaman?: string;
    ukuran?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 px-4 py-4 lg:px-0">
          <Skeleton className="h-12 rounded-card" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      }
    >
      <IsiRiwayatPetugas searchParams={searchParams} />
    </Suspense>
  );
}
