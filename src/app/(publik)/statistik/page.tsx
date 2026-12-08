import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MapPin, ShieldCheck } from "lucide-react";
import { AMBANG_BAWAAN, BOBOT_BAWAAN } from "@/domain/prioritas";
import {
  bacaPengaturanPublik,
  type PengaturanTransparansiPublik,
} from "@/server/dal/pengaturan";
import {
  getJumlahLaporanUlangPublik,
  getStatistikPublik,
  listPeringkatWilayah,
  listTitikRawan,
  type PeringkatWilayah,
  type StatistikPublik,
  type TitikRawan,
} from "@/server/dal/statistik";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Tentang & Statistik — ADUHAI",
  description:
    "Mengenal sistem akuntabilitas ADUHAI serta statistik transparansi penanganan aduan infrastruktur Kota Semarang.",
};

const TAHAPAN_PENANGANAN = [
  {
    nomor: "1",
    judul: "1. Menunggu Cek AI",
    deskripsi:
      "Sistem mencocokkan lokasi, foto, dan deskripsi untuk mengidentifikasi laporan serupa serta menentukan prioritas.",
  },
  {
    nomor: "2",
    judul: "2. Menunggu Verifikasi",
    deskripsi:
      "Admin memeriksa kelengkapan bukti dan memastikan kebenaran informasi laporan.",
  },
  {
    nomor: "3",
    judul: "3. Didisposisikan",
    deskripsi:
      "Aduan yang telah diverifikasi diteruskan kepada dinas terkait untuk ditindaklanjuti.",
  },
  {
    nomor: "4",
    judul: "4. Dalam Pengerjaan",
    deskripsi:
      "Petugas sedang melakukan perbaikan pada infrastruktur yang dilaporkan.",
  },
  {
    nomor: "5",
    judul: "5. Selesai",
    deskripsi:
      "Perbaikan telah dilakukan dan bukti pengerjaan lolos verifikasi sistem dan AI.",
  },
  {
    nomor: "6",
    judul: "6. Selesai Terverifikasi",
    deskripsi:
      "Hasil perbaikan telah dikonfirmasi oleh warga atau melewati batas waktu verifikasi 14 hari.",
  },
] as const;

const PENGATURAN_FALLBACK: PengaturanTransparansiPublik = {
  radiusDuplikatM: 20,
  radiusBuktiM: 30,
  masaTanggapanHari: 14,
  bobot: { ...BOBOT_BAWAAN },
  ambang: { ...AMBANG_BAWAAN },
};

function formatWaktuRespons(jam: number | null): string {
  if (jam === null) return "Belum ada";
  if (jam < 24) {
    return `${jam.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam`;
  }
  const hari = jam / 24;
  return `${hari.toLocaleString("id-ID", { maximumFractionDigits: 1 })} hari`;
}

