"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Camera, PhoneCall, Search, X } from "lucide-react";
import type { StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import { StatusBadge } from "@/components/ui";

interface LangkahAlurWarga {
  nomor: string;
  judul: string;
  oleh: string;
  isi: string;
}

interface TopikBantuanWarga {
  id: string;
  judul: string;
  tanya: Array<{
    t: string;
    j: string;
    tautan?: { label: string; href: string };
  }>;
}

const ATURAN_WARGA: Array<{
  nomor: string;
  warna: string;
  judul: string;
  isi: string;
}> = [
  {
    nomor: "01",
    warna: "bg-brand-soft text-brand",
    judul: "Syarat Foto Laporan Valid",
    isi: "Gunakan kamera langsung di lokasi atau unggah foto kondisi terkini dengan GPS aktif (JPEG/WebP, maks. 2 MB). Swafoto, foto layar, atau gambar gelap otomatis ditandai atau ditolak.",
  },
  {
    nomor: "02",
    warna: "bg-[#FEF3C7] text-[#B45309]",
    judul: "Laporan Ganda Radius 20 m",
    isi: "Jika sudah ada aduan aktif berjarak ≤ 20 meter pada kategori sama, pilih 'Saya juga mengalami' agar dukungan Anda bergabung dan menaikkan skor prioritas penanganan.",
  },
  {
    nomor: "03",
    warna: "bg-status-sukses-bg text-status-sukses-fg",
    judul: "Verifikasi 14 Hari & Tiket Ulang",
    isi: "Setelah dinas menandai Selesai, Anda punya 14 hari untuk memeriksa foto bukti. Jika belum beres, pilih 'Belum beres' untuk langsung membuka tiket ulang yang tertaut ke aduan lama.",
  },
];

const ALUR_WARGA: LangkahAlurWarga[] = [
  {
    nomor: "01",
    judul: "Ambil Foto & Titik Peta",
    oleh: "Anda",
    isi: "Unggah foto atau seret gambar (drag & drop), lalu cari alamat/patokan di peta atau geser pin ke titik kerusakan.",
  },
  {
    nomor: "02",
    judul: "Isi Otomatis & Cek Ganda",
    oleh: "Sistem & AI",
    isi: "AI membantu mengisi kategori, tingkat keparahan, dan deskripsi sambil memeriksa apakah ada laporan serupa radius 20 m.",
  },
  {
    nomor: "03",
    judul: "Verifikasi & Disposisi",
    oleh: "Admin Kota",
    isi: "Admin memastikan laporan lengkap lalu meneruskannya ke Dinas/OPD terkait untuk dikerjakan.",
  },
  {
    nomor: "04",
    judul: "Perbaikan Lapangan",
    oleh: "OPD & Petugas",
    isi: "Petugas memperbaiki kerusakan dan wajib mengunggah foto bukti sesudah perbaikan di lokasi (≤ 30 m).",
  },
  {
    nomor: "05",
    judul: "Nilai Hasil Perbaikan",
    oleh: "Anda · 14 Hari",
    isi: "Buka menu Verifikasi Perbaikan untuk memberi bintang kepuasan atau membuka tiket ulang jika belum beres.",
  },
];

const KAMUS_STATUS_WARGA: Array<{
  status: StatusAduan;
  arti: string;
}> = [
  {
    status: "menunggu_verifikasi",
    arti: "Laporan masuk dan menunggu pemeriksaan awal oleh Admin Kota.",
  },
  {
    status: "didisposisikan",
    arti: "Lolos verifikasi dan sudah diteruskan ke Dinas (OPD) berwenang.",
  },
  {
    status: "dikerjakan",
    arti: "Petugas lapangan sedang mengerjakan perbaikan di lokasi aduan.",
  },
  {
    status: "menunggu_cek_bukti",
    arti: "Foto bukti sesudah perbaikan sedang dicocokkan oleh sistem & AI.",
  },
  {
    status: "perlu_tinjau_bukti",
    arti: "Bukti perbaikan sedang ditinjau ulang oleh Admin sebelum disahkan.",
  },
  {
    status: "foto_ulang",
    arti: "Foto bukti dinilai kurang jelas; petugas diminta memotret ulang kondisi terbaru.",
  },
  {
    status: "selesai",
    arti: "Perbaikan disahkan; Anda dapat menilai hasilnya di menu Verifikasi Perbaikan.",
  },
  {
    status: "selesai_terverifikasi",
    arti: "Penanganan tuntas setelah dinilai warga atau melewati masa tanggapan 14 hari.",
  },
  {
    status: "dibuka_kembali",
    arti: "Warga menyatakan hasil belum beres sehingga penanganan dibuka ulang.",
  },
  {
    status: "ditolak",
    arti: "Laporan tidak memenuhi syarat bukti atau berada di luar cakupan layanan.",
  },
];

const PINTASAN_WARGA: Array<{
  label: string;
  sub: string;
  href: string;
}> = [
  {
    label: "Buat Laporan Baru",
    sub: "Unggah foto, cari lokasi di peta, dan kirim aduan",
    href: "/warga/lapor",
  },
  {
    label: "Laporanku",
    sub: "Pantau progres semua laporan & dukungan Anda",
    href: "/warga/laporanku",
  },
  {
    label: "Verifikasi Perbaikan",
    sub: "Bandingkan foto Before–After & beri penilaian",
    href: "/warga/verifikasi",
  },
  {
    label: "Semua Aduan Warga",
    sub: "Lihat & dukung laporan warga di sekitar Semarang",
    href: "/warga/semua-laporan",
  },
  {
    label: "Profil & Keamanan Akun",
    sub: "Atur profil warga dan pengaturan akun",
    href: "/warga/profil",
  },
];

const TOPIK_FAQ_WARGA: TopikBantuanWarga[] = [
  {
    id: "melapor-peta",
    judul: "Membuat Laporan & Memilih Lokasi",
    tanya: [
      {
        t: "Bagaimana cara tercepat mengisi foto dan lokasi saat melapor?",
        j: "Anda dapat langsung mengambil foto, menyeret berkas gambar ke area unggah (drag & drop), lalu memakai tombol 'Cari di Peta' untuk mengetik nama jalan, sekolah, puskesmas, atau taman di Semarang dan menggeser pin ke titik persisnya.",
        tautan: { label: "Buka halaman Buat Laporan", href: "/warga/lapor" },
      },
      {
        t: "Apa kegunaan tombol Isi Otomatis (AI)?",
        j: "AI membaca foto kerusakan untuk menyarankan kategori infrastruktur, jenis kerusakan, tingkat keparahan (1–5), dan deskripsi awal secara otomatis—semuanya tetap bisa Anda sesuaikan sebelum mengirim.",
      },
      {
        t: "Apa beda kode ADU-... dan kode ADH-... di Laporanku?",
        j: "Nomor ADU-... adalah tanda terima kiriman laporan Anda, sedangkan kode #ADH-... terbit untuk aduan resmi yang dipantau di papan penanganan hingga tahap penyelesaian.",
      },
    ],
  },
  {
    id: "dukungan-duplikat",
    judul: "Dukungan Warga & Laporan Ganda",
    tanya: [
      {
        t: "Kapan sebaiknya memilih 'Dukung Laporan' daripada membuat baru?",
        j: "Jika sistem mendeteksi aduan aktif berjarak ≤ 20 m pada kategori sama—atau Anda menemukannya di Semua Aduan—gunakan Dukung Laporan agar suara pelapor terkumpul dan menaikkan skor prioritas.",
        tautan: { label: "Lihat Semua Aduan Warga", href: "/warga/semua-laporan" },
      },
      {
        t: "Apakah dukungan saya juga muncul di Laporanku?",
        j: "Ya. Setiap laporan induk maupun laporan dukungan Anda otomatis tampil di menu Laporanku lengkap dengan pembaruan timeline penanganannya.",
      },
    ],
  },
  {
    id: "verifikasi-14hari",
    judul: "Verifikasi Perbaikan & Tiket Ulang",
    tanya: [
      {
        t: "Mengapa dinas tidak bisa menutup tiket laporan sendiri?",
        j: "Petugas wajib mengunggah foto bukti sesudah perbaikan langsung dari kamera di lokasi (radius ≤ 30 m) untuk dicocokkan AI dengan foto awal sebelum status berubah menjadi Selesai.",
      },
      {
        t: "Apa yang terjadi jika saya memilih 'Belum beres' saat verifikasi?",
        j: "Anda akan diarahkan langsung ke alur pembuatan laporan baru dengan data aduan sebelumnya terisi otomatis, sehingga terbit tiket baru yang tertaut ke aduan lama untuk ditangani ulang oleh dinas.",
        tautan: { label: "Buka Verifikasi Perbaikan", href: "/warga/verifikasi" },
      },
    ],
  },
  {
    id: "privasi-darurat",
    judul: "Privasi Pelapor & Kondisi Darurat",
    tanya: [
      {
        t: "Apakah nama saya terlihat di daftar aduan warga lain atau publik?",
        j: "Tidak. Papan publik dan daftar semua aduan hanya menampilkan kode aduan, kategori, alamat, status, foto yang disamarkan privasinya, serta jumlah pelapor. Anda juga dapat mencentang opsi kirim sebagai anonim.",
      },
      {
        t: "Bagaimana bila menemui kejadian darurat yang membahayakan?",
        j: "Untuk keadaan darurat seperti pohon tumbang menimpa jalan/kendaraan atau banjir mendadak, segera hubungi layanan darurat 112 agar mendapat respons cepat.",
      },
    ],
  },
];

function normalTeks(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "");
}

