"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  ChevronDown,
  Phone,
  ScanSearch,
  Search,
  ShieldCheck,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import type { StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import { AjakanMasuk } from "@/components/warga/ajakan-masuk";
import { PitaKepala } from "./header-halaman";
import { StatusBadgePublik } from "./label-publik";

interface TopikBantuan {
  id: string;
  judul: string;
  tanya: Array<{
    t: string;
    j: string;
    tautan?: { label: string; href: string };
  }>;
}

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

const TOPIK_BANTUAN: TopikBantuan[] = [
  {
    id: "melapor",
    judul: "Cara melapor & foto",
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
        t: "Foto seperti apa yang diterima sistem?",
        j: "Gunakan kamera langsung di lokasi (JPEG/WebP, maks. 2 MB). Swafoto, foto layar, atau gambar gelap/tidak jelas otomatis ditolak atau ditandai sistem.",
      },
      {
        t: "Apakah bisa mencari alamat atau memindahkan pin secara manual?",
        j: "Bisa. Pada jendela peta buat laporan, Anda dapat mengetik nama jalan, sekolah, puskesmas, kampus, atau taman di Semarang lalu menggeser pin merah ke titik persisnya.",
      },
    ],
  },
  {
    id: "ai-duplikat",
    judul: "AI & laporan ganda",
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
        t: "Kerusakan yang sama sudah dilaporkan orang lain. Apa yang harus saya lakukan?",
        j: "Pilih 'Saya juga mengalami' pada aduan yang sudah ada. Jumlah pelapor ikut menaikkan skor prioritas, sehingga penanganannya bisa lebih cepat daripada membuat laporan baru.",
      },
      {
        t: "Apa beda nomor laporan ADU-... dan kode aduan ADH-...?",
        j: "Kode ADU-... adalah tanda terima kiriman laporan warga, sedangkan kode ADH-... terbit setelah laporan lolos pemeriksaan sistem/AI dan tampil resmi di papan publik.",
      },
    ],
  },
  {
    id: "verifikasi",
    judul: "Perbaikan & verifikasi",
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
    judul: "Privasi & darurat",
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

/** Ikon per topik (daftar topik & chip HP). Topik `status` berisi kamus status, bukan tanya-jawab. */
const IKON_TOPIK: Record<string, LucideIcon> = {
  melapor: Camera,
  "ai-duplikat": ScanSearch,
  status: BadgeCheck,
  verifikasi: Wrench,
  privasi: ShieldCheck,
};

function normalTeks(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "");
}

