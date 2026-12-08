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
import type { StatusAduan } from "@/domain/status";
import { STATUS_TAMPILAN } from "@/lib/status-tampilan";
import { getAduanPublik } from "@/server/dal/publik";
import { Badge, Skeleton, StatusBadge } from "@/components/ui";
import {
  BadgeTingkatPrioritas,
  FotoPublikKartu,
  StatusBadgePublik,
} from "@/components/publik";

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

function labelStatusTimeline(ke: StatusAduan): string {
  if (ke === "menunggu_verifikasi") return "Belum Terverifikasi";
  return STATUS_TAMPILAN[ke].label;
}

async function KontenDetailAduanPublik({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const bersih = decodeURIComponent(kode).trim();
  const detail = await getAduanPublik(bersih);
  if (!detail) notFound();

  const timelineTerbaru = [...detail.timeline].reverse();
  const totalTanggapan =
    detail.ringkasanTanggapan.beres + detail.ringkasanTanggapan.belumBeres;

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

      {/* Navigasi Kembali */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Link
            href="/aduan"
            className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Semua Aduan Publik</span>
          </Link>
          <span className="text-fg-muted" aria-hidden="true">
            ·
          </span>
          <Link href="/peta" className="font-medium text-fg-muted-strong hover:text-brand hover:underline">
            Kembali ke Peta
          </Link>
        </div>

        <Link
          href={`/peta?kode=${encodeURIComponent(detail.kode)}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-card px-3.5 text-xs font-semibold text-brand hover:border-selection-border hover:bg-subtle"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Lihat Titik di Peta</span>
        </Link>
      </div>

      {/* Ringkasan Utama */}
      <section className="rounded-large border border-border bg-card p-5 sm:p-7 shadow-card space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <p className="text-xs sm:text-sm font-semibold tabular-nums text-fg-muted-strong">
              #{detail.kode}
            </p>
            <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-fg leading-tight">
              {detail.kategoriNama}
            </h1>
            <p className="flex items-center gap-1.5 text-sm sm:text-base text-fg-muted-strong">
              <MapPin className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
              <span>{detail.alamat ?? "Kota Semarang"}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadgePublik
              status={detail.status}
              belumTerverifikasi={detail.belumTerverifikasi}
            />
            <BadgeTingkatPrioritas
              tingkat={detail.tingkat}
              skor={detail.skorPrioritas}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-card border border-border bg-subtle p-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-fg-muted-strong">Pelapor</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-fg tabular-nums">
              <Users className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>{detail.jumlahPelapor} warga</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-fg-muted-strong">Tingkat Keparahan</p>
            <p className="mt-1 text-sm font-semibold text-fg tabular-nums">
              {detail.keparahan} / 5
            </p>
          </div>
          <div>
            <p className="text-xs text-fg-muted-strong">Dinas Terkait (OPD)</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-fg">
              <Building2 className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
              <span className="truncate">
                {detail.opd ? `${detail.opd.singkatan} — ${detail.opd.nama}` : "Belum didisposisikan"}
              </span>
            </p>
          </div>
          <div>
            <p className="text-xs text-fg-muted-strong">Masuk Sistem</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-fg tabular-nums">
              <CalendarClock className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
              <span>{FORMAT_WAKTU.format(detail.dibuatPada)} WIB</span>
            </p>
          </div>
        </div>

        {detail.deskripsi && (
          <div className="space-y-1.5">
            <h2 className="text-sm font-semibold text-fg">Deskripsi Laporan</h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-fg-muted-strong">
              {detail.deskripsi}
            </p>
          </div>
        )}
      </section>

      {/* Grid 2 Kolom: Foto Before-After + Tanggapan | Timeline & Tautan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: Bukti Foto & Tanggapan */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-fg">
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

            <div className="rounded-card border border-border bg-subtle p-3.5 text-xs leading-relaxed text-fg-muted-strong space-y-1">
              <p>
                <strong className="text-fg">[Sistem]</strong> Foto bukti perbaikan wajib diambil langsung dari kamera lapangan pada radius lokasi aduan dengan stempel waktu server.
              </p>
              <p>
                <strong className="text-fg">[AI]</strong> AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto.
              </p>
            </div>
          </section>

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
        </div>

        {/* Kolom Kanan: Timeline & Tautan Aduan */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
            <h2 className="text-lg font-bold text-fg">Riwayat Status Penanganan</h2>
            {timelineTerbaru.length === 0 ? (
              <p className="rounded-card border border-border bg-subtle p-4 text-sm text-fg-muted-strong">
                Belum ada catatan perubahan status lanjutan.
              </p>
            ) : (
              <ol className="space-y-4">
                {timelineTerbaru.map((item, idx) => (
                  <li
                    key={`${item.ke}-${item.dibuatPada.toISOString()}-${idx}`}
                    className="relative flex items-start gap-3 pb-1"
                  >
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-fg">
                        {labelStatusTimeline(item.ke)}
                      </p>
                      <p className="text-xs text-fg-muted tabular-nums">
                        {FORMAT_WAKTU.format(item.dibuatPada)} WIB
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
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
      <Skeleton className="h-44 rounded-large" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="h-80 rounded-large lg:col-span-7" />
        <Skeleton className="h-80 rounded-large lg:col-span-5" />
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
