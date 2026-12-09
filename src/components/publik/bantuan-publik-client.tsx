"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, PhoneCall, Search, X } from "lucide-react";
import type { StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import { StatusBadgePublik } from "./label-publik";

interface LangkahAlur {
  nomor: string;
  judul: string;
  oleh: string;
  isi: string;
}

interface TopikBantuan {
  id: string;
  judul: string;
  tanya: Array<{
    t: string;
    j: string;
    tautan?: { label: string; href: string };
  }>;
}

const ALUR_PUBLIK: LangkahAlur[] = [
  {
    nomor: "01",
    judul: "Potret & Kirim",
    oleh: "Warga",
    isi: "Ambil foto langsung dari kamera di lokasi agar koordinat GPS dan waktu terekam.",
  },
  {
    nomor: "02",
    judul: "Cek AI & Ganda",
    oleh: "Sistem & AI",
    isi: "AI mengenali kategori & keparahan lalu mengecek aduan serupa dalam radius 20 m.",
  },
  {
    nomor: "03",
    judul: "Verifikasi & Tugas",
    oleh: "Admin Kota",
    isi: "Admin memvalidasi laporan dan mendisposisikan ke dinas/OPD berwenang.",
  },
  {
    nomor: "04",
    judul: "Perbaikan & Bukti",
    oleh: "OPD & Petugas",
    isi: "Petugas menangani di lapangan dan mengunggah foto bukti sesudah perbaikan.",
  },
  {
    nomor: "05",
    judul: "Konfirmasi Warga",
    oleh: "14 Hari",
    isi: "Pelapor menilai hasil perbaikan. Jika belum beres, tiket ulang otomatis terbuka.",
  },
];

const ATURAN_PENTING: Array<{
  nomor: string;
  warna: string;
  judul: string;
  isi: string;
}> = [
  {
    nomor: "01",
    warna: "bg-brand-soft text-brand",
    judul: "Syarat Foto Laporan Valid",
    isi: "Gunakan kamera langsung di lokasi (JPEG/WebP, maks. 2 MB). Swafoto, foto layar, atau gambar gelap/tidak jelas otomatis ditolak atau ditandai sistem.",
  },
  {
    nomor: "02",
    warna: "bg-[#FEF3C7] text-[#B45309]",
    judul: "Penggabungan Radius 20 m",
    isi: "Bila kerusakan sejenis sudah dilaporkan di sekitar titik Anda, pilih 'Saya juga mengalami' agar jumlah pelapor ikut menaikkan skor prioritas.",
  },
  {
    nomor: "03",
    warna: "bg-status-sukses-bg text-status-sukses-fg",
    judul: "Penilaian 14 Hari & Tiket Ulang",
    isi: "Dinas tidak bisa menutup aduan sepihak. Setelah Selesai, warga punya 14 hari menilai hasil atau membuka tiket ulang yang tertaut ke aduan lama.",
  },
];

const KAMUS_STATUS_PUBLIK: Array<{
  status: StatusAduan;
  belumTerverifikasi?: boolean;
  arti: string;
}> = [
  {
    status: "menunggu_verifikasi",
    belumTerverifikasi: true,
    arti: "Laporan sudah masuk dan menunggu pemeriksaan awal oleh Admin Kota.",
  },
  {
    status: "didisposisikan",
    arti: "Terverifikasi dan sudah diteruskan ke dinas (OPD) terkait.",
  },
  {
    status: "dikerjakan",
    arti: "Petugas lapangan sedang melakukan perbaikan di lokasi.",
  },
  {
    status: "menunggu_cek_bukti",
    arti: "Bukti foto sesudah perbaikan sedang diperiksa otomatis oleh AI.",
  },
  {
    status: "perlu_tinjau_bukti",
    arti: "Hasil cek AI perlu peninjauan ulang oleh Admin Kota sebelum disahkan.",
  },
  {
    status: "foto_ulang",
    arti: "Foto bukti kurang jelas; petugas diminta memotret ulang di lokasi.",
  },
  {
    status: "selesai",
    arti: "Perbaikan disahkan; warga pelapor dapat menilai hasilnya dalam 14 hari.",
  },
  {
    status: "selesai_terverifikasi",
    arti: "Tuntas — telah dikonfirmasi warga atau melewati masa tanggapan 14 hari.",
  },
  {
    status: "dibuka_kembali",
    arti: "Warga menilai hasil belum beres sehingga penanganan dibuka ulang.",
  },
];

const PINTASAN_PUBLIK: Array<{
  label: string;
  sub: string;
  href: string;
}> = [
  {
    label: "Peta & Aduan Publik",
    sub: "Lihat titik kerusakan & rentang kecamatan",
    href: "/peta",
  },
  {
    label: "Pencarian Kode Aduan",
    sub: "Cari riwayat aduan dengan kode ADH-...",
    href: "/aduan",
  },
  {
    label: "Tentang & Statistik",
    sub: "Transparansi data & bobot prioritas",
    href: "/statistik",
  },
  {
    label: "Masuk / Daftar Warga",
    sub: "Kirim laporan baru atau dukung aduan",
    href: "/masuk",
  },
];

const TOPIK_BANTUAN: TopikBantuan[] = [
  {
    id: "melapor",
    judul: "Cara Melapor & Syarat Foto",
    tanya: [
      {
        t: "Apakah tamu tanpa login bisa membuat laporan baru?",
        j: "Pengunjung tamu dapat menelusuri peta interaktif, detail aduan, dan statistik tanpa masuk. Untuk mengirim laporan baru atau mendukung aduan yang sudah ada, Anda perlu masuk/daftar sebagai warga.",
        tautan: { label: "Masuk atau Daftar", href: "/masuk" },
      },
      {
        t: "Mengapa disarankan mengambil foto langsung dari kamera di lokasi?",
        j: "Pemotretan langsung di lokasi otomatis merekam koordinat GPS dan waktu pengambilan foto sehingga titik kerusakan lebih akurat dan mudah diverifikasi.",
      },
      {
        t: "Apakah bisa mencari alamat atau memindahkan pin secara manual?",
        j: "Bisa. Pada jendela peta buat laporan, Anda dapat mengetik nama jalan, sekolah, puskesmas, kampus, atau taman di Semarang lalu menggeser pin merah ke titik persisnya.",
      },
    ],
  },
  {
    id: "ai-duplikat",
    judul: "Pemeriksaan AI & Laporan Ganda",
    tanya: [
      {
        t: "Apa fungsi tombol Isi Otomatis (AI) saat melapor?",
        j: "AI menganalisis foto kerusakan untuk mengisi kategori, jenis kerusakan, tingkat keparahan (1–5), dan ringkasan deskripsi secara otomatis—tetap dapat Anda sunting sebelum dikirim.",
      },
      {
        t: "Bagaimana cara kerja deteksi laporan serupa radius 20 m?",
        j: "Jika pada radius 20 meter terdapat aduan aktif dengan kategori sama, sistem menawarkan opsi Dukung Laporan agar aduan tidak menumpuk dan prioritasnya meningkat.",
      },
      {
        t: "Apa beda nomor laporan ADU-... dan kode aduan ADH-...?",
        j: "Kode ADU-... adalah tanda terima kiriman laporan warga, sedangkan kode ADH-... terbit setelah laporan lolos pemeriksaan sistem/AI dan tampil resmi di papan publik.",
      },
    ],
  },
  {
    id: "verifikasi",
    judul: "Perbaikan & Verifikasi Warga",
    tanya: [
      {
        t: "Mengapa dinas tidak bisa menutup tiket laporan sendiri?",
        j: "Petugas lapangan wajib mengunggah foto bukti sesudah perbaikan langsung dari kamera di lokasi (radius ≤ 30 m) untuk dibandingkan AI dengan foto sebelum dan diperiksa admin.",
      },
      {
        t: "Bagaimana jika hasil perbaikan menurut warga belum beres?",
        j: "Pada status Selesai, warga pelapor memiliki masa tanggapan 14 hari. Jika memilih Belum beres, sistem langsung membuka alur pembuatan tiket ulang yang tertaut ke aduan asal.",
      },
      {
        t: "Bagaimana urutan prioritas penanganan ditentukan?",
        j: "Setiap aduan mendapat skor 0–100 dari 4 bobot: tingkat keparahan, kedekatan dengan lokasi penting (sekolah, RS, jalan utama), jumlah pelapor, dan umur laporan.",
        tautan: { label: "Lihat bobot prioritas di Statistik", href: "/statistik" },
      },
    ],
  },
  {
    id: "privasi",
    judul: "Privasi Identitas & Layanan Darurat",
    tanya: [
      {
        t: "Apakah nama atau nomor kontak pelapor terlihat oleh publik?",
        j: "Tidak. Papan publik hanya menampilkan kode aduan, kategori, lokasi, status penanganan, foto perbaikan yang disamarkan privasinya, serta jumlah pelapor.",
      },
      {
        t: "Ke mana melapor jika terjadi kondisi darurat mendesak?",
        j: "Untuk keadaan darurat seperti pohon tumbang menimpa jalan/kendaraan atau banjir mendadak yang membahayakan keselamatan, segera hubungi layanan darurat 112.",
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

export function BantuanPublikClient() {
  const [cari, setCari] = React.useState("");
  const q = normalTeks(cari.trim());

  const topikTersaring = React.useMemo(
    () =>
      TOPIK_BANTUAN.map((t) => ({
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
    <div className="wadah space-y-8 py-7 sm:py-10 text-fg">
      {/* Header Halaman Bantuan */}
      <header className="flex flex-col justify-between gap-4 rounded-large border border-border bg-card px-6 py-5 shadow-card sm:flex-row sm:items-center sm:px-7 sm:py-6">
        <div className="max-w-2xl space-y-1.5">
          <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-fg leading-tight">
            Pusat Bantuan ADUHAI
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed text-fg-muted-strong">
            Panduan memotret kerusakan, arti setiap status di papan publik,
            penggabungan laporan ganda radius 20 m, hingga verifikasi hasil
            perbaikan.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            href="/peta"
            className="inline-flex h-10 items-center gap-1.5 rounded-control border border-border bg-card px-4 text-sm font-semibold text-fg shadow-2xs transition-colors hover:border-selection-border hover:bg-subtle"
          >
            <span>Peta &amp; Aduan</span>
          </Link>
          <Link
            href="/masuk"
            className="inline-flex h-10 items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            <span>Masuk / Daftar</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
          placeholder="Cari topik bantuan, misal: foto, AI, radius 20 m, status, 14 hari..."
          aria-label="Cari panduan bantuan"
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
          {/* 3 Ketentuan Penting Pelaporan */}
          <section
            aria-label="Aturan penting pelaporan"
            className="grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            {ATURAN_PENTING.map((item) => (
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

          {/* Alur Penanganan Aduan (5 Langkah) */}
          <section
            aria-label="Alur penanganan aduan"
            className={cn(KELAS_KARTU, "p-6 sm:p-7 space-y-5")}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-fg">
                  Alur Penanganan Aduan dari Awal hingga Tuntas
                </h2>
                <p className="mt-0.5 text-sm text-fg-muted-strong">
                  Lima tahapan terstruktur agar setiap laporan warga terpantau
                  sampai perbaikan dinyatakan selesai.
                </p>
              </div>
              <Link
                href="/statistik"
                className="text-xs font-semibold text-brand hover:underline"
              >
                Lihat data statistik →
              </Link>
            </div>

            <ol className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
              {ALUR_PUBLIK.map((langkah) => (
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

          {/* Kamus Status Publik & Pintasan + Darurat 112 */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section
              id="kamus-status"
              aria-label="Arti status aduan"
              className={cn(KELAS_KARTU, "p-6 lg:col-span-7")}
            >
              <div className="space-y-1 pb-3">
                <h2 className="text-lg font-bold text-fg">
                  Arti Status Aduan di Papan Publik
                </h2>
                <p className="text-xs sm:text-sm text-fg-muted-strong">
                  Setiap perubahan status tercatat pada timeline beserta waktu
                  kejadiannya.
                </p>
              </div>

              <div className="divide-y divide-border">
                {KAMUS_STATUS_PUBLIK.map((item) => (
                  <div
                    key={item.status}
                    className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <div className="shrink-0 sm:w-44">
                      <StatusBadgePublik
                        status={item.status}
                        belumTerverifikasi={Boolean(item.belumTerverifikasi)}
                      />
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
                <h2 className="text-lg font-bold text-fg">Navigasi Cepat</h2>
                <ul className="divide-y divide-border">
                  {PINTASAN_PUBLIK.map((item) => (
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
            &ldquo;foto&rdquo;, &ldquo;AI&rdquo;, atau &ldquo;status&rdquo;.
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
            Siap Melaporkan Kerusakan Fasilitas Umum?
          </h2>
          <p className="text-sm sm:text-base text-white/85">
            Masuk atau daftar akun warga untuk mengirim laporan dengan bukti
            kamera lokasi dan memantau progresnya.
          </p>
        </div>
        <Link
          href="/masuk"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-control bg-oranye px-5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-oranye-strong"
        >
          Masuk / Daftar
        </Link>
      </section>
    </div>
  );
}
