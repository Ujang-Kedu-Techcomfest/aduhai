"use client";

import * as React from "react";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileCheck2,
  FileText,
  Inbox,
  RotateCcw,
  Wrench,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PrioritasBadge,
  Select,
  useToast,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import type { AduanRingkas } from "@/server/dal/aduan";

export type StatistikDashboardAdmin = {
  totalAduan: number;
  menungguVerifikasi: number;
  dikerjakanOpd: number;
  selesai: number;
  buktiPerluDitinjau: number;
  laporanGanda: number;
  perpanjanganMenunggu: number;
  skorTertinggiMasuk: number | null;
  tanggalHariIni: string;
};

function AngkaNaik({ nilai }: { nilai: number }) {
  const kurangiGerak = useReducedMotion();
  const [tampil, setTampil] = React.useState(nilai);

  React.useEffect(() => {
    if (kurangiGerak || nilai === 0) return;
    let frame = 0;
    const durasi = 700;
    const mulai = performance.now();
    function tick(now: number) {
      const t = Math.min((now - mulai) / durasi, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setTampil(Math.round(nilai * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [nilai, kurangiGerak]);

  return (
    <span className="tabular-nums">
      {kurangiGerak || nilai === 0 ? nilai : tampil}
    </span>
  );
}

const KINERJA_OPD_CONTOH = [
  { nama: "1. Dinas Pekerjaan Umum", persen: 91 },
  { nama: "2. Dinas Perhubungan", persen: 86 },
  { nama: "3. Dinas Lingkungan Hidup", persen: 82 },
  { nama: "4. Disperkim", persen: 78 },
  { nama: "5. Dinas Penataan Ruang", persen: 74 },
];

function warnaBarKinerja(persen: number): string {
  if (persen >= 85) return "bg-kinerja-tinggi-bar";
  if (persen >= 75) return "bg-kinerja-sedang-bar";
  return "bg-kinerja-rendah-bar";
}

export function DashboardAdmin({
  namaAdmin,
  statistik,
  daftarAduan,
}: {
  namaAdmin: string;
  statistik: StatistikDashboardAdmin;
  daftarAduan: AduanRingkas[];
}) {
  const { tampilkanToast } = useToast();
  const [periode, setPeriode] = React.useState("7h");
  const [filterStatusPeta, setFilterStatusPeta] = React.useState("semua");

  const ctaSambutan =
    statistik.menungguVerifikasi > 0
      ? {
          label: "Mulai Verifikasi",
          href: "/admin/laporan-masuk",
          ringkasan: `Ada ${statistik.menungguVerifikasi} laporan menunggu verifikasi dan ${statistik.buktiPerluDitinjau} bukti yang perlu ditinjau hari ini.`,
        }
      : statistik.buktiPerluDitinjau > 0
        ? {
            label: "Tinjau Bukti",
            href: "/admin/verifikasi-bukti",
            ringkasan: `Semua laporan masuk sudah diverifikasi. Ada ${statistik.buktiPerluDitinjau} bukti perbaikan yang menunggu keputusan Anda.`,
          }
        : {
            label: "Pantau Kinerja OPD",
            href: "/admin/kinerja",
            ringkasan:
              "Seluruh antrean laporan masuk dan verifikasi bukti saat ini sudah tertangani.",
          };

  function unduhCsv() {
    const header = ["Kode", "Kategori", "Status", "Skor Prioritas", "Alamat"];
    const rows = daftarAduan.map((a) => [
      a.kode,
      `"${a.kategoriNama.replace(/"/g, '""')}"`,
      a.status,
      String(a.skorPrioritas),
      `"${(a.alamat ?? "-").replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-aduhai-${periode}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    tampilkanToast({
      jenis: "sukses",
      pesan: `Mengunduh ${daftarAduan.length} data aduan (CSV).`,
    });
  }

  const kpi = [
    {
      judul: "Aduan masuk",
      nilai: statistik.totalAduan,
      sub: "Total aduan tercatat",
      ikon: FileText,
      ikonBox: "bg-status-info-bg text-status-info-fg",
    },
    {
      judul: "Menunggu verifikasi",
      nilai: statistik.menungguVerifikasi,
      sub: "Belum didisposisikan",
      ikon: Clock,
      ikonBox: "bg-status-menunggu-bg text-status-menunggu-fg",
    },
    {
      judul: "Dikerjakan OPD",
      nilai: statistik.dikerjakanOpd,
      sub: "Sudah didisposisikan",
      ikon: Wrench,
      ikonBox: "bg-status-dikerjakan-bg text-status-dikerjakan-fg",
    },
    {
      judul: "Selesai terverifikasi",
      nilai: statistik.selesai,
      sub: "Lolos cek sistem + AI",
      ikon: CheckCircle2,
      ikonBox: "bg-status-sukses-bg text-status-sukses-fg",
    },
    {
      judul: "Bukti perlu ditinjau",
      nilai: statistik.buktiPerluDitinjau,
      sub: "Menunggu keputusan admin",
      ikon: RotateCcw,
      ikonBox: "bg-status-bahaya-bg text-status-bahaya-fg",
    },
  ];

  const tindakan = [
    {
      judul: "Laporan menunggu verifikasi",
      sub:
        statistik.skorTertinggiMasuk !== null
          ? `Prioritas tertinggi: skor ${statistik.skorTertinggiMasuk}`
          : "Tidak ada antrean baru",
      jumlah: statistik.menungguVerifikasi,
      href: "/admin/laporan-masuk",
      ikon: Inbox,
      box: "bg-status-info-bg text-status-info-fg",
    },
    {
      judul: "Bukti perlu ditinjau",
      sub: "AI ragu menilai foto petugas",
      jumlah: statistik.buktiPerluDitinjau,
      href: "/admin/verifikasi-bukti",
      ikon: FileCheck2,
      box: "bg-status-menunggu-bg text-status-menunggu-fg",
    },
    {
      judul: "Laporan ganda terdeteksi",
      sub: "Saran digabung (radius 20 m)",
      jumlah: statistik.laporanGanda,
      href: "/admin/laporan-masuk?tab=kemungkinan_duplikat",
      ikon: Copy,
      box: "bg-subtle text-fg-muted-strong",
    },
    {
      judul: "Perpanjangan batas waktu",
      sub: "Menunggu persetujuan admin",
      jumlah: statistik.perpanjanganMenunggu,
      href: "/admin/notifikasi",
      ikon: Clock,
      box: "bg-status-bahaya-bg text-status-bahaya-fg",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-fg">
            Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-44">
            <Select
              id="filter-periode"
              value={periode}
              onValueChange={setPeriode}
              options={[
                { value: "7h", label: "7 hari terakhir" },
                { value: "30h", label: "30 hari terakhir" },
                { value: "semua", label: "Semua waktu" },
              ]}
            />
          </div>
          <Button variant="sekunder" onClick={unduhCsv}>
            <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Unduh Laporan</span>
          </Button>
        </div>
      </div>

      {/* Kartu Sambutan Adaptif */}
      <Card variant="welcome" className="p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-12 h-64 w-64 rounded-full border-[26px] border-white/[0.06]"
        />
        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-1">
            <h2 className="text-[24px] font-bold leading-tight tracking-tight sm:text-[26px]">
              Selamat datang, {namaAdmin}
            </h2>
            <p className="flex items-center gap-1.5 text-[13px] text-white/75">
              <Calendar className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              <span>{statistik.tanggalHariIni} · Kota Semarang</span>
            </p>
            <p className="pt-1.5 text-[14px] text-white/90">
              {ctaSambutan.ringkasan}
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 lg:items-end">
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              {[
                { label: "Laporan baru", n: statistik.menungguVerifikasi },
                { label: "Bukti perlu ditinjau", n: statistik.buktiPerluDitinjau },
                { label: "Perpanjangan", n: statistik.perpanjanganMenunggu },
              ].map((chip) => (
                <span
                  key={chip.label}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[12px] font-medium text-white",
                    chip.n === 0 && "opacity-70",
                  )}
                >
                  <strong className="font-semibold tabular-nums">{chip.n}</strong>
                  <span>{chip.label}</span>
                </span>
              ))}
            </div>

            <Link
              href={ctaSambutan.href}
              className="inline-flex h-10 items-center gap-2 rounded-control bg-card px-4 text-[14px] font-semibold text-brand transition-colors hover:bg-brand-soft active:scale-[0.98]"
            >
              <span>{ctaSambutan.label}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Card>

      {/* 5 KPI Cards */}
      <section
        aria-label="Ringkasan metrik utama"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        {kpi.map((item) => {
          const Ikon = item.ikon;
          return (
            <Card key={item.judul} className="p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-control",
                    item.ikonBox,
                  )}
                >
                  <Ikon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="text-[13px] font-medium text-fg-muted">
                  {item.judul}
                </span>
              </div>
              <p className="mt-3 text-[28px] font-bold leading-none tracking-tight text-fg">
                <AngkaNaik nilai={item.nilai} />
              </p>
              <p className="mt-2 text-[12px] text-fg-muted">{item.sub}</p>
            </Card>
          );
        })}
      </section>

      {/* Baris Tengah: Peta Sebaran & Perlu Tindakan Anda */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <CardTitle>Peta sebaran aduan</CardTitle>
            <div className="w-full sm:w-44">
              <Select
                id="peta-status-filter"
                value={filterStatusPeta}
                onValueChange={setFilterStatusPeta}
                options={[
                  { value: "semua", label: "Semua status" },
                  { value: "menunggu", label: "Menunggu verifikasi" },
                  { value: "dikerjakan", label: "Dalam pengerjaan" },
                  { value: "selesai", label: "Selesai" },
                ]}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Ilustrasi Peta Sebaran Semarang */}
            <div className="relative h-[280px] overflow-hidden rounded-card border border-border bg-[#EBF1F8] sm:h-[310px]">
              <svg
                viewBox="0 0 600 300"
                className="h-full w-full"
                aria-label="Peta sebaran aduan Kota Semarang"
              >
                <rect width="600" height="300" fill="#EBF1F8" />
                <ellipse cx="140" cy="180" rx="55" ry="30" fill="#DDE8D6" />
                <ellipse cx="440" cy="110" rx="60" ry="32" fill="#DDE8D6" />
                <path
                  d="M0 160 Q 180 120 330 155 T 600 130"
                  stroke="#FFFFFF"
                  strokeWidth="12"
                  fill="none"
                />
                <path
                  d="M210 0 Q 250 150 280 300"
                  stroke="#FFFFFF"
                  strokeWidth="10"
                  fill="none"
                />
                <path
                  d="M410 0 Q 390 160 440 300"
                  stroke="#FFFFFF"
                  strokeWidth="8"
                  fill="none"
                />
                {/* Label wilayah */}
                <text x="65" y="72" className="fill-fg-muted text-[10px] font-semibold">
                  NGALIYAN
                </text>
                <text x="275" y="165" className="fill-fg-muted text-[10px] font-semibold">
                  SEMARANG TENGAH
                </text>
                <text x="465" y="165" className="fill-fg-muted text-[10px] font-semibold">
                  PEDURUNGAN
                </text>
                <text x="270" y="275" className="fill-fg-muted text-[10px] font-semibold">
                  BANYUMANIK
                </text>
                <text x="440" y="275" className="fill-fg-muted text-[10px] font-semibold">
                  TEMBALANG
                </text>

                {/* Titik & klaster */}
                <circle cx="135" cy="115" r="6" fill="#A16207" />
                <circle cx="195" cy="135" r="6" fill="#1D4ED8" />
                <circle cx="255" cy="95" r="6" fill="#B91C1C" />
                <circle cx="330" cy="210" r="6" fill="#15803D" />
                <circle cx="485" cy="195" r="6" fill="#15803D" />

                <circle cx="260" cy="150" r="14" fill="#0F2C59" />
                <text
                  x="260"
                  y="154"
                  textAnchor="middle"
                  className="fill-white text-[11px] font-bold"
                >
                  {statistik.totalAduan}
                </text>
              </svg>

              {/* Kartu ringkas titik sorotan */}
              {daftarAduan[0] && (
                <div className="absolute right-3 top-3 max-w-[230px] rounded-control border border-border bg-card p-3 shadow-card">
                  <p className="truncate text-[12px] font-semibold text-fg">
                    {daftarAduan[0].kategoriNama}
                  </p>
                  <p className="truncate text-[11px] text-fg-muted">
                    {daftarAduan[0].alamat ?? "Kota Semarang"}
                  </p>
                  <div className="mt-2">
                    <PrioritasBadge skor={daftarAduan[0].skorPrioritas} awalan />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-fg-muted">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-accent-gold-strong" />
                  Menunggu verifikasi
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-status-dikerjakan-fg" />
                  Dalam pengerjaan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-status-sukses-fg" />
                  Selesai
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-status-bahaya-fg" />
                  Perlu perhatian
                </span>
              </div>
              <Link
                href="/admin/aduan"
                className="font-semibold text-brand hover:underline"
              >
                Buka Daftar Aduan →
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Panel Perlu Tindakan Anda */}
        <Card className="flex flex-col lg:col-span-5">
          <CardHeader>
            <CardTitle>Perlu tindakan Anda</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-4">
            <ul className="space-y-2.5">
              {tindakan.map((item) => {
                const Ikon = item.ikon;
                return (
                  <li key={item.judul}>
                    <Link
                      href={item.href}
                      className="flex items-center gap-3 rounded-control border border-border bg-card p-3 transition-all duration-[var(--duration-cepat)] hover:-translate-y-0.5 hover:border-selection-border hover:bg-selection-bg/35"
                    >
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-control",
                          item.box,
                        )}
                      >
                        <Ikon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-fg">
                          {item.judul}
                        </p>
                        <p className="truncate text-[12px] text-fg-muted">
                          {item.sub}
                        </p>
                      </div>
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-attention-bg px-2 text-[12px] font-semibold tabular-nums text-attention-fg">
                        {item.jumlah}
                      </span>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-fg-muted"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>

            <Link
              href="/admin/laporan-masuk"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"
            >
              <span>Buka Laporan Masuk</span>
              <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Baris Bawah: Tren & Kinerja OPD */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle>Tren aduan masuk vs selesai terverifikasi</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="w-full overflow-hidden">
              <svg
                viewBox="0 0 560 190"
                className="h-[190px] w-full"
                aria-label="Grafik tren aduan masuk dan selesai terverifikasi"
              >
                {[30, 75, 120, 165].map((y) => (
                  <line
                    key={y}
                    x1="36"
                    y1={y}
                    x2="544"
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                  />
                ))}
                <polyline
                  fill="none"
                  stroke="#0F2C59"
                  strokeWidth="2.5"
                  points="50,115 120,95 190,102 260,72 330,82 400,56 470,68 530,45"
                />
                <polyline
                  fill="none"
                  stroke="#7C93B8"
                  strokeWidth="2.5"
                  points="50,140 120,124 190,112 260,105 330,88 400,80 470,74 530,58"
                />
                {[
                  [50, 115],
                  [120, 95],
                  [190, 102],
                  [260, 72],
                  [330, 82],
                  [400, 56],
                  [470, 68],
                  [530, 45],
                ].map(([cx, cy], i) => (
                  <circle
                    key={`m-${i}`}
                    cx={cx}
                    cy={cy}
                    r="4"
                    fill="#FFFFFF"
                    stroke="#0F2C59"
                    strokeWidth="2.5"
                  />
                ))}
                {["M1", "M2", "M3", "M4", "M5", "M6", "M7", "M8"].map((lbl, i) => (
                  <text
                    key={lbl}
                    x={50 + i * 68.5}
                    y="184"
                    textAnchor="middle"
                    className="fill-fg-muted text-[11px]"
                  >
                    {lbl}
                  </text>
                ))}
              </svg>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-[12px] text-fg-muted">
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 bg-brand" />
                Aduan masuk
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-0.5 w-4 bg-kinerja-sedang-bar" />
                Selesai terverifikasi
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="flex flex-col lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Kinerja OPD</CardTitle>
            <span className="text-[12px] text-fg-muted">% lolos verifikasi</span>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-4">
            <ul className="space-y-3.5">
              {KINERJA_OPD_CONTOH.map((row) => (
                <li key={row.nama} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="truncate font-medium text-fg">{row.nama}</span>
                    <span className="font-semibold tabular-nums text-fg">
                      {row.persen}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className={cn("h-full rounded-full", warnaBarKinerja(row.persen))}
                      style={{ width: `${row.persen}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>

            <Link
              href="/admin/kinerja"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"
            >
              <span>Lihat kinerja semua OPD</span>
              <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
