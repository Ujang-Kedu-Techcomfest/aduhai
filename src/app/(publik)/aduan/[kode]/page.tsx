import type { Metadata } from "next";
import { BadgeLaporanUlang } from "@/components/ui/badge-laporan-ulang";
import { RincianSkorPrioritas } from "@/components/ui/rincian-skor-prioritas";
import { TombolKembali } from "@/components/layout/tombol-kembali";
import { SalinKode } from "@/components/ui/salin-kode";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, sql } from "drizzle-orm";
import { ArrowRight, ShieldCheck, Star } from "lucide-react";
import { db } from "@/db";
import { lokasiPenting } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import { getTampilanStatus } from "@/lib/status-tampilan";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { getAduanPublik } from "@/server/dal/publik";
import { JudulAduan } from "@/components/publik/judul-aduan";
import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";
import { gabungLokasiPentingWarga } from "@/components/warga/lapor-helper";
import { Badge, Skeleton, StatusBadge, type FotoGaleri } from "@/components/ui";
import {
  BadgeTingkatPrioritas,
  FotoPublikKartu,
  PetaDetailLokasi,
  StatusBadgePublik,
} from "@/components/publik";
import { TimelineStatusPenanganan } from "@/components/warga/timeline-status-penanganan";

export const metadata: Metadata = {
  title: "Detail Aduan Publik — ADUHAI",
  description:
    "Rincian laporan kerusakan fasilitas umum, skor prioritas, timeline penanganan, dan bukti perbaikan terverifikasi.",
};

const FORMAT_WAKTU = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

