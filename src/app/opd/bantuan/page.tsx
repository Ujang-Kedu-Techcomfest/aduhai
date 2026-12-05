import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { cn } from "@/lib/cn";
import { requireRole } from "@/server/auth";
import { HalamanOpd, KELAS_KARTU, KepalaHalaman } from "@/components/opd/halaman-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Bantuan & Panduan Operator | ADUHAI" };

type Topik = { judul: string; tanya: { t: string; j: React.ReactNode }[] };

const TAUTAN = "font-semibold text-brand underline-offset-4 hover:underline";

const TOPIK: Topik[] = [
  {
    judul: "Tugas masuk & penugasan",
    tanya: [
      {
        t: "Apa yang harus dilakukan saat ada Tugas Masuk baru?",
        j: (
          <>
            Buka{" "}
            <Link href="/opd/tugas-masuk" className={TAUTAN}>
              Tugas Masuk
            </Link>
            , periksa foto kerusakan dan catatan admin, lalu klik <strong>Terima &amp; tugaskan</strong> untuk memilih petugas lapangan. Sistem memberi saran otomatis berdasarkan kesamaan wilayah kecamatan dan beban kerja aktif.
          </>
        ),
      },
      {
        t: "Bagaimana jika aduan bukan wewenang OPD kami?",
        j: "Klik tombol “Kembalikan Disposisi” pada kartu Tugas Masuk sebelum menerimanya. Isi alasan pengembalian (wajib) dan pilih saran OPD yang tepat bila diketahui. Jam batas waktu OPD Anda langsung berhenti sejak dikembalikan.",
      },
      {
        t: "Bisakah mengganti petugas setelah tugas sedang dikerjakan?",
        j: "Bisa. Buka Detail Tugas lalu klik tombol “Ganti” pada kartu Petugas lapangan selama status masih Dikerjakan atau Foto Ulang.",
      },
    ],
  },
  {
    judul: "Bukti perbaikan & tindak lanjut",
    tanya: [
      {
        t: "Mengapa operator tidak bisa mengunggah foto bukti dari komputer?",
        j: "Demi akuntabilitas, foto bukti perbaikan wajib dipotret langsung menggunakan kamera HP oleh petugas lapangan di lokasi (radius GPS ≤ 30 m dan tercatat waktu server). Operator memantau hasil pemeriksaannya di Detail Tugas.",
      },
      {
        t: "Kapan aduan masuk ke menu Perlu Tindak Lanjut?",
        j: (
          <>
            Saat AI ragu dan Admin Kota meminta pengambilan foto ulang, atau saat petugas lapangan melaporkan kendala. Buka{" "}
            <Link href="/opd/tindak-lanjut" className={TAUTAN}>
              Perlu Tindak Lanjut
            </Link>{" "}
            untuk menugaskan ulang pengambilan foto bukti sesuai catatan admin.
          </>
        ),
      },
      {
        t: "Bagaimana cara mengajukan perpanjangan batas waktu?",
        j: "Pada halaman Detail Tugas yang sedang dikerjakan, klik “Ajukan Perpanjangan”, pilih tambahan hari (1–7 hari) beserta alasan dan penjelasan. Selama menunggu persetujuan admin, batas waktu lama tetap berlaku.",
      },
    ],
  },
  {
    judul: "Peta tugas & tim petugas",
    tanya: [
      {
        t: "Bagaimana merencanakan rute harian petugas?",
        j: (
          <>
            Gunakan{" "}
            <Link href="/opd/peta" className={TAUTAN}>
              Peta Tugas
            </Link>
            . Sistem menyusun usulan rute terpendek dari kantor dinas melewati titik-titik prioritas tertinggi, dan Anda dapat langsung membukanya di Google Maps.
          </>
        ),
      },
      {
        t: "Mengapa petugas tidak bisa dinonaktifkan?",
        j: (
          <>
            Petugas yang masih memegang tugas aktif tidak dapat dinonaktifkan agar tidak ada aduan terlantar. Alihkan dulu seluruh tugas aktifnya ke petugas lain lewat Detail Tugas, baru nonaktifkan di{" "}
            <Link href="/opd/tim" className={TAUTAN}>
              Tim Petugas
            </Link>
            .
          </>
        ),
      },
    ],
  },
  {
    judul: "Kinerja OPD & riwayat",
    tanya: [
      {
        t: "Bagaimana peringkat dan metrik Kinerja OPD dihitung?",
        j: (
          <>
            Seluruh metrik di{" "}
            <Link href="/opd/kinerja" className={TAUTAN}>
              Kinerja OPD
            </Link>{" "}
            dihitung otomatis dari jejak audit: rata-rata waktu respons (disposisi → diterima), % lolos verifikasi bukti pertama, rata-rata kepuasan warga (★), serta jumlah laporan ulang. Angka ini sama persis dengan papan transparansi publik.
          </>
        ),
      },
      {
        t: "Apa itu Laporan ulang?",
        j: "Aduan berstatus Selesai yang dalam masa tanggapan 14 hari dinilai warga “belum beres” lalu dilaporkan kembali di titik yang sama. Pastikan perbaikan memakai material sesuai standar agar tidak menimbulkan laporan ulang.",
      },
    ],
  },
];

async function Isi() {
  await connection();
  await requireRole("operator");

  return (
    <HalamanOpd>
      <KepalaHalaman
        judul="Bantuan & Panduan"
        deskripsi="Panduan singkat operasional harian untuk Operator OPD."
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {TOPIK.map((topik) => (
          <section key={topik.judul} className={cn(KELAS_KARTU, "px-5 py-4")}>
            <h2 className="mb-1 text-[16px] font-semibold text-fg">{topik.judul}</h2>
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
      <p className="text-[13px] text-fg-muted">
        Butuh bantuan akun atau penyesuaian kategori kewenangan OPD? Hubungi Admin Kota (Diskominfo Kota Semarang).
      </p>
    </HalamanOpd>
  );
}

export default function HalamanBantuanOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-72" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-64 rounded-card" />
            <Skeleton className="h-64 rounded-card" />
          </div>
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
