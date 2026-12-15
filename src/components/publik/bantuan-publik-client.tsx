"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, ChevronDown, Clock3, MapPin, MessageCircleQuestion, Phone, Search, TriangleAlert, X } from "lucide-react";
import type { StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import { KETERANGAN_TAHAP_KINI } from "@/lib/tahap-warga";
import { AjakanMasuk } from "@/components/warga/ajakan-masuk";
import { Muncul } from "@/components/gerak";
import { PitaKepala } from "./header-halaman";
import { StatusBadgePublik } from "./label-publik";

export type ModeBantuan = "tamu" | "warga";

type Tanya = { t: string; j: string; tautan?: { label: string; href: string } };
type Topik = { id: string; judul: string; tanya: Tanya[] };

/** Kamus status dikelompokkan per tahap (sama dengan "Tahap x/5" di kartu aduan). */
const KAMUS_STATUS: { tahap: string; isi: { status: StatusAduan; belum?: boolean; arti: string }[] }[] = [
  {
    tahap: `Tahap 1–2 · ${KETERANGAN_TAHAP_KINI[0]}, lalu ${KETERANGAN_TAHAP_KINI[1].toLowerCase()}`,
    isi: [
      { status: "menunggu_verifikasi", belum: true, arti: "Laporan sudah masuk dan menunggu pemeriksaan awal oleh Admin Kota." },
      { status: "didisposisikan", arti: "Terverifikasi dan sudah diteruskan ke dinas (OPD) terkait." },
    ],
  },
  {
    tahap: `Tahap 3 · ${KETERANGAN_TAHAP_KINI[2]}`,
    isi: [
      { status: "dikerjakan", arti: "Petugas lapangan sedang memperbaiki di lokasi." },
      { status: "menunggu_cek_bukti", arti: "Foto bukti sesudah perbaikan sedang diperiksa otomatis oleh AI." },
      { status: "perlu_tinjau_bukti", arti: "Hasil cek AI meragukan, jadi Admin Kota meninjau sebelum disahkan." },
      { status: "foto_ulang", arti: "Foto bukti kurang jelas; petugas diminta memotret ulang di lokasi." },
      { status: "dibuka_kembali", arti: "Warga menilai hasil belum beres, penanganan dibuka ulang." },
    ],
  },
  {
    tahap: `Tahap 4–5 · ${KETERANGAN_TAHAP_KINI[3]}, lalu ${KETERANGAN_TAHAP_KINI[4].toLowerCase()}`,
    isi: [
      { status: "selesai", arti: "Perbaikan disahkan; pelapor dapat menilai hasilnya dalam 14 hari." },
      { status: "selesai_terverifikasi", arti: "Tuntas: dikonfirmasi warga atau melewati masa tanggapan 14 hari." },
    ],
  },
];

function topikUntuk(mode: ModeBantuan): Topik[] {
  const w = mode === "warga";
  return [
    {
      id: "melapor",
      judul: "Cara melapor & foto",
      tanya: [
        w
          ? {
              t: "Bagaimana cara tercepat mengisi foto dan lokasi saat melapor?",
              j: "Ambil foto langsung atau seret berkas gambar ke area unggah, lalu ketik nama jalan, sekolah, puskesmas, atau taman di kolom cari peta dan geser pin ke titik persisnya.",
              tautan: { label: "Buka Buat Laporan", href: "/warga/lapor" },
            }
          : {
              t: "Apakah tamu tanpa login bisa membuat laporan baru?",
              j: "Tamu dapat menelusuri peta, detail aduan, dan statistik tanpa masuk. Untuk mengirim laporan baru atau mendukung aduan yang sudah ada, Anda perlu masuk atau daftar sebagai warga.",
              tautan: { label: "Masuk atau daftar", href: "/masuk" },
            },
        {
          t: "Foto seperti apa yang diterima sistem?",
          j: "Foto kondisi terkini di lokasi (JPEG/WebP, maks. 2 MB) dengan GPS aktif. Swafoto, foto layar, atau gambar gelap/tidak jelas otomatis ditandai atau ditolak.",
        },
        {
          t: "Mengapa disarankan memotret langsung dari kamera di lokasi?",
          j: "Foto langsung merekam koordinat GPS dan waktu pengambilan, sehingga titik kerusakan lebih akurat dan cepat diverifikasi.",
        },
        {
          t: "Apakah bisa mencari alamat atau memindahkan pin secara manual?",
          j: "Bisa. Di peta buat laporan, ketik nama jalan atau tempat di Semarang, lalu geser pin ke titik persisnya.",
        },
      ],
    },
    {
      id: "ganda",
      judul: "AI & laporan ganda",
      tanya: [
        {
          t: "Apa fungsi tombol Isi Otomatis (AI) saat melapor?",
          j: "AI membaca foto untuk menyarankan kategori, jenis kerusakan, tingkat keparahan (1–5), dan deskripsi awal. Semuanya tetap bisa Anda sunting sebelum dikirim.",
        },
        {
          t: "Kerusakan yang sama sudah dilaporkan orang lain. Apa yang harus saya lakukan?",
          j: "Pilih “Saya juga mengalami” pada aduan tersebut. Bila ada aduan aktif sejenis dalam radius 20 m, sistem juga menawarkannya saat Anda melapor. Jumlah pelapor menaikkan skor prioritas, sehingga lebih cepat ditangani daripada laporan baru.",
          tautan: w ? { label: "Lihat semua aduan", href: "/warga/semua-laporan" } : { label: "Cari aduan", href: "/aduan" },
        },
        ...(w
          ? [
              {
                t: "Apakah dukungan saya juga muncul di Laporanku?",
                j: "Ya. Laporan yang Anda buat maupun yang Anda dukung tampil di Laporanku lengkap dengan perkembangan penanganannya.",
                tautan: { label: "Buka Laporanku", href: "/warga/laporanku" },
              },
            ]
          : []),
        {
          t: "Apa beda nomor laporan ADU-… dan kode aduan ADH-…?",
          j: "ADU-… adalah tanda terima kiriman laporan. ADH-… terbit setelah laporan lolos pemeriksaan dan menjadi aduan resmi yang bisa dipantau publik.",
        },
      ],
    },
    {
      id: "perbaikan",
      judul: "Perbaikan & penilaian",
      tanya: [
        {
          t: "Mengapa dinas tidak bisa menutup aduan sendiri?",
          j: "Petugas wajib mengunggah foto sesudah perbaikan langsung dari kamera di lokasi (≤ 30 m). Foto itu dibandingkan AI dengan foto awal; bila meragukan, Admin Kota yang memutuskan.",
        },
        {
          t: "Bagaimana jika menurut warga perbaikannya belum beres?",
          j: "Setelah Selesai, pelapor punya 14 hari untuk menilai. Memilih “Belum beres” membuka laporan baru yang otomatis tertaut ke aduan lama untuk ditangani ulang.",
          tautan: w ? { label: "Nilai di Laporanku", href: "/warga/laporanku?tab=nilai" } : undefined,
        },
        {
          t: "Bagaimana urutan prioritas penanganan ditentukan?",
          j: "Setiap aduan mendapat skor 0–100 dari keparahan, kedekatan dengan lokasi penting (sekolah, RS, jalan utama), jumlah pelapor, dan umur laporan.",
          tautan: { label: "Lihat bobot prioritas", href: "/statistik" },
        },
      ],
    },
    {
      id: "privasi",
      judul: "Privasi & darurat",
      tanya: [
        {
          t: "Apakah nama atau nomor kontak pelapor terlihat oleh publik?",
          j: "Tidak. Publik hanya melihat kode aduan, kategori, lokasi, status, foto yang disamarkan, dan jumlah pelapor.",
        },
        {
          t: "Ke mana melapor jika kondisinya darurat?",
          j: "Untuk keadaan yang membahayakan keselamatan, seperti pohon tumbang menimpa jalan atau banjir mendadak, segera hubungi layanan darurat 112. ADUHAI untuk kerusakan yang bisa dijadwalkan perbaikannya.",
        },
      ],
    },
  ];
}

function pintasanUntuk(mode: ModeBantuan) {
  return mode === "warga"
    ? [
        { judul: "Buat laporan", isi: "Foto, titik lokasi, kirim. Kurang dari 2 menit.", href: "/warga/lapor" },
        { judul: "Pantau laporan saya", isi: "Lihat tahap penanganan di Laporanku.", href: "/warga/laporanku" },
        { judul: "Nilai hasil perbaikan", isi: "Beres atau belum? Waktunya 14 hari.", href: "/warga/laporanku?tab=nilai" },
      ]
    : [
        { judul: "Cara melapor", isi: "Masuk sebagai warga, foto kerusakan, kirim.", href: "#topik-melapor" },
        { judul: "Lacak aduan", isi: "Cari dengan kode ADH-… atau nama jalan.", href: "/aduan" },
        { judul: "Arti status aduan", isi: "Apa maksud tiap label dan tahap.", href: "#topik-status" },
      ];
}

function normalTeks(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/\p{Diacritic}/gu, "");
}