function hitungJarakM(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function cariPatokanTerdekat(
  titik: { lat: number; lng: number },
  lokasi: LokasiPeta[],
  maksM = 1000,
): { l: LokasiPeta; jarak: number; dalamRadius: boolean } | null {
  let terbaik: { l: LokasiPeta; jarak: number; dalamRadius: boolean } | null =
    null;
  for (const l of lokasi) {
    const jarak = hitungJarakM(titik, l);
    const dalamRadius = jarak <= l.radiusM;
    if (jarak > maksM && !dalamRadius) continue;
    if (
      !terbaik ||
      (dalamRadius && !terbaik.dalamRadius) ||
      (dalamRadius === terbaik.dalamRadius && jarak < terbaik.jarak)
    ) {
      terbaik = { l, jarak, dalamRadius };
    }
  }
  return terbaik;
}

function penjelasanTahapStatus(
  status: StatusAduan,
  opdNama?: string | null,
): string {
  const dinas = opdNama ?? "dinas (OPD) terkait";
  switch (status) {
    case "menunggu_verifikasi":
      return "Laporan sudah masuk ke sistem dan sedang menunggu pemeriksaan kelengkapan foto serta lokasi oleh Admin Kota sebelum didisposisikan.";
    case "didisposisikan":
      return `Laporan telah diverifikasi dan diteruskan kepada ${dinas} untuk dijadwalkan penanganannya di lapangan.`;
    case "dikerjakan":
      return `Petugas lapangan dari ${dinas} sedang mengerjakan perbaikan pada titik kerusakan ini.`;
    case "menunggu_cek_bukti":
      return "Foto bukti hasil perbaikan telah diunggah petugas dan sedang melalui pencocokan otomatis oleh sistem.";
    case "perlu_tinjau_bukti":
      return "Bukti perbaikan sedang ditinjau ulang oleh Admin Kota untuk memastikan perbaikan benar-benar tuntas.";
    case "foto_ulang":
      return "Bukti foto perbaikan belum memenuhi syarat kejelasan; petugas diminta memotret ulang kondisi terbaru di lokasi.";
    case "selesai":
      return "Perbaikan telah disahkan dan memasuki masa tanggapan warga selama 14 hari untuk memastikan kondisi sudah benar-benar beres.";
    case "selesai_terverifikasi":
      return "Penanganan dinyatakan tuntas setelah dikonfirmasi warga atau melewati masa tanggapan 14 hari tanpa kendala.";
    case "dibuka_kembali":
      return "Warga menilai perbaikan sebelumnya belum tuntas sehingga aduan dibuka kembali untuk tindak lanjut dinas.";
    default:
      return "Laporan tercatat dalam pemantauan publik ADUHAI Kota Semarang.";
  }
}

async function KontenDetailAduanPublik({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const bersih = decodeURIComponent(kode).trim();

  const [detail, barisLokasi] = await Promise.all([
    getAduanPublik(bersih),
    db
      .select({
        nama: lokasiPenting.nama,
        jenis: lokasiPenting.jenis,
        radiusM: lokasiPenting.radiusM,
        lat: sql<number>`ST_Y(${lokasiPenting.lokasi})`,
        lng: sql<number>`ST_X(${lokasiPenting.lokasi})`,
      })
      .from(lokasiPenting)
      .orderBy(asc(lokasiPenting.nama))
      .catch(() => []),
  ]);

  if (!detail) notFound();

  const lokasiPeta: LokasiPeta[] = gabungLokasiPentingWarga(
    barisLokasi.map((b) => ({
      nama: b.nama,
      jenis: b.jenis,
      radiusM: b.radiusM,
      lat: Number(b.lat),
      lng: Number(b.lng),
    })),
  );
  const patokan = cariPatokanTerdekat(detail.titik, lokasiPeta, 1000);
  const labelStatusSekarang = detail.belumTerverifikasi
    ? "Belum Terverifikasi"
    : getTampilanStatus(detail.status).label;

  const totalTanggapan =
    detail.ringkasanTanggapan.beres + detail.ringkasanTanggapan.belumBeres;
  const tampilkanPenilaian =
    totalTanggapan > 0 ||
    detail.status === "selesai" ||
    detail.status === "selesai_terverifikasi";

  const galeriFoto: FotoGaleri[] = [];
  if (detail.fotoSebelumUrl) {
    galeriFoto.push({ src: detail.fotoSebelumUrl, label: "Foto Laporan Awal (Sebelum)" });
  }
  if (detail.fotoSesudahUrl) {
    galeriFoto.push({ src: detail.fotoSesudahUrl, label: "Foto Bukti Perbaikan (Sesudah)" });
  }

  return (
    <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
      {/* Header Aduan (bersih: judul & lokasi, detail teknis di Rincian Aduan) */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          <TombolKembali cadangan="/aduan" labelCadangan="Kembali ke Daftar Aduan" />

          <JudulAduan
            as="h1"
            className="pt-1"
            kategori={detail.kategoriNama}
            jenis={detail.jenisKerusakan}
            kelasJudul="text-[26px] tracking-tight leading-tight sm:text-[32px]"
          />

          <p className="text-sm sm:text-base text-fg-muted-strong">
            <span>{detail.alamat ?? "Kota Semarang"}</span>
            {patokan && (
              <span className="text-fg-muted">
                {" "}
                · ~{Math.round(patokan.jarak)} m dari {patokan.l.nama}
              </span>
            )}
          </p>
        </div>

        <Link
          href={`/peta?kode=${encodeURIComponent(detail.kode)}`}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-control border border-border bg-card px-4 text-sm font-semibold text-brand shadow-2xs transition-colors hover:border-selection-border hover:bg-subtle"
        >
          <span>Lihat di Peta Sebaran</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </header>

      {/* Grid 2 Kolom Seimbang */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Kolom Kiri (7 kolom): Foto + Deskripsi, Ringkasan Tahap, Before-After, Timeline, Penilaian */}
        <div className="space-y-6 lg:col-span-7">
          <section className="overflow-hidden rounded-large border border-border bg-card shadow-card">
            <div className="p-4 sm:p-5">
              <FotoPublikKartu
                src={detail.fotoSebelumUrl}
                alt={`Foto kerusakan ${detail.kategoriNama}`}
                pesanKosong="Foto laporan belum tersedia"
                galeri={galeriFoto}
                indeksAwal={0}
              />
            </div>

            <div className="space-y-1.5 border-t border-border px-5 py-4 sm:px-6 sm:py-5">
              <h2 className="text-base font-bold text-fg">Deskripsi Laporan</h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-fg-muted-strong">
                {detail.deskripsi ??
                  `Laporan ${detail.kategoriNama.toLowerCase()} di ${detail.alamat ?? "Kota Semarang"} diajukan oleh ${detail.jumlahPelapor} warga untuk ditindaklanjuti.`}
              </p>
            </div>
          </section>

          {/* Konteks Status Saat Ini (card bersih tanpa border sabit) */}
          <section
            aria-label="Status penanganan saat ini"
            className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-base font-bold text-fg">
                  Tahap Saat Ini
                </h2>
                <StatusBadgePublik
                  status={detail.status}
                  belumTerverifikasi={detail.belumTerverifikasi}
                />
                {detail.aduanAsal && (
                  <BadgeLaporanUlang
                    kodeAsal={detail.aduanAsal.kode}
                    href={`/aduan/${encodeURIComponent(detail.aduanAsal.kode)}`}
                  />
                )}
              </div>
              <Link
                href="/bantuan#kamus-status"
                className="text-xs font-semibold text-brand hover:underline"
              >
                Arti semua status →
              </Link>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted-strong">
              <span className="font-medium text-fg">{labelStatusSekarang}:</span>{" "}
              {penjelasanTahapStatus(detail.status, detail.opd?.nama)}
            </p>
          </section>

          {detail.fotoSesudahUrl && (
            <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-bold text-fg">
                  Dokumentasi Sebelum &amp; Sesudah Perbaikan
                </h2>
                {detail.skorAi !== null && (
                  <Badge tone="dikerjakan">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Keyakinan AI {detail.skorAi}%</span>
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted-strong">
                    Foto Laporan Awal (Sebelum)
                  </p>
                  <FotoPublikKartu
                    src={detail.fotoSebelumUrl}
                    alt={`Foto kerusakan awal ${detail.kategoriNama}`}
                    pesanKosong="Foto laporan awal belum tersedia"
                    galeri={galeriFoto}
                    indeksAwal={0}
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted-strong">
                    Foto Bukti Perbaikan (Sesudah)
                  </p>
                  <FotoPublikKartu
                    src={detail.fotoSesudahUrl}
                    alt={`Foto hasil perbaikan ${detail.kategoriNama}`}
                    pesanKosong="Bukti perbaikan belum tersedia"
                    galeri={galeriFoto}
                    indeksAwal={detail.fotoSebelumUrl ? 1 : 0}
                  />
                </div>
              </div>

              <p className="rounded-control border border-border bg-subtle px-3.5 py-2.5 text-xs leading-relaxed text-fg-muted-strong">
                <strong className="text-fg">[Sistem]</strong> Foto diambil dari
                kamera lapangan dalam radius lokasi aduan ·{" "}
                <strong className="text-fg">[AI]</strong> AI menilai apakah
                perbaikan terlihat, bukan menjamin keaslian foto.
              </p>
            </section>
          )}

          <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <h2 className="text-lg font-bold text-fg">Timeline Aduan</h2>
              <span className="text-xs font-medium text-fg-muted">
                Terbaru di atas
              </span>
            </div>
            <TimelineStatusPenanganan
              peran="publik"
              riwayat={detail.timeline}
              tampilkanPeran={false}
            />
          </section>

          {tampilkanPenilaian && (
            <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-3">
              <h2 className="text-lg font-bold text-fg">
                Ringkasan Penilaian Warga
              </h2>
              {totalTanggapan === 0 ? (
                <p className="rounded-card border border-border bg-subtle p-4 text-sm text-fg-muted-strong">
                  Belum ada tanggapan penilaian dari warga untuk aduan ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-card border border-border bg-page p-3.5">
                    <p className="text-xs text-fg-muted-strong">
                      Rata-rata Kepuasan
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-lg font-bold text-fg tabular-nums">
                      <Star
                        className="h-4 w-4 fill-oranye text-oranye"
                        aria-hidden="true"
                      />
                      <span>
                        {detail.ringkasanTanggapan.rataBintang !== null
                          ? `${detail.ringkasanTanggapan.rataBintang} / 5`
                          : "—"}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-card border border-border bg-page p-3.5">
                    <p className="text-xs text-fg-muted-strong">
                      Menilai Sudah Beres
                    </p>
                    <p className="mt-1 text-lg font-bold text-status-sukses-fg tabular-nums">
                      {detail.ringkasanTanggapan.beres}
                    </p>
                  </div>
                  <div className="rounded-card border border-border bg-page p-3.5">
                    <p className="text-xs text-fg-muted-strong">
                      Menilai Belum Beres
                    </p>
                    <p className="mt-1 text-lg font-bold text-status-bahaya-fg tabular-nums">
                      {detail.ringkasanTanggapan.belumBeres}
                    </p>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Kolom Kanan (5 kolom, sticky di desktop): Peta Lokasi, Rincian Aduan, Tautan Terkait, Partisipasi */}
        <div className="space-y-5 lg:sticky lg:top-24 lg:col-span-5">
          <PetaDetailLokasi
            kode={detail.kode}
            alamat={detail.alamat ?? "Kota Semarang"}
            lat={detail.titik.lat}
            lng={detail.titik.lng}
            lokasiPenting={lokasiPeta}
            tautanPetaSebaran={`/peta?kode=${encodeURIComponent(detail.kode)}`}
          />

          <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-fg">Rincian Aduan</h2>
              <SalinKode kode={detail.kode} />
            </div>
            <dl className="divide-y divide-border text-sm">
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted-strong">Status</dt>
                <dd>
                  <StatusBadgePublik
                    status={detail.status}
                    belumTerverifikasi={detail.belumTerverifikasi}
                  />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted-strong">Prioritas</dt>
                <dd>
                  <BadgeTingkatPrioritas
                    tingkat={detail.tingkat}
                    skor={detail.skorPrioritas}
                  />
                </dd>
              </div>
              {detail.faktorSkor && (
                <div className="py-2.5">
                  <RincianSkorPrioritas faktor={detail.faktorSkor} skor={detail.skorPrioritas} />
                </div>
              )}
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted-strong">Tingkat Keparahan</dt>
                <dd className="font-semibold text-fg tabular-nums">
                  {detail.keparahan} / 5
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted-strong">Kategori</dt>
                <dd className="text-right font-semibold text-fg">
                  {detail.kategoriNama}
                </dd>
              </div>
              {rapikanJenisPetugas(detail.jenisKerusakan) && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-fg-muted-strong">Jenis kerusakan</dt>
                  <dd className="text-right font-semibold text-fg">{rapikanJenisPetugas(detail.jenisKerusakan)}</dd>
                </div>
              )}
              <div className="flex items-start justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-fg-muted-strong">
                  Dinas Penanggung Jawab
                </dt>
                <dd className="text-right font-semibold text-fg">
                  {detail.opd
                    ? `${detail.opd.singkatan} — ${detail.opd.nama}`
                    : "Menunggu disposisi admin"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted-strong">Jumlah Pelapor</dt>
                <dd className="font-semibold text-fg tabular-nums">
                  {detail.jumlahPelapor} warga
                </dd>
              </div>
              {patokan && (
                <div className="flex items-start justify-between gap-4 py-2.5">
                  <dt className="shrink-0 text-fg-muted-strong">
                    Patokan Terdekat
                  </dt>
                  <dd className="text-right font-medium text-fg">
                    {patokan.l.nama}{" "}
                    <span className="text-xs text-fg-muted tabular-nums">
                      (~{Math.round(patokan.jarak)} m)
                    </span>
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted-strong">Masuk Sistem</dt>
                <dd className="text-right font-medium text-fg tabular-nums">
                  {FORMAT_WAKTU.format(detail.dibuatPada)} WIB
                </dd>
              </div>
            </dl>
          </section>

          {(detail.aduanAsal || detail.laporanUlang.length > 0) && (
            <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
              <h2 className="text-base font-bold text-fg">
                Tautan Laporan Terkait
              </h2>

              {detail.aduanAsal && (
                <div className="rounded-card border border-border bg-subtle p-3.5 space-y-1.5">
                  <p className="text-xs font-medium text-fg-muted-strong">
                    Laporan ulang dari aduan sebelumnya:
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/aduan/${encodeURIComponent(detail.aduanAsal.kode)}`}
                      className="text-sm font-semibold text-brand hover:underline tabular-nums"
                    >
                      #{detail.aduanAsal.kode}
                    </Link>
                    <StatusBadge status={detail.aduanAsal.status} />
                  </div>
                </div>
              )}

              {detail.laporanUlang.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-fg-muted-strong">
                    Dilaporkan ulang oleh warga ({detail.laporanUlang.length}):
                  </p>
                  <ul className="divide-y divide-border rounded-card border border-border">
                    {detail.laporanUlang.map((u) => (
                      <li
                        key={u.kode}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                      >
                        <Link
                          href={`/aduan/${encodeURIComponent(u.kode)}`}
                          className="font-semibold text-brand hover:underline tabular-nums"
                        >
                          #{u.kode}
                        </Link>
                        <StatusBadge status={u.status} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          <section className="rounded-large border border-border bg-subtle/80 p-5 shadow-card space-y-3">
            <h2 className="text-sm sm:text-base font-bold text-fg">
              Mengalami kerusakan serupa di lokasi ini?
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-fg-muted-strong">
              Masuk sebagai warga untuk ikut mendukung laporan ini agar skor
              prioritas meningkat atau melaporkan kondisi baru di sekitar Anda.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href="/masuk"
                className="inline-flex h-10 flex-1 items-center justify-center rounded-control bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
              >
                Masuk untuk Dukung / Lapor
              </Link>
              <Link
                href={`/peta?kode=${encodeURIComponent(detail.kode)}`}
                className="inline-flex h-10 items-center justify-center rounded-control border border-border bg-card px-3.5 text-xs sm:text-sm font-semibold text-fg transition-colors hover:bg-subtle"
              >
                Buka Peta
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function KerangkaDetailAduanPublik() {
  return (
    <div
      className="wadah space-y-6 py-8"
      aria-busy="true"
      aria-label="Memuat detail aduan publik"
    >
      <Skeleton className="h-20 rounded-card" />
      <Skeleton className="h-24 rounded-large" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="h-[420px] rounded-large lg:col-span-7" />
        <Skeleton className="h-[420px] rounded-large lg:col-span-5" />
      </div>
    </div>
  );
}

export default function HalamanDetailAduanPublik({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  return (
    <Suspense fallback={<KerangkaDetailAduanPublik />}>
      <KontenDetailAduanPublik params={params} />
    </Suspense>
  );
}