export function BantuanPublikClient() {
  const [cari, setCari] = React.useState("");
  const [topikAktif, setTopikAktif] = React.useState<string>("semua");
  const q = normalTeks(cari.trim());

  const topikTersaring = React.useMemo(
    () =>
      TOPIK_BANTUAN.map((t) => ({
        ...t,
        tanya: q ? t.tanya.filter((x) => normalTeks(`${t.judul} ${x.t} ${x.j}`).includes(q)) : t.tanya,
      })).filter((t) => t.tanya.length > 0 && (q || topikAktif === "semua" || topikAktif === t.id)),
    [q, topikAktif],
  );
  const statusTersaring = React.useMemo(
    () =>
      KAMUS_STATUS_PUBLIK.filter((k) => !q || normalTeks(`status ${k.status.replace(/_/g, " ")} ${k.arti}`).includes(q)),
    [q],
  );
  const tampilStatus = statusTersaring.length > 0 && (q || topikAktif === "semua" || topikAktif === "status");
  const totalJawaban = topikTersaring.reduce((n, t) => n + t.tanya.length, 0) + (tampilStatus && q ? statusTersaring.length : 0);

  const daftarTopik = [
    { id: "semua", judul: "Semua topik", jumlah: TOPIK_BANTUAN.reduce((n, t) => n + t.tanya.length, 0) + 1 },
    ...TOPIK_BANTUAN.slice(0, 2).map((t) => ({ id: t.id, judul: t.judul, jumlah: t.tanya.length })),
    { id: "status", judul: "Arti status aduan", jumlah: 1 },
    ...TOPIK_BANTUAN.slice(2).map((t) => ({ id: t.id, judul: t.judul, jumlah: t.tanya.length })),
  ];

  function pilihTopik(id: string) {
    setTopikAktif(id);
    setCari("");
  }

  return (
    <>
      <PitaKepala>
        <div className="w-full max-w-3xl">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">Pusat bantuan</p>
          <h1 className="mt-2 text-balance text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px]">
            Ada yang bisa kami bantu?
          </h1>
          <div className="relative mt-5">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
            <input
              type="search"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari jawaban, misal: foto, AI, 20 m, 14 hari, privasi..."
              aria-label="Cari jawaban bantuan"
              className="h-14 w-full rounded-large border-0 bg-white pl-12 pr-12 text-[15px] text-fg shadow-[0_16px_40px_-16px_rgb(0_0_0/0.45)] placeholder:text-fg-muted focus:outline-none focus:ring-4 focus:ring-white/25"
            />
            {cari && (
              <button
                type="button"
                onClick={() => setCari("")}
                aria-label="Hapus pencarian"
                className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </PitaKepala>

      {/* Darurat: terlihat sejak awal */}
      <div className="border-b border-status-bahaya-fg/15 bg-status-bahaya-bg">
        <div className="wadah flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 text-[13.5px] text-status-bahaya-fg">
          <p className="flex items-center gap-2">
            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">Darurat?</strong> Pohon tumbang, tiang listrik roboh, atau banjir yang membahayakan
              keselamatan, jangan lapor di sini.
            </span>
          </p>
          <a
            href="tel:112"
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-status-bahaya-fg px-3.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Hubungi 112
          </a>
        </div>
      </div>

      <div className="wadah py-8 text-fg sm:py-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
          {/* Daftar topik: kolom menempel di desktop, chip geser di HP */}
          <nav aria-label="Topik bantuan" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <p className="mb-2 hidden text-[12px] font-semibold uppercase tracking-[0.08em] text-fg-muted lg:block">Topik</p>
            <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0">
              {daftarTopik.map((t) => {
                const Ikon = IKON_TOPIK[t.id];
                const aktif = !q && topikAktif === t.id;
                return (
                  <li key={t.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => pilihTopik(t.id)}
                      aria-pressed={aktif}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-left text-[13.5px] font-medium transition-colors lg:rounded-control lg:border-transparent",
                        aktif
                          ? "border-brand bg-brand text-white lg:bg-brand"
                          : "border-border bg-card text-fg-muted-strong hover:bg-subtle hover:text-fg lg:bg-transparent",
                      )}
                    >
                      {Ikon && <Ikon className="h-4 w-4 shrink-0" aria-hidden="true" />}
                      <span className="flex-1">{t.judul}</span>
                      <span className={cn("hidden text-[12px] tabular-nums lg:inline", aktif ? "text-white/70" : "text-fg-muted")}>
                        {t.jumlah}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Jawaban */}
          <div className="min-w-0 space-y-8">
            {q && (
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[18px] font-bold text-fg">
                  {totalJawaban > 0 ? `${totalJawaban} jawaban untuk “${cari.trim()}”` : `Tidak ada jawaban untuk “${cari.trim()}”`}
                </h2>
                <button type="button" onClick={() => setCari("")} className="cursor-pointer text-[13px] font-semibold text-brand hover:underline">
                  Tampilkan semua
                </button>
              </div>
            )}

            {totalJawaban === 0 && q ? (
              <p className="rounded-large border border-border bg-card px-5 py-10 text-center text-[14px] text-fg-muted shadow-card">
                Coba kata kunci lain seperti &ldquo;foto&rdquo;, &ldquo;AI&rdquo;, atau &ldquo;status&rdquo;.
              </p>
            ) : (
              <>
                {topikTersaring
                  .filter((t) => TOPIK_BANTUAN.indexOf(TOPIK_BANTUAN.find((x) => x.id === t.id)!) < 2)
                  .map((t) => (
                    <BagianTopik key={t.id} topik={t} terbuka={!!q} />
                  ))}
                {tampilStatus && (
                  <section aria-labelledby="judul-status" className="scroll-mt-24">
                    <JudulTopik id="judul-status" ikon={BadgeCheck} judul="Arti status aduan" />
                    <ul className="divide-y divide-border overflow-hidden rounded-large border border-border bg-card shadow-card">
                      {statusTersaring.map((k) => (
                        <li key={k.status} className="grid gap-2 px-5 py-3.5 sm:grid-cols-[190px_1fr] sm:items-center sm:gap-4">
                          <span>
                            <StatusBadgePublik status={k.status} belumTerverifikasi={k.belumTerverifikasi ?? false} />
                          </span>
                          <span className="text-[14px] leading-relaxed text-fg-muted-strong">{k.arti}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {topikTersaring
                  .filter((t) => TOPIK_BANTUAN.indexOf(TOPIK_BANTUAN.find((x) => x.id === t.id)!) >= 2)
                  .map((t) => (
                    <BagianTopik key={t.id} topik={t} terbuka={!!q} />
                  ))}
              </>
            )}

            <p className="text-[13.5px] text-fg-muted-strong">
              Ingin tahu alur lengkap dan bobot prioritas?{" "}
              <Link href="/statistik" className="group inline-flex items-center gap-1 font-semibold text-brand">
                Lihat Tentang &amp; Statistik
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </p>
          </div>
        </div>
      </div>

      <AjakanMasuk />
    </>
  );
}

function JudulTopik({ id, ikon: Ikon, judul }: { id: string; ikon?: LucideIcon; judul: string }) {
  return (
    <h2 id={id} className="mb-3 flex items-center gap-2.5 text-[17px] font-bold text-fg">
      {Ikon && (
        <span className="grid h-8 w-8 place-items-center rounded-control bg-brand/[0.07] text-brand">
          <Ikon className="h-4 w-4" aria-hidden="true" />
        </span>
      )}
      {judul}
    </h2>
  );
}

function BagianTopik({ topik, terbuka }: { topik: TopikBantuan; terbuka: boolean }) {
  return (
    <section aria-labelledby={`judul-${topik.id}`} className="scroll-mt-24">
      <JudulTopik id={`judul-${topik.id}`} ikon={IKON_TOPIK[topik.id]} judul={topik.judul} />
      <div className="divide-y divide-border overflow-hidden rounded-large border border-border bg-card shadow-card">
        {topik.tanya.map((x) => (
          <details key={x.t} className="group" open={terbuka}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[14.5px] font-semibold text-fg transition-colors hover:bg-subtle/60 [&::-webkit-details-marker]:hidden">
              <span>{x.t}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="px-5 pb-4">
              <p className="max-w-[68ch] text-[14px] leading-relaxed text-fg-muted-strong">{x.j}</p>
              {x.tautan && (
                <Link
                  href={x.tautan.href}
                  className="mt-2 inline-flex items-center gap-1 text-[13.5px] font-semibold text-brand underline-offset-4 hover:underline"
                >
                  {x.tautan.label}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
