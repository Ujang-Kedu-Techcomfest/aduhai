import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { HalamanAdmin, KELAS_KARTU, KepalaHalaman } from "@/components/admin/halaman-admin";

export const metadata: Metadata = { title: "Bantuan & Panduan | ADUHAI" };

type Topik = { judul: string; tanya: { t: string; j: React.ReactNode }[] };

const TAUTAN = "font-semibold text-brand underline-offset-4 hover:underline";

const TOPIK: Topik[] = [
  {
    judul: "Alur harian",
    tanya: [
      {
        t: "Apa yang sebaiknya dikerjakan lebih dulu?",
        j: (
          <>
            Ikuti kartu sambutan di{" "}
            <Link href="/admin" className={TAUTAN}>
              Dashboard
            </Link>
            : laporan menunggu verifikasi, lalu bukti perlu ditinjau, lalu aduan lewat batas waktu. Di Laporan Masuk, kerjakan dari skor
            prioritas tertinggi.
          </>
        ),
      },
      {
        t: "Bagaimana memverifikasi laporan?",
        j: "Buka Laporan Masuk, periksa foto dan hasil analisis AI (kategori, keparahan), koreksi bila perlu, gabungkan laporan ganda dalam radius penggabungan, lalu disposisikan ke OPD. Target selesai dihitung dari batas waktu kategori (aduan Kritis: setengahnya). Laporan yang tidak layak ditolak dengan alasan; pelapor menerima notifikasi.",
      },
      {
        t: "Apa beda Daftar Aduan per aduan dan per laporan?",
        j: "Satu aduan bisa berisi beberapa laporan warga di titik yang sama (1 utama + pendukung). Mode per laporan menampilkan setiap kiriman warga, termasuk yang digabung atau ditolak.",
      },
    ],
  },
  {
    judul: "Prioritas & batas waktu",
    tanya: [
      {
        t: "Bagaimana skor prioritas dihitung?",
        j: "Skor 0–100 dari empat faktor berbobot: tingkat keparahan (AI, 1–5), dekat lokasi penting, jumlah pelapor, dan umur laporan. Bobot dan ambang Kritis/Tinggi/Sedang diatur di Pengaturan › Prioritas dan langsung berlaku di seluruh aplikasi.",
      },
      {
        t: "Kapan aduan dianggap lewat batas waktu?",
        j: "Saat tanggal target selesai terlewati dan aduan belum selesai. Bila saklar “Jam berhenti saat bukti diperiksa” aktif, aduan yang buktinya sedang dicek tidak dihitung lewat batas.",
      },
      {
        t: "Bagaimana perpanjangan waktu bekerja?",
        j: (
          <>
            OPD mengajukan tambahan hari beserta alasan; Anda menyetujui atau menolak di{" "}
            <Link href="/admin/notifikasi" className={TAUTAN}>
              Notifikasi
            </Link>
            . Jumlah perpanjangan dan total tambahan hari per aduan dibatasi di Pengaturan › Prioritas.
          </>
        ),
      },
    ],
  },
  {
    judul: "Bukti perbaikan",
    tanya: [
      {
        t: "Kapan bukti masuk ke Verifikasi Bukti?",
        j: "Sistem memeriksa lokasi (radius dari titik laporan), foto langsung dari kamera, akurasi GPS, dan waktu server; AI menilai apakah perbaikan terlihat. Bila keyakinan AI di bawah ambang di Pengaturan › Verifikasi, bukti masuk antrean Anda.",
      },
      {
        t: "Apa yang terjadi setelah saya memutuskan?",
        j: "“Sahkan selesai” membuat aduan Selesai dan pelapor diberi tahu (bila saklar notifikasi pelapor aktif). “Minta foto ulang” mengembalikan tugas ke petugas. Catatan keputusan wajib dan tercatat di timeline publik.",
      },
      {
        t: "Bagaimana jika warga menilai belum beres?",
        j: "Selama masa tanggapan, warga yang menilai “belum beres” diarahkan membuat laporan ulang yang tertaut ke aduan lama. Laporan ulang terlihat di Dashboard dan Kinerja OPD.",
      },
    ],
  },
  {
    judul: "Akun & data",
    tanya: [
      {
        t: "Bagaimana menambah OPD atau menonaktifkan petugas?",
        j: (
          <>
            Lewat{" "}
            <Link href="/admin/opd" className={TAUTAN}>
              OPD & Petugas
            </Link>
            . OPD baru langsung mendapat satu akun operator. Petugas ditambahkan oleh operator OPD; admin dapat menonaktifkannya.
          </>
        ),
      },
      {
        t: "Apakah data pribadi warga terlihat publik?",
        j: "Tidak. NIK dan nomor HP disamarkan dan hanya terlihat oleh admin. Di papan publik pelapor selalu tampil tanpa nama.",
      },
      {
        t: "Notifikasi apa saja yang saya terima?",
        j: "Laporan baru atau Kritis, bukti perlu ditinjau, permintaan perpanjangan, aduan lewat batas, dan ringkasan harian. Pilih jenisnya di Pengaturan › Notifikasi.",
      },
    ],
  },
];

/** Bantuan & Panduan admin: ringkasan aturan kerja ADUHAI dalam bentuk tanya-jawab. */
export default function HalamanBantuan() {
  return (
    <HalamanAdmin>
      <KepalaHalaman judul="Bantuan & Panduan" deskripsi="Jawaban singkat untuk pekerjaan admin sehari-hari." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {TOPIK.map((topik) => (
          <section key={topik.judul} className={cn(KELAS_KARTU, "px-5 py-4")}>
            <h2 className="mb-1 text-[16px] font-semibold text-fg">{topik.judul}</h2>
            <div className="divide-y divide-border">
              {topik.tanya.map((q) => (
                <details key={q.t} className="group py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-medium text-fg [&::-webkit-details-marker]:hidden">
                    {q.t}
                    <span aria-hidden="true" className="text-[18px] leading-none text-fg-muted transition-transform duration-[var(--duration-cepat)] group-open:rotate-45">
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
      <p className="text-[13px] text-fg-muted">Masih bingung? Hubungi pengelola sistem Diskominfo Kota Semarang.</p>
    </HalamanAdmin>
  );
}
