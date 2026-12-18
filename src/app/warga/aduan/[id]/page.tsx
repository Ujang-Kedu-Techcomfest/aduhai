import { AturSorotLaporanku } from "@/components/warga/sorot-laporanku";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import { connection } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tanggapan } from "@/db/schema";
import { requireRole } from "@/server/auth";
import { getAduan, getAduanWargaByKode } from "@/server/dal/aduan";
import { getTimelineAduan } from "@/server/dal/laporan";
import { getAduanPublikTanpaCache } from "@/server/dal/publik";
import { getDetailDitolakPelapor } from "@/server/dal/detail-ditolak";
import { DetailAduanUmum } from "@/components/aduan/detail-umum";
import { KartuAksi, KELAS_AKSI_UTAMA } from "@/components/aduan/kartu-aksi";
import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";
import { muatLaporanPendukungUntukAduan } from "@/app/warga/laporanku/muat-pendukung";
import { KerangkaDetail } from "@/components/aduan/kerangka-detail";
import { muatLokasiPetaUmum } from "@/server/dal/lokasi-peta-umum";
import { DukungAduan } from "./dukung-aduan";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Detail Laporan — ADUHAI Warga",
  description:
    "Pantau rincian aduan kerusakan fasilitas umum, skor prioritas, riwayat penanganan, dan bukti perbaikan.",
};

async function KontenDetailAduan({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dari?: string }>;
}) {
  await connection();
  const [{ id }, sp, sesi] = await Promise.all([
    params,
    searchParams,
    requireRole("warga"),
  ]);
  const bersih = decodeURIComponent(id).trim();
  const dariSemua = sp.dari === "semua";
  const dariLapor = sp.dari === "lapor";
  // Aduan milik warga ini (uuid atau kode ADH-/ADU-) dicari di DB lebih dulu; aduan warga lain hanya lewat data
  // publik. Isi halaman selalu dari data publik (sama dengan tamu), kecuali aduan ditolak milik sendiri.
  const milik = UUID.test(bersih) ? await getAduan(sesi, bersih) : await getAduanWargaByKode(sesi, bersih);
  const kodeCari = milik?.kode ?? (UUID.test(bersih) ? null : bersih);
  if (!kodeCari) notFound();
  const [publik, timelineMilik, sudahMenilai, laporanGabungan, lokasiPeta] = await Promise.all([
    getAduanPublikTanpaCache(kodeCari),
    milik ? getTimelineAduan(sesi, milik.id) : Promise.resolve(null),
    milik
      ? db
          .select({ id: tanggapan.id })
          .from(tanggapan)
          .where(and(eq(tanggapan.aduanId, milik.id), eq(tanggapan.wargaId, sesi.id)))
          .limit(1)
          .then((r) => r.length > 0)
      : Promise.resolve(false),
    milik && milik.status !== "ditolak" ? muatLaporanPendukungUntukAduan(milik.id, sesi.id) : Promise.resolve(null),
    muatLokasiPetaUmum(),
  ]);
  const detail = publik ?? (milik ? await getDetailDitolakPelapor(sesi, milik) : null);
  if (!detail) notFound();

  const milikSaya = Boolean(milik);
  const dariLaporanku = milikSaya && !dariSemua && !dariLapor;
  const jenis = rapikanJenisPetugas(detail.jenisKerusakan);
  const selesai = detail.status === "selesai" || detail.status === "selesai_terverifikasi";

  return (
    <div className="flex flex-1 flex-col">
      <AturSorotLaporanku nilai={dariLaporanku} />
      <main className="flex-1 pb-12">
        <DetailAduanUmum
          peran="warga"
          detail={detail}
          // Pelapor melihat pelaku dan catatan; aduan warga lain memakai timeline publik (status dan waktu saja).
          timeline={timelineMilik ?? detail.timeline}
          timelineRinci={Boolean(timelineMilik)}
          lokasiPenting={lokasiPeta}
          milikSaya={milikSaya}
          pendukungMilik={laporanGabungan?.filter((l) => l.peran === "pendukung")}
          kembali={
            dariLapor
              ? { href: "/warga/lapor", label: "Kembali ke Buat Laporan" }
              : dariLaporanku
                ? { href: "/warga/laporanku", label: "Kembali ke Laporanku" }
                : { href: "/warga/semua-laporan", label: "Kembali ke Daftar Aduan" }
          }
          kartuAksi={
            milikSaya ? (
              detail.status === "selesai" && !sudahMenilai && (
                <KartuAksi
                  judul="Bagaimana hasil perbaikannya?"
                  ket="Aduan Anda sudah selesai. Beri penilaian dalam 14 hari, atau laporkan lagi bila belum beres."
                >
                  <Link
                    href={`/warga/laporanku?tab=nilai&kode=${encodeURIComponent(detail.kode)}`}
                    className={KELAS_AKSI_UTAMA}
                  >
                    <Star className="h-4 w-4" aria-hidden="true" />
                    Nilai perbaikan
                  </Link>
                </KartuAksi>
              )
            ) : selesai ? null : (
              <DukungAduan
                kode={detail.kode}
                sebutan={jenis ?? detail.kategoriNama}
                alamat={detail.alamat ?? "Kota Semarang"}
                titik={detail.titik}
              />
            )
          }
        />
      </main>
    </div>
  );
}

export default function HalamanDetailAduanWarga({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dari?: string }>;
}) {
  return (
    <Suspense fallback={<KerangkaDetail />}>
      <KontenDetailAduan params={params} searchParams={searchParams} />
    </Suspense>
  );
}
