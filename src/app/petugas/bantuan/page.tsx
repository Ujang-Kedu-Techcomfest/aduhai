import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { AppBarHp } from "@/components/petugas/halaman-petugas";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Bantuan & Panduan Petugas | ADUHAI" };

type Topik = { judul: string; tanya: { t: string; j: React.ReactNode }[] };

const TAUTAN = "font-semibold text-brand underline-offset-4 hover:underline";

const TOPIK: Topik[] = [
  {
    judul: "Syarat foto bukti perbaikan",
    tanya: [
      {
        t: "Mengapa foto bukti tidak bisa dipilih dari galeri atau diunggah lewat laptop?",
        j: "Demi keaslian jejak audit publik, ADUHAI mewajibkan bukti perbaikan dipotret langsung dari kamera HP di titik aduan. Sistem memeriksa perangkat HP, akurasi GPS, jarak ≤ 30 meter dari titik laporan, serta waktu server.",
      },
      {
        t: "Bagaimana agar foto bukti langsung lolos pemeriksaan pertama?",
        j: "Pastikan sinyal GPS terkunci akurat (indikator hijau di atas layar kamera), berdiri ≤ 30 meter dari titik aduan, dan samakan arah/sudut pemotretan dengan panduan foto sebelum yang tampil di tengah layar kamera.",
      },
      {
        t: "Apa perbedaan label [Sistem] dan [AI] pada hasil pemeriksaan?",
        j: "Label [Sistem] memeriksa fakta teknis (kamera langsung, jarak GPS, waktu server). Label [AI] hanya menilai apakah perbaikan fisik terlihat dibandingkan foto warga—bukan menjamin keaslian foto. Bila AI ragu, bukti diteruskan ke Admin Kota untuk ditinjau.",
      },
    ],
  },
  {
    judul: "Tugas harian & laporan pendukung",
    tanya: [
      {
        t: "Tugas mana yang harus dikerjakan lebih dulu?",
        j: (
          <>
            Kerjakan dari urutan teratas di{" "}
            <Link href="/petugas" className={TAUTAN}>
              Beranda
            </Link>{" "}
            atau{" "}
            <Link href="/petugas/tugas" className={TAUTAN}>
              Tugas Saya
            </Link>
            . Daftar sudah diurutkan otomatis dari skor prioritas tertinggi (Kritis → Tinggi → Sedang → Rendah) dan sisa hari paling mendesak.
          </>
        ),
      },
      {
        t: "Mengapa ada beberapa Laporan pendukung di satu tugas?",
        j: "Laporan warga dalam radius 20 meter untuk kerusakan sejenis digabung menjadi satu aduan. Ketuk “Lihat” pada kartu Laporan pendukung agar titik lubang atau kerusakan di sekitarnya ikut tertangani dalam satu kali perbaikan.",
      },
    ],
  },
  {
    judul: "Foto ulang & kendala lapangan",
    tanya: [
      {
        t: "Apa yang harus dilakukan jika tugas masuk ke Foto Ulang?",
        j: (
          <>
            Buka{" "}
            <Link href="/petugas/tindak-lanjut" className={TAUTAN}>
              Tindak Lanjut
            </Link>
            , baca catatan dari Admin Kota (misalnya sudut foto terlalu jauh atau tertutup kendaraan), lalu ketuk <strong>Foto Ulang</strong> di lokasi yang sama sebelum batas waktu habis.
          </>
        ),
      },
      {
        t: "Bagaimana jika pengerjaan tertunda karena cuaca atau menunggu material?",
        j: "Buka halaman Detail Tugas lalu ketuk “Laporkan kendala ke operator”. Pilih alasan, usulan tambahan waktu (+1/+3/+7 hari bila perlu), dan catatan. Operator OPD Anda akan menindaklanjuti atau mengajukan perpanjangan resmi ke Admin Kota.",
      },
    ],
  },
  {
    judul: "Peta rute & penilaian warga",
    tanya: [
      {
        t: "Bagaimana cara melihat tugas terdekat dari posisi saya?",
        j: (
          <>
            Buka{" "}
            <Link href="/petugas/peta" className={TAUTAN}>
              Peta Tugas
            </Link>{" "}
            di HP lalu ketuk chip <strong>Dekat saya</strong> untuk mengurutkan titik kerusakan berdasarkan jarak GPS Anda saat ini dan langsung membuka navigasi Google Maps.
          </>
        ),
      },
      {
        t: "Kapan tugas dinyatakan Selesai?",
        j: "Status Selesai keluar otomatis begitu foto bukti lolos pemeriksaan Sistem + AI (atau disahkan Admin Kota). Setelah Selesai, warga pelapor memiliki waktu 14 hari untuk memberi penilaian hasil perbaikan.",
      },
    ],
  },
];

async function IsiBantuanPetugas() {
  await connection();
  await requireRole("petugas");

  return (
    <div>
      <AppBarHp judul="Bantuan & Panduan" kembaliHref="/petugas/lainnya" />

      <div className="space-y-5 px-4 pt-4 lg:space-y-6 lg:px-0 lg:pt-0">
        <div className="hidden lg:block">
          <h1 className="text-[28px] font-bold tracking-tight text-fg">Bantuan &amp; Panduan</h1>
          <p className="mt-1 text-[14px] text-fg-muted">
            Panduan singkat pengerjaan lapangan dan pengambilan foto bukti untuk Petugas Lapangan.
          </p>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
          {TOPIK.map((topik) => (
            <section
              key={topik.judul}
              className="rounded-card border border-border bg-card px-4 py-4 shadow-card lg:px-5"
            >
              <h2 className="mb-1 text-[15.5px] font-bold text-fg">{topik.judul}</h2>
              <div className="divide-y divide-border">
                {topik.tanya.map((q) => (
                  <details key={q.t} className="group py-3">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-medium text-fg [&::-webkit-details-marker]:hidden">
                      {q.t}
                      <span
                        aria-hidden="true"
                        className="text-[18px] leading-none text-fg-muted transition-transform duration-[var(--duration-cepat)] group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-fg-muted-strong">{q.j}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>

        <p className="text-[12.5px] text-fg-muted">
          Kendala akun atau perubahan wilayah kerja? Hubungi Operator OPD dinas Anda.
        </p>
      </div>
    </div>
  );
}

export default function HalamanBantuanPetugas() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 px-4 py-4 lg:px-0">
          <Skeleton className="h-14 w-64 rounded-card" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-60 rounded-card" />
            <Skeleton className="h-60 rounded-card" />
          </div>
        </div>
      }
    >
      <IsiBantuanPetugas />
    </Suspense>
  );
}