async function KontenStatistikPublik() {
  let stat: StatistikPublik | null = null;
  let laporanUlang = 0;
  let wilayah: PeringkatWilayah[] = [];
  let rawan: TitikRawan[] = [];
  let pengaturan: PengaturanTransparansiPublik = PENGATURAN_FALLBACK;

  try {
    const [s, u, w, r, p] = await Promise.all([
      getStatistikPublik(),
      getJumlahLaporanUlangPublik(),
      listPeringkatWilayah({ limit: 5 }),
      listTitikRawan({ limit: 5 }),
      bacaPengaturanPublik(),
    ]);
    stat = s;
    laporanUlang = u;
    wilayah = w;
    rawan = r;
    pengaturan = p;
  } catch (e) {
    console.error("[statistik-publik] gagal memuat statistik publik", e);
  }

  const prinsipAduhai = [
    {
      judul: "Penutupan tidak sepihak",
      isi: `Dinas tidak bisa menutup aduan sendiri. Petugas wajib memotret bukti langsung di lokasi (radius ≤ ${pengaturan.radiusBuktiM} m, waktu server) lalu diperiksa kesesuaian sebelum–sesudah oleh sistem dan admin.`,
    },
    {
      judul: `Penggabungan ganda radius ${pengaturan.radiusDuplikatM} m`,
      isi: `Laporan baru pada kategori sama dalam jarak ${pengaturan.radiusDuplikatM} meter otomatis disatukan agar penanganan terpusat dan jumlah pelapor ikut menaikkan skor prioritas.`,
    },
    {
      judul: `Penilaian warga ${pengaturan.masaTanggapanHari} hari & jejak audit`,
      isi: `Setelah aduan Selesai, pelapor memiliki ${pengaturan.masaTanggapanHari} hari untuk menilai hasilnya. Semua perubahan status tercatat permanen pada riwayat tanpa tombol hapus.`,
    },
  ];

  const faktorPrioritas = [
    { label: "Tingkat keparahan (1–5)", bobot: `${pengaturan.bobot.keparahan}%` },
    {
      label: "Dekat lokasi penting (sekolah, RS, jalan utama)",
      bobot: `${pengaturan.bobot.lokasiPenting}%`,
    },
    { label: "Jumlah pelapor yang mengalami", bobot: `${pengaturan.bobot.pelapor}%` },
    { label: "Umur aduan sejak masuk", bobot: `${pengaturan.bobot.umur}%` },
  ];

  const totalMasuk = stat ? stat.totalLaporan.toLocaleString("id-ID") : "—";
  const subTotalMasuk =
    stat && stat.persenTerverifikasi !== null
      ? `${stat.persenTerverifikasi.toLocaleString("id-ID")}% Selesai Terverifikasi`
      : "Dipantau secara terbuka";

  const duplikat = stat ? stat.laporanDigabung.toLocaleString("id-ID") : "—";
  const waktuRespons = stat ? formatWaktuRespons(stat.responsJam) : "—";
  const ulangText = stat
    ? `${laporanUlang.toLocaleString("id-ID")} Laporan`
    : "—";

  const kartuStatistik = [
    {
      judul: "Total Laporan Masuk",
      angka: totalMasuk,
      subjudul: subTotalMasuk,
    },
    {
      judul: "Aduan Terindikasi Duplikat",
      angka: duplikat,
      subjudul: "Laporan digabung otomatis",
    },
    {
      judul: "Rata-rata Waktu Respons",
      angka: waktuRespons,
      subjudul: "Dinas Terkait",
    },
    {
      judul: "Laporan Ulang",
      angka: ulangText,
      subjudul: "Warga menilai belum beres",
    },
  ];

  const maksAduanWilayah =
    wilayah.length > 0 ? Math.max(...wilayah.map((w) => w.jumlah), 1) : 1;

  return (
    <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
      {/* Header Judul */}
      <div className="space-y-1.5">
        <h1 className="text-[28px] sm:text-[36px] font-bold tracking-tight text-fg leading-tight">
          Transparansi Penanganan Aduan Infrastruktur
        </h1>
        <p className="w-full text-sm sm:text-[17px] text-fg-muted-strong">
          ADUHAI (Aduan &amp; Hasil Analisis Infrastruktur) mengawal laporan
          kerusakan jalan, trotoar, halte, drainase, dan penerangan jalan di Kota
          Semarang hingga terbukti tuntas.
        </p>
      </div>

      {/* 4 Kartu KPI Utama */}
      <section
        aria-label="Ringkasan statistik penanganan aduan"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {kartuStatistik.map((item) => (
          <article
            key={item.judul}
            className="flex flex-col items-center justify-between rounded-card border border-border bg-card px-5 py-6 text-center shadow-card"
          >
            <h2 className="text-sm sm:text-base font-semibold text-fg">
              {item.judul}
            </h2>
            <p className="my-3 text-3xl sm:text-[36px] font-bold tracking-tight text-fg leading-tight tabular-nums">
              {item.angka}
            </p>
            <p className="text-xs sm:text-sm font-medium text-oranye-strong">
              {item.subjudul}
            </p>
          </article>
        ))}
      </section>

      {/* Tahapan Penanganan Aduan */}
      <section
        aria-labelledby="judul-tahapan-aduan"
        className="rounded-large border border-border bg-card p-5 sm:p-8 shadow-card space-y-6"
      >
        <h2
          id="judul-tahapan-aduan"
          className="text-xl sm:text-2xl font-bold tracking-tight text-fg"
        >
          Tahapan Penanganan Aduan
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TAHAPAN_PENANGANAN.map((tahap) => (
            <article
              key={tahap.nomor}
              className="flex flex-col rounded-card border border-border bg-subtle p-5"
            >
              <h3 className="text-base sm:text-[17px] font-semibold text-oranye-strong">
                {tahap.judul}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-fg-muted-strong">
                {tahap.deskripsi}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Sebaran Wilayah & Titik Rawan (selalu 2 kolom simetris) */}
      <section
        aria-label="Sebaran wilayah dan titik rawan"
        className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2"
      >
        <div className="flex flex-col justify-between rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-fg">
                Kecamatan Teraktif (12 Bulan Terakhir)
              </h2>
              <span className="text-xs font-medium text-fg-muted">
                Data publik teragregasi
              </span>
            </div>

            {wilayah.length > 0 ? (
              <ul className="divide-y divide-border">
                {wilayah.map((w) => {
                  const persen = Math.max(
                    8,
                    Math.round((w.jumlah / maksAduanWilayah) * 100),
                  );
                  return (
                    <li key={w.kecamatanNama} className="space-y-1.5 py-3 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-fg">
                            {w.kecamatanNama}
                          </p>
                          <p className="text-xs text-fg-muted">
                            Dominan: {w.kategoriNama}
                          </p>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <p className="font-semibold text-fg">
                            {w.jumlah} aduan
                          </p>
                          <p className="text-xs text-fg-muted">
                            {w.aktif} masih diproses
                          </p>
                        </div>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${persen}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-card border border-border bg-subtle p-4 text-sm text-fg-muted-strong">
                Belum ada data kecamatan dalam 12 bulan terakhir.
              </p>
            )}
          </div>

          <p className="border-t border-border pt-3 text-xs text-fg-muted">
            Identitas pelapor dan foto pribadi disamarkan otomatis sebelum
            ditampilkan ke papan publik.
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-fg">
                Klaster Titik Rawan (≥ 3 Aduan / 50 m)
              </h2>
              <Link
                href="/peta"
                className="text-xs font-semibold text-brand hover:underline"
              >
                Lihat di peta →
              </Link>
            </div>

            {rawan.length > 0 ? (
              <ul className="divide-y divide-border">
                {rawan.map((r, idx) => (
                  <li
                    key={`${r.kategoriNama}-${r.kecamatanNama ?? idx}`}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <MapPin
                        className="h-4 w-4 shrink-0 text-oranye-strong"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-fg">
                          {r.kategoriNama}
                        </p>
                        <p className="text-xs text-fg-muted">
                          {r.kecamatanNama ?? "Kota Semarang"}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="font-semibold text-fg">
                        {r.jumlahAduan} aduan
                      </p>
                      {r.jumlahUlang > 0 && (
                        <p className="text-xs text-oranye-strong">
                          {r.jumlahUlang} laporan ulang
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-card border border-border bg-subtle p-5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-fg">
                  <MapPin
                    className="h-4 w-4 text-brand"
                    aria-hidden="true"
                  />
                  <span>Belum ada klaster titik rawan terbentuk</span>
                </div>
                <p className="text-sm leading-relaxed text-fg-muted-strong">
                  Sistem spasial mengelompokkan aduan berkategori sama menjadi
                  titik rawan apabila terdapat minimal 3 aduan dalam radius 50
                  meter selama 12 bulan terakhir.
                </p>
              </div>
            )}
          </div>

          <p className="border-t border-border pt-3 text-xs text-fg-muted">
            Titik rawan dihitung ulang otomatis dan dipakai untuk memantau area
            dengan kerusakan berulang.
          </p>
        </div>
      </section>

      {/* Tentang ADUHAI & Akuntabilitas Sistem */}
      <section
        aria-labelledby="judul-tentang-aduhai"
        className="rounded-large border border-border bg-card p-5 sm:p-8 shadow-card space-y-6"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="judul-tentang-aduhai"
              className="text-xl sm:text-2xl font-bold tracking-tight text-fg"
            >
              Tentang ADUHAI &amp; Prinsip Akuntabilitas
            </h2>
            <p className="mt-1 text-sm text-fg-muted-strong">
              Dirancang agar setiap laporan fasilitas umum memiliki bukti
              verifikasi yang dapat diaudit, bukan sekadar ditutup sepihak.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Terbuka &amp; Tanpa Hapus Aduan</span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {prinsipAduhai.map((p) => (
              <div
                key={p.judul}
                className="rounded-card border border-border bg-page p-4"
              >
                <h3 className="text-sm sm:text-[15px] font-semibold text-fg">
                  {p.judul}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-fg-muted-strong">
                  {p.isi}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col justify-between rounded-card border border-border bg-subtle p-5 space-y-4">
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-fg">
                Bobot Skor Prioritas Penanganan (0–100)
              </h3>
              <p className="text-sm leading-relaxed text-fg-muted-strong">
                Urutan penanganan aduan oleh dinas ditentukan secara objektif
                dari empat faktor berikut agar kerusakan mendesak diproses
                terlebih dahulu:
              </p>
              <ul className="divide-y divide-border rounded-control border border-border bg-card px-4">
                {faktorPrioritas.map((f) => (
                  <li
                    key={f.label}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="text-fg">{f.label}</span>
                    <span className="font-semibold tabular-nums text-brand">
                      {f.bobot}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-fg-muted-strong">
              <span>
                Tingkat prioritas: Kritis ≥ {pengaturan.ambang.kritis} · Tinggi ≥{" "}
                {pengaturan.ambang.tinggi} · Sedang ≥ {pengaturan.ambang.sedang}
              </span>
              <Link
                href="/bantuan"
                className="font-semibold text-brand hover:underline"
              >
                Baca panduan lengkap →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Banner Ajakan Melapor */}
      <section
        aria-label="Ajakan melapor kerusakan"
        className="flex flex-col gap-5 rounded-large bg-brand px-6 py-7 text-white shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-8"
      >
        <div className="space-y-1">
          <h2 className="text-xl sm:text-[26px] font-bold tracking-tight">
            Ada Kerusakan Infrastruktur di Sekitarmu?
          </h2>
          <p className="text-sm sm:text-base text-white/85">
            Laporkan kerusakan dan pantau proses penanganannya melalui ADUHAI.
          </p>
        </div>

        <Link
          href="/masuk"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-control bg-oranye px-5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-oranye-strong"
        >
          Masuk / Daftar Sekarang
        </Link>
      </section>
    </div>
  );
}

function KerangkaStatistikPublik() {
  return (
    <div className="wadah space-y-6 py-8" aria-busy="true" aria-label="Memuat statistik publik">
      <div className="space-y-2">
        <Skeleton className="h-10 w-96 max-w-full" />
        <Skeleton className="h-5 w-[520px] max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-44 rounded-card" />
        ))}
      </div>
      <Skeleton className="h-96 w-full rounded-large" />
    </div>
  );
}

export default function HalamanStatistikPublik() {
  return (
    <Suspense fallback={<KerangkaStatistikPublik />}>
      <KontenStatistikPublik />
    </Suspense>
  );
}