const KELAS_KARTU =
  "overflow-hidden rounded-large border border-border bg-card shadow-card";

export function BantuanClient() {
  const [cari, setCari] = React.useState("");
  const q = normalTeks(cari.trim());

  const topikTersaring = React.useMemo(
    () =>
      TOPIK_FAQ_WARGA.map((t) => ({
        ...t,
        tanya: q
          ? t.tanya.filter((x) =>
              normalTeks(`${t.judul} ${x.t} ${x.j}`).includes(q),
            )
          : t.tanya,
      })).filter((t) => t.tanya.length > 0),
    [q],
  );

  const totalJawaban = topikTersaring.reduce(
    (sum, t) => sum + t.tanya.length,
    0,
  );

  return (
    <div className="wadah space-y-7 py-7 sm:py-9 text-fg">
      {/* Header Halaman Bantuan Warga */}
      <header className="flex flex-col justify-between gap-4 rounded-large border border-border bg-card px-6 py-5 shadow-card sm:flex-row sm:items-center sm:px-7 sm:py-6">
        <div className="max-w-2xl space-y-1.5">
          <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-fg leading-tight">
            Pusat Bantuan Warga
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed text-fg-muted-strong">
            Panduan lengkap memotret kerusakan, memakai peta &amp; pengisian
            otomatis AI, memantau Laporanku, hingga verifikasi hasil perbaikan.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            href="/warga/laporanku"
            className="inline-flex h-10 items-center gap-1.5 rounded-control border border-border bg-card px-4 text-sm font-semibold text-fg shadow-2xs transition-colors hover:border-selection-border hover:bg-subtle"
          >
            <span>Laporanku</span>
          </Link>
          <Link
            href="/warga/lapor"
            className="inline-flex h-10 items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Buat Laporan Baru</span>
          </Link>
        </div>
      </header>

      {/* Kolom Pencarian Topik Bantuan (lebar penuh sejajar card) */}
      <div className="relative w-full">
        <Search
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fg-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder="Cari topik bantuan, misal: foto, AI, peta, 14 hari, tiket ulang..."
          aria-label="Cari panduan bantuan warga"
          className="h-12 w-full rounded-large border border-border bg-card pl-11 pr-11 text-[14px] text-fg shadow-card placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
        />
        {cari && (
          <button
            type="button"
            onClick={() => setCari("")}
            aria-label="Hapus pencarian"
            className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-fg-muted hover:bg-subtle"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {!q && (
        <>
          {/* 3 Ketentuan Utama Warga (tanpa border lengkung di sudut) */}
          <section
            aria-label="Ketentuan penting pelaporan warga"
            className="grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            {ATURAN_WARGA.map((item) => (
              <article
                key={item.judul}
                className="flex flex-col gap-2.5 rounded-large border border-border bg-card p-5 shadow-card"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "inline-flex h-6 items-center rounded px-2 text-xs font-bold tracking-wider tabular-nums",
                      item.warna,
                    )}
                  >
                    {item.nomor}
                  </span>
                  <h2 className="text-[16px] font-bold text-fg">
                    {item.judul}
                  </h2>
                </div>
                <p className="text-sm leading-relaxed text-fg-muted-strong">
                  {item.isi}
                </p>
              </article>
            ))}
          </section>

          {/* Alur 5 Langkah Pelaporan */}
          <section
            aria-label="Alur melapor hingga verifikasi warga"
            className={cn(KELAS_KARTU, "p-6 sm:p-7 space-y-5")}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-fg">
                  Alur Laporan dari Pemotretan hingga Verifikasi
                </h2>
                <p className="mt-0.5 text-sm text-fg-muted-strong">
                  Lima tahapan yang dilalui setiap laporan agar penanganan
                  transparan dan terukur.
                </p>
              </div>
              <Link
                href="/warga/lapor"
                className="text-xs font-semibold text-brand hover:underline"
              >
                Mulai buat laporan →
              </Link>
            </div>

            <ol className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
              {ALUR_WARGA.map((langkah) => (
                <li
                  key={langkah.nomor}
                  className="flex flex-col gap-1.5 rounded-card border border-border bg-page/55 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wider text-oranye tabular-nums">
                      {langkah.nomor}
                    </span>
                    <span className="text-[11px] font-medium text-fg-muted">
                      {langkah.oleh}
                    </span>
                  </div>
                  <p className="text-[14px] font-bold text-fg">
                    {langkah.judul}
                  </p>
                  <p className="text-xs leading-relaxed text-fg-muted-strong">
                    {langkah.isi}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          {/* Kamus Status & Pintasan Menu Warga + Darurat 112 */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section
              id="kamus-status"
              aria-label="Arti status aduan"
              className={cn(KELAS_KARTU, "p-6 lg:col-span-7")}
            >
              <div className="space-y-1 pb-3">
                <h2 className="text-lg font-bold text-fg">
                  Arti Status Aduan di Laporanku
                </h2>
                <p className="text-xs sm:text-sm text-fg-muted-strong">
                  Kenali arti setiap label status yang muncul pada detail dan
                  timeline laporan Anda.
                </p>
              </div>

              <div className="divide-y divide-border">
                {KAMUS_STATUS_WARGA.map((item) => (
                  <div
                    key={item.status}
                    className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <div className="shrink-0 sm:w-44">
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="text-xs sm:text-[13.5px] leading-relaxed text-fg-muted-strong">
                      {item.arti}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <div className="space-y-5 lg:col-span-5">
              <section className={cn(KELAS_KARTU, "p-6 space-y-3")}>
                <h2 className="text-lg font-bold text-fg">
                  Pintasan Menu Warga
                </h2>
                <ul className="divide-y divide-border">
                  {PINTASAN_WARGA.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="group flex items-center justify-between gap-3 py-3 text-sm transition-colors hover:text-brand"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-fg group-hover:text-brand">
                            {item.label}
                          </p>
                          <p className="truncate text-xs text-fg-muted-strong">
                            {item.sub}
                          </p>
                        </div>
                        <ArrowRight
                          className="h-4 w-4 shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-large border border-status-bahaya-fg/25 bg-status-bahaya-bg/35 p-5 shadow-card space-y-2.5">
                <div className="flex items-center gap-2 text-status-bahaya-fg">
                  <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <h2 className="text-sm font-bold">
                    Keadaan Darurat Kota Semarang
                  </h2>
                </div>
                <p className="text-xs sm:text-[13.5px] leading-relaxed text-fg">
                  Untuk kejadian mendesak seperti pohon tumbang menutup jalan
                  utama, tiang listrik roboh, atau banjir yang mengancam
                  keselamatan, segera hubungi layanan darurat{" "}
                  <strong>112</strong>.
                </p>
                <p className="text-xs text-fg-muted-strong">
                  Jam layanan admin: Senin–Jumat, 08.00–16.00 WIB.
                </p>
              </section>
            </div>
          </div>
        </>
      )}

      {/* Daftar Pertanyaan (FAQ) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold text-fg">
            {q
              ? `Hasil pencarian (${totalJawaban} jawaban)`
              : "Pertanyaan yang Sering Diajukan"}
          </h2>
          {q && (
            <button
              type="button"
              onClick={() => setCari("")}
              className="cursor-pointer text-xs font-semibold text-brand hover:underline"
            >
              Tampilkan semua panduan
            </button>
          )}
        </div>

        {topikTersaring.length === 0 ? (
          <p
            className={cn(
              KELAS_KARTU,
              "px-5 py-8 text-center text-[14px] text-fg-muted",
            )}
          >
            Tidak ada topik bantuan yang cocok. Coba kata kunci lain seperti
            &ldquo;foto&rdquo;, &ldquo;AI&rdquo;, atau &ldquo;tiket ulang&rdquo;.
          </p>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-2">
            {topikTersaring.map((t) => (
              <section key={t.id} className={cn(KELAS_KARTU, "px-6 py-5")}>
                <h3 className="mb-2 border-b border-border pb-2.5 text-[15.5px] font-bold text-fg">
                  {t.judul}
                </h3>
                <div className="divide-y divide-border">
                  {t.tanya.map((x) => (
                    <details key={x.t} className="group py-3" open={!!q}>
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-medium text-fg [&::-webkit-details-marker]:hidden">
                        <span>{x.t}</span>
                        <span
                          aria-hidden="true"
                          className="text-[18px] leading-none text-fg-muted transition-transform duration-200 group-open:rotate-45"
                        >
                          +
                        </span>
                      </summary>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-fg-muted-strong">
                        {x.j}
                      </p>
                      {x.tautan && (
                        <Link
                          href={x.tautan.href}
                          className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-brand underline-offset-4 hover:underline"
                        >
                          <span>{x.tautan.label}</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      )}
                    </details>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Banner Ajakan Melapor */}
      <section
        aria-label="Ajakan mulai melapor"
        className="flex flex-col gap-5 rounded-large bg-brand px-6 py-7 text-white shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-8"
      >
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Menemukan Kerusakan Fasilitas Umum?
          </h2>
          <p className="text-sm sm:text-base text-white/85">
            Laporkan langsung melalui ADUHAI dengan foto lokasi dan pantau
            proses penanganannya sampai tuntas.
          </p>
        </div>
        <Link
          href="/warga/lapor"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-control bg-oranye px-5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-oranye-strong"
        >
          Buat Laporan Sekarang
        </Link>
      </section>
    </div>
  );
}