/** Pusat bantuan tamu & warga: satu tampilan, isi menyesuaikan peran. */
export function BantuanPublikClient({ mode = "tamu" }: { mode?: ModeBantuan }) {
  const topik = React.useMemo(() => topikUntuk(mode), [mode]);
  const [cari, setCari] = React.useState("");
  const [topikAktif, setTopikAktif] = React.useState("semua");
  const q = normalTeks(cari.trim());

  const topikTersaring = topik
    .map((t) => ({ ...t, tanya: q ? t.tanya.filter((x) => normalTeks(`${t.judul} ${x.t} ${x.j}`).includes(q)) : t.tanya }))
    .filter((t) => t.tanya.length > 0 && (q || topikAktif === "semua" || topikAktif === t.id));
  const kamusTersaring = KAMUS_STATUS.map((g) => ({
    ...g,
    isi: g.isi.filter((k) => !q || normalTeks(`status ${g.tahap} ${k.status.replace(/_/g, " ")} ${k.arti}`).includes(q)),
  })).filter((g) => g.isi.length > 0);
  const tampilKamus = kamusTersaring.length > 0 && (q || topikAktif === "semua" || topikAktif === "status");
  const totalJawaban =
    topikTersaring.reduce((n, t) => n + t.tanya.length, 0) + (q && tampilKamus ? kamusTersaring.reduce((n, g) => n + g.isi.length, 0) : 0);

  const daftarTopik = [
    { id: "semua", judul: "Semua topik" },
    ...topik.slice(0, 2).map((t) => ({ id: t.id, judul: t.judul })),
    { id: "status", judul: "Arti status aduan" },
    ...topik.slice(2).map((t) => ({ id: t.id, judul: t.judul })),
  ];

  // Sorotan topik: satu penanda yang diukur & meluncur (seperti garis menu), bukan latar per tombol.
  const daftarRef = React.useRef<HTMLUListElement>(null);
  const [sorot, setSorot] = React.useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [animasikan, setAnimasikan] = React.useState(false);
  const idSorot = q ? null : topikAktif;
  React.useLayoutEffect(() => {
    const ul = daftarRef.current;
    if (!ul) return;
    const ukur = () => {
      const el = idSorot ? ul.querySelector<HTMLElement>(`[data-topik="${idSorot}"]`) : null;
      if (!el) return setSorot(null);
      const a = ul.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      setSorot({ x: b.left - a.left + ul.scrollLeft, y: b.top - a.top, w: b.width, h: b.height });
    };
    ukur();
    const ro = new ResizeObserver(ukur);
    ro.observe(ul);
    return () => ro.disconnect();
  }, [idSorot]);
  React.useEffect(() => {
    const r = requestAnimationFrame(() => setAnimasikan(true));
    return () => cancelAnimationFrame(r);
  }, []);

  const pilihTopik = (id: string) => {
    setTopikAktif(id);
    setCari("");
  };

  const kamus = tampilKamus && (
    <Muncul>
    <section id="topik-status" aria-labelledby="judul-status" className="scroll-mt-28">
      <JudulTopik id="judul-status" judul="Arti status aduan" />
      <div className="overflow-hidden rounded-large border border-border bg-card shadow-card">
        {kamusTersaring.map((g) => (
          <div key={g.tahap} className="border-b border-border last:border-b-0">
            <p className="bg-subtle/60 px-5 py-2 text-[12px] font-semibold text-fg-muted-strong">{g.tahap}</p>
            <ul className="divide-y divide-border">
              {g.isi.map((k) => (
                <li key={k.status} className="grid gap-1.5 px-5 py-3 sm:grid-cols-[200px_1fr] sm:items-center sm:gap-4">
                  <span>
                    <StatusBadgePublik status={k.status} belumTerverifikasi={k.belum ?? false} />
                  </span>
                  <span className="text-[14px] leading-relaxed text-fg-muted-strong">{k.arti}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
    </Muncul>
  );

  return (
    <>
      <PitaKepala>
        <Muncul segera className="w-full max-w-3xl py-2">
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
              placeholder="Cari jawaban, misal: foto ditolak"
              aria-label="Cari jawaban bantuan"
              className="h-14 w-full rounded-large border-0 bg-white pl-12 pr-12 text-[15px] text-fg shadow-[0_16px_40px_-16px_rgb(0_0_0/0.45)] placeholder:text-fg-muted focus:outline-none focus:ring-4 focus:ring-white/25 [&::-webkit-search-cancel-button]:hidden"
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
        </Muncul>
        <IlustrasiTanya />
      </PitaKepala>

      <div className="wadah space-y-10 py-8 text-fg sm:py-10">
        {/* Pintasan tugas paling umum */}
        {!q && (
          <section aria-label="Mulai dari sini">
            <ul className="grid gap-3 sm:grid-cols-3">
              {pintasanUntuk(mode).map((p, i) => (
                <Muncul as="li" segera tunda={0.1 + i * 0.07} key={p.judul}>
                  <Link
                    href={p.href}
                    className="group flex h-full items-start justify-between gap-3 rounded-card border border-border bg-card p-4 shadow-2xs transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-card"
                  >
                    <span>
                      <span className="block text-[15px] font-semibold text-fg">{p.judul}</span>
                      <span className="mt-0.5 block text-[13.5px] leading-relaxed text-fg-muted-strong">{p.isi}</span>
                    </span>
                    <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-brand transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </Muncul>
              ))}
            </ul>
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
          <aside className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:self-start">
            <Muncul segera tunda={0.2}>
            <nav aria-label="Topik bantuan" className="lg:rounded-large lg:border lg:border-border lg:bg-card lg:p-2 lg:shadow-card">
              <p className="mb-1 hidden px-3 pt-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-fg-muted lg:block">Topik</p>
              <ul ref={daftarRef} className="relative -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-0">
                {sorot && (
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-0 rounded-full bg-brand lg:rounded-control"
                    initial={false}
                    animate={{ x: sorot.x, y: sorot.y, width: sorot.w, height: sorot.h }}
                    transition={animasikan ? { type: "spring", stiffness: 420, damping: 36 } : { duration: 0 }}
                  />
                )}
                {daftarTopik.map((t) => {
                  const aktif = !q && topikAktif === t.id;
                  return (
                    <li key={t.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => pilihTopik(t.id)}
                        aria-pressed={aktif}
                        data-topik={t.id}
                        className={cn(
                          "relative w-full cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-2 text-left text-[13.5px] font-medium transition-colors duration-200 lg:rounded-control lg:border-transparent",
                          aktif
                            ? "border-transparent bg-transparent text-white"
                            : "border-border bg-card text-fg-muted-strong hover:bg-subtle hover:text-fg lg:bg-transparent",
                        )}
                      >
                        {t.judul}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
            </Muncul>

            {/* Darurat: ringkas, tetap terlihat */}
            <Muncul segera tunda={0.3} className="rounded-card border border-status-bahaya-fg/20 bg-status-bahaya-bg p-4 text-status-bahaya-fg">
              <p className="flex items-center gap-2 text-[14px] font-semibold">
                <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                Kondisi darurat?
              </p>
              <p className="mt-1 text-[13px] leading-relaxed">
                Pohon tumbang, tiang roboh, atau banjir yang membahayakan: jangan lapor di sini.
              </p>
              <a
                href="tel:112"
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-control bg-status-bahaya-fg px-3.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                Hubungi 112
              </a>
            </Muncul>
          </aside>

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

            <motion.div
              key={q ? "cari" : topikAktif}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-8"
            >
            {q && totalJawaban === 0 ? (
              <p className="rounded-large border border-border bg-card px-5 py-10 text-center text-[14px] text-fg-muted shadow-card">
                Coba kata kunci lain seperti &ldquo;foto&rdquo;, &ldquo;AI&rdquo;, atau &ldquo;status&rdquo;.
              </p>
            ) : (
              <>
                {topikTersaring
                  .filter((t) => topik.findIndex((x) => x.id === t.id) < 2)
                  .map((t) => (
                    <BagianTopik key={t.id} topik={t} terbuka={!!q} />
                  ))}
                {kamus}
                {topikTersaring
                  .filter((t) => topik.findIndex((x) => x.id === t.id) >= 2)
                  .map((t) => (
                    <BagianTopik key={t.id} topik={t} terbuka={!!q} />
                  ))}
              </>
            )}
            </motion.div>

            {/* Masih butuh bantuan */}
            <Muncul>
            <section aria-labelledby="judul-kontak" className="rounded-large border border-border bg-card p-5 shadow-card sm:p-6">
              <h2 id="judul-kontak" className="text-[17px] font-bold text-fg">
                Masih butuh bantuan?
              </h2>
              <p className="mt-1 text-[14px] text-fg-muted-strong">Hubungi layanan ADUHAI Pemerintah Kota Semarang.</p>
              <ul className="mt-4 grid gap-3 text-[14px] text-fg sm:grid-cols-3">
                <li className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand/70" aria-hidden="true" />
                  <a href="tel:+62880922322321" className="font-medium hover:text-brand hover:underline">
                    +62-8809-2232-2321
                  </a>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-brand/70" aria-hidden="true" />
                  <span>Senin–Jumat, 08.00–16.00 WIB</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand/70" aria-hidden="true" />
                  <span>Jl. Prof. H. Soedarto, S.H., Tembalang, Semarang 50275</span>
                </li>
              </ul>
            </section>
            </Muncul>
          </div>
        </div>
      </div>

      {mode === "tamu" && <AjakanMasuk />}
    </>
  );
}

function JudulTopik({ id, judul, jumlah }: { id: string; judul: string; jumlah?: number }) {
  return (
    <h2 id={id} className="mb-3 flex items-baseline gap-2 text-[17px] font-bold text-fg">
      {judul}
      {jumlah !== undefined && <span className="text-[13px] font-medium tabular-nums text-fg-muted">{jumlah}</span>}
    </h2>
  );
}

function BagianTopik({ topik, terbuka }: { topik: Topik; terbuka: boolean }) {
  return (
    <Muncul>
    <section id={`topik-${topik.id}`} aria-labelledby={`judul-${topik.id}`} className="scroll-mt-28">
      <JudulTopik id={`judul-${topik.id}`} judul={topik.judul} jumlah={topik.tanya.length} />
      <div className="divide-y divide-border overflow-hidden rounded-large border border-border bg-card shadow-card">
        {topik.tanya.map((x) => (
          <ItemTanya key={x.t} tanya={x} terbukaPaksa={terbuka} />
        ))}
      </div>
    </section>
    </Muncul>
  );
}

/** Tanya-jawab yang membuka dengan halus (tinggi via grid-rows), bukan melompat seperti <details>. */
function ItemTanya({ tanya, terbukaPaksa }: { tanya: Tanya; terbukaPaksa: boolean }) {
  const [buka, setBuka] = React.useState(false);
  const id = React.useId();
  const terbuka = buka || terbukaPaksa;
  return (
    <div>
      <button
        type="button"
        aria-expanded={terbuka}
        aria-controls={id}
        onClick={() => setBuka((b) => !b)}
        className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-[14.5px] font-semibold text-fg transition-colors hover:bg-subtle/60"
      >
        <span>{tanya.t}</span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200", terbuka && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      <div
        id={id}
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none",
          terbuka ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden" inert={!terbuka}>
          <div className="px-5 pb-4">
            <p className="max-w-[68ch] text-[14px] leading-relaxed text-fg-muted-strong">{tanya.j}</p>
            {tanya.tautan && (
              <Link
                href={tanya.tautan.href}
                className="mt-2 inline-flex items-center gap-1 text-[13.5px] font-semibold text-brand underline-offset-4 hover:underline"
              >
                {tanya.tautan.label}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Ilustrasi header: potongan tanya-jawab nyata (bukan gambar dekoratif), hanya di desktop. */
function IlustrasiTanya() {
  return (
    <div aria-hidden="true" className="relative hidden h-[200px] w-[380px] shrink-0 select-none lg:block">
      <Apung tunda={0.15} className="absolute right-[120px] top-0">
        <div className="flex max-w-[250px] items-start gap-2.5 rounded-[18px] rounded-br-md bg-white/12 px-4 py-3 text-[13.5px] leading-snug text-white ring-1 ring-white/20">
          <MessageCircleQuestion className="mt-0.5 h-4 w-4 shrink-0 text-[#BFDBFE]" />
          Kenapa laporan saya belum terverifikasi?
        </div>
      </Apung>
      <Apung tunda={0.4} className="absolute bottom-2 right-0">
        <div className="w-[290px] rounded-[18px] rounded-tl-md bg-white p-4 text-fg shadow-[0_24px_48px_-20px_rgb(0_0_0/0.55)]">
          <div className="flex items-center justify-between">
            <StatusBadgePublik status="menunggu_verifikasi" belumTerverifikasi />
            <span className="text-[11px] font-medium text-fg-muted">Tahap 1/5</span>
          </div>
          <p className="mt-2.5 text-[13px] leading-relaxed text-fg-muted-strong">
            Laporan sudah masuk dan menunggu pemeriksaan awal oleh Admin Kota.
          </p>
          <div className="mt-3 flex gap-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className={cn("h-1.5 flex-1 rounded-full", i === 0 ? "bg-brand" : "bg-subtle")} />
            ))}
          </div>
        </div>
      </Apung>
    </div>
  );
}

/** Masuk (lapisan luar) dan mengambang (lapisan dalam) dipisah agar tidak saling menimpa sumbu y. */
function Apung({ tunda, className, children }: { tunda: number; className: string; children: React.ReactNode }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7, delay: tunda, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 6, delay: tunda + 0.7, repeat: Infinity, ease: "easeInOut" }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
