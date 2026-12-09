import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  Lock,
  MapPin,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import { getAduanPublik } from "@/server/dal/publik";
import { Badge, Skeleton, StatusBadge } from "@/components/ui";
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

async function KontenDetailAduanPublik({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const bersih = decodeURIComponent(kode).trim();
  const detail = await getAduanPublik(bersih);
  if (!detail) notFound();

  const totalTanggapan =
    detail.ringkasanTanggapan.beres + detail.ringkasanTanggapan.belumBeres;
  const tampilkanPenilaian =
    totalTanggapan > 0 ||
    detail.status === "selesai" ||
    detail.status === "selesai_terverifikasi";

  return (
    <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
      {/* Banner Akses Tamu */}
      <section
        aria-label="Informasi akses tamu"
        className="flex flex-col gap-4 rounded-card border border-oranye/45 bg-attention-bg px-4 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-6"
      >
        <div className="flex items-start gap-3.5 sm:items-center">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-white/80 text-fg ring-1 ring-black/10">
            <Lock className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-semibold text-fg">
              Akses Tamu (hanya baca)
            </h2>
            <p className="text-sm sm:text-[15px] text-fg/90">
              Identitas pelapor disamarkan otomatis. Masuk untuk mendukung laporan ini atau mengirim laporan baru.
            </p>
          </div>
        </div>

        <Link
          href="/masuk"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-control bg-oranye px-5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-oranye-strong"
        >
          Masuk untuk Melapor
        </Link>
      </section>

      {/* Header Aduan (selaras dengan Detail Warga) */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          <Link
            href="/aduan"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Daftar Aduan</span>
          </Link>

          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <span className="rounded bg-subtle px-2.5 py-0.5 text-[13px] font-semibold tracking-wide text-brand tabular-nums">
              #{detail.kode}
            </span>
            <StatusBadgePublik
              status={detail.status}
              belumTerverifikasi={detail.belumTerverifikasi}
            />
            <BadgeTingkatPrioritas
              tingkat={detail.tingkat}
              skor={detail.skorPrioritas}
            />
            <span className="text-[13px] font-medium text-fg-muted-strong tabular-nums">
              Masuk: {FORMAT_WAKTU.format(detail.dibuatPada)} WIB
            </span>
          </div>

          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-fg leading-tight">
            {detail.kategoriNama}
          </h1>
          <p className="flex items-center gap-1.5 text-sm text-fg-muted-strong">
            <MapPin className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
            <span>{detail.alamat ?? "Kota Semarang"}</span>
          </p>
        </div>
      </div>

      {/* Grid 2 Kolom Seimbang (selaras dengan Detail Warga) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Kolom Kiri (7 kolom): Foto + Deskripsi, Before-After (bila ada), Timeline, Penilaian */}
        <div className="space-y-6 lg:col-span-7">
          <section className="overflow-hidden rounded-large border border-border bg-card shadow-card">
            <div className="p-4 sm:p-5">
              <FotoPublikKartu
                src={detail.fotoSebelumUrl}
                alt={`Foto kerusakan ${detail.kategoriNama}`}
                pesanKosong="Foto laporan belum tersedia"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-border px-5 py-4 sm:grid-cols-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-fg-muted-strong">
                  Kategori Infrastruktur
                </span>
                <span className="text-sm sm:text-base font-semibold text-fg">
                  {detail.kategoriNama}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-fg-muted-strong">
                  Dinas Terkait (OPD)
                </span>
                <span className="text-sm sm:text-base font-semibold text-fg">
                  {detail.opd
                    ? `${detail.opd.singkatan} — ${detail.opd.nama}`
                    : "Belum didisposisikan"}
                </span>
              </div>
            </div>

            {detail.deskripsi && (
              <div className="space-y-1.5 border-t border-border p-5">
                <h2 className="text-base font-bold text-fg">
                  Deskripsi Laporan
                </h2>
                <p className="text-sm sm:text-[15px] leading-relaxed text-fg-muted-strong">
                  {detail.deskripsi}
                </p>
              </div>
            )}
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
                  />
                </div>
              </div>

              <p className="rounded-control border border-border bg-subtle px-3.5 py-2.5 text-xs leading-relaxed text-fg-muted-strong">
                <strong className="text-fg">[Sistem]</strong> Foto diambil dari kamera lapangan dalam radius lokasi aduan ·{" "}
                <strong className="text-fg">[AI]</strong> AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto.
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
              riwayat={detail.timeline}
              tampilkanPeran={false}
            />
          </section>

          {tampilkanPenilaian && (
            <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-3">
              <h2 className="text-lg font-bold text-fg">Ringkasan Penilaian Warga</h2>
              {totalTanggapan === 0 ? (
                <p className="rounded-card border border-border bg-subtle p-4 text-sm text-fg-muted-strong">
                  Belum ada tanggapan penilaian dari warga untuk aduan ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-card border border-border bg-page p-3.5">
                    <p className="text-xs text-fg-muted-strong">Rata-rata Kepuasan</p>
                    <p className="mt-1 flex items-center gap-1.5 text-lg font-bold text-fg tabular-nums">
                      <Star className="h-4 w-4 fill-oranye text-oranye" aria-hidden="true" />
                      <span>
                        {detail.ringkasanTanggapan.rataBintang !== null
                          ? `${detail.ringkasanTanggapan.rataBintang} / 5`
                          : "—"}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-card border border-border bg-page p-3.5">
                    <p className="text-xs text-fg-muted-strong">Menilai Sudah Beres</p>
                    <p className="mt-1 text-lg font-bold text-status-sukses-fg tabular-nums">
                      {detail.ringkasanTanggapan.beres}
                    </p>
                  </div>
                  <div className="rounded-card border border-border bg-page p-3.5">
                    <p className="text-xs text-fg-muted-strong">Menilai Belum Beres</p>
                    <p className="mt-1 text-lg font-bold text-status-bahaya-fg tabular-nums">
                      {detail.ringkasanTanggapan.belumBeres}
                    </p>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Kolom Kanan (5 kolom): Peta Lokasi, Ringkasan Informasi, Tautan Terkait */}
        <div className="space-y-6 lg:col-span-5">
          <PetaDetailLokasi
            kode={detail.kode}
            alamat={detail.alamat ?? "Kota Semarang"}
            lat={detail.titik.lat}
            lng={detail.titik.lng}
            tautanPetaSebaran={`/peta?kode=${encodeURIComponent(detail.kode)}`}
          />

          <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-3.5">
            <h2 className="text-base font-bold text-fg">Ringkasan Informasi</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-card border border-border bg-page p-3">
                <p className="text-xs text-fg-muted-strong">Pelapor</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-fg tabular-nums">
                  <Users className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
                  <span>{detail.jumlahPelapor} warga</span>
                </p>
              </div>
              <div className="rounded-card border border-border bg-page p-3">
                <p className="text-xs text-fg-muted-strong">Tingkat Keparahan</p>
                <p className="mt-1 text-sm font-semibold text-fg tabular-nums">
                  {detail.keparahan} / 5
                </p>
              </div>
              <div className="col-span-2 rounded-card border border-border bg-page p-3">
                <p className="text-xs text-fg-muted-strong">Dinas Penanggung Jawab</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-fg">
                  <Building2 className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
                  <span>
                    {detail.opd
                      ? `${detail.opd.singkatan} — ${detail.opd.nama}`
                      : "Belum didisposisikan"}
                  </span>
                </p>
              </div>
              <div className="col-span-2 rounded-card border border-border bg-page p-3">
                <p className="text-xs text-fg-muted-strong">Waktu Masuk Sistem</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-fg tabular-nums">
                  <CalendarClock className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
                  <span>{FORMAT_WAKTU.format(detail.dibuatPada)} WIB</span>
                </p>
              </div>
            </div>
          </section>

          {(detail.aduanAsal || detail.laporanUlang.length > 0) && (
            <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
              <h2 className="text-lg font-bold text-fg">Tautan Laporan Terkait</h2>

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
        </div>
      </div>
    </div>
  );
}

function KerangkaDetailAduanPublik() {
  return (
    <div className="wadah space-y-6 py-8" aria-busy="true" aria-label="Memuat detail aduan publik">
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
