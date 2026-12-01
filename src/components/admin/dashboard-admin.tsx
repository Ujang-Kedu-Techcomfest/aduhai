"use client";

import * as React from "react";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileText,
  Filter,
  Inbox,
  RotateCcw,
  Scale,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Card, useToast } from "@/components/ui";
import { tingkatPrioritas, type TingkatPrioritas } from "@/domain/prioritas";
import { cn } from "@/lib/cn";
import type { AduanRingkas } from "@/server/dal/aduan";

const LABEL_PRIORITAS: Record<
  TingkatPrioritas,
  { label: string; kelas: string }
> = {
  kritis: {
    label: "Kritis",
    kelas: "bg-prioritas-kritis-bg text-prioritas-kritis-fg",
  },
  tinggi: {
    label: "Tinggi",
    kelas: "bg-prioritas-tinggi-bg text-prioritas-tinggi-fg",
  },
  sedang: {
    label: "Sedang",
    kelas: "bg-prioritas-sedang-bg text-prioritas-sedang-fg",
  },
  rendah: {
    label: "Rendah",
    kelas: "bg-prioritas-rendah-bg text-prioritas-rendah-fg",
  },
};

function infoPrioritas(skor: number) {
  return LABEL_PRIORITAS[tingkatPrioritas(skor)];
}

export type StatistikDashboardAdmin = {
  totalAduan: number;
  menungguVerifikasi: number;
  dikerjakanOpd: number;
  selesai: number;
  laporanUlang: number;
  buktiPerluDitinjau: number;
  lewatBatasWaktu: number;
  hariTerlambatTerlama: number | null;
  laporanGanda: number;
  perpanjanganMenunggu: number;
  skorTertinggiMasuk: number | null;
  sapaan: string;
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

function DropdownFilterRingkas({
  ikon: Ikon,
  nilai,
  onPilih,
  opsi,
  ariaLabel,
}: {
  ikon: LucideIcon;
  nilai: string;
  onPilih: (v: string) => void;
  opsi: Array<{ value: string; label: string }>;
  ariaLabel: string;
}) {
  const [terbuka, setTerbuka] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const terpilih = opsi.find((o) => o.value === nilai) ?? opsi[0];

  React.useEffect(() => {
    if (!terbuka) return;
    function klikLuar(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setTerbuka(false);
      }
    }
    function tekanEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setTerbuka(false);
    }
    document.addEventListener("mousedown", klikLuar);
    document.addEventListener("keydown", tekanEsc);
    return () => {
      document.removeEventListener("mousedown", klikLuar);
      document.removeEventListener("keydown", tekanEsc);
    };
  }, [terbuka]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={terbuka}
        onClick={() => setTerbuka((v) => !v)}
        className={cn(
          "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-border bg-card px-4 text-[14px] font-medium leading-[normal] text-fg transition-colors hover:bg-subtle md:h-[39px]",
          terbuka && "border-selection-border bg-subtle",
        )}
      >
        <Ikon className="h-4 w-4 shrink-0 text-fg" strokeWidth={2} aria-hidden="true" />
        <span className="whitespace-nowrap">{terpilih.label}</span>
      </button>

      {terbuka && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 z-30 mt-1.5 min-w-[196px] rounded-[10px] border border-border bg-card p-1 shadow-card"
        >
          {opsi.map((item) => {
            const aktif = item.value === nilai;
            return (
              <button
                key={item.value}
                type="button"
                role="option"
                aria-selected={aktif}
                onClick={() => {
                  onPilih(item.value);
                  setTerbuka(false);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-[7px] px-3 py-2 text-left text-[13px] transition-colors",
                  aktif
                    ? "bg-selection-bg font-semibold text-brand"
                    : "font-medium text-fg hover:bg-subtle",
                )}
              >
                <span>{item.label}</span>
                {aktif && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-brand" strokeWidth={2.2} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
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

const LABEL_KECAMATAN_PETA = [
  { nama: "NGALIYAN", left: 53.6, top: 90 },
  { nama: "SEMARANG UTARA", left: 268, top: 79.2 },
  { nama: "GENUK", left: 522.6, top: 75.6 },
  { nama: "SEMARANG TENGAH", left: 288.1, top: 208.8 },
  { nama: "GUNUNGPATI", left: 53.6, top: 324 },
  { nama: "BANYUMANIK", left: 301.5, top: 331.2 },
  { nama: "TEMBALANG", left: 522.6, top: 331.2 },
  { nama: "PEDURUNGAN", left: 576.2, top: 216 },
];

const SUMBU_X_TREN = [
  { label: "M1", left: 29 },
  { label: "M2", left: 117.36 },
  { label: "M3", left: 205.71 },
  { label: "M4", left: 294.57 },
  { label: "M5", left: 383.93 },
  { label: "M6", left: 472.29 },
  { label: "M7", left: 561.64 },
  { label: "M8", left: 650 },
];

const SUMBU_Y_TREN = [
  { label: "80", top: 5 },
  { label: "60", top: 50.5 },
  { label: "40", top: 96 },
  { label: "20", top: 141.5 },
  { label: "0", top: 187 },
];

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
  const [filterOpdPeta, setFilterOpdPeta] = React.useState("semua");
  const [filterKategoriTren, setFilterKategoriTren] = React.useState("semua");
  const [skalaPeta, setSkalaPeta] = React.useState(1);

  const namaDepan = namaAdmin.trim().split(/\s+/)[0] || namaAdmin;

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
            label: "Mulai Verifikasi",
            href: "/admin/laporan-masuk",
            ringkasan: `Ada ${statistik.menungguVerifikasi} laporan menunggu verifikasi dan ${statistik.buktiPerluDitinjau} bukti yang perlu ditinjau hari ini.`,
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

  const aduanTersaringPeta = React.useMemo(() => {
    return daftarAduan.filter((a) => {
      if (filterStatusPeta === "menunggu" && a.status !== "menunggu_verifikasi") {
        return false;
      }
      if (
        filterStatusPeta === "dikerjakan" &&
        !["didisposisikan", "dikerjakan"].includes(a.status)
      ) {
        return false;
      }
      if (
        filterStatusPeta === "cek_ai" &&
        !["menunggu_cek_bukti", "perlu_tinjau_bukti"].includes(a.status)
      ) {
        return false;
      }
      if (
        filterStatusPeta === "selesai" &&
        !["selesai", "selesai_terverifikasi"].includes(a.status)
      ) {
        return false;
      }
      if (filterStatusPeta === "ulang" && a.status !== "dibuka_kembali") {
        return false;
      }
      return true;
    });
  }, [daftarAduan, filterStatusPeta]);

  const sorotanPeta = aduanTersaringPeta[0] ?? daftarAduan[0] ?? null;
  const infoPrioritasSorotan = infoPrioritas(sorotanPeta?.skorPrioritas ?? 86);

  const kpi = [
    {
      judul: "Aduan masuk",
      nilai: statistik.totalAduan,
      sub: "Laporan baru dari warga · ±0% dari pekan lalu",
      ikon: FileText,
      ikonTile: "bg-[#E0E7F1] text-[#0F2C59]",
    },
    {
      judul: "Menunggu verifikasi",
      nilai: statistik.menungguVerifikasi,
      sub: "Belum didisposisikan · ±0% dari pekan lalu",
      ikon: Clock,
      ikonTile: "bg-[#FEF3C7] text-[#854D0E]",
    },
    {
      judul: "Dikerjakan OPD",
      nilai: statistik.dikerjakanOpd,
      sub: "Sudah didisposisikan · ±0% dari pekan lalu",
      ikon: Wrench,
      ikonTile: "bg-[#DBEAFE] text-[#1D4ED8]",
    },
    {
      judul: "Selesai terverifikasi",
      nilai: statistik.selesai,
      sub: "Lolos cek AI · kepuasan warga ★ 4,6",
      ikon: ShieldCheck,
      ikonTile: "bg-[#DCFCE7] text-[#15803D]",
    },
    {
      judul: "Laporan ulang",
      nilai: statistik.laporanUlang,
      sub: "Warga menilai belum beres & melapor lagi",
      ikon: RotateCcw,
      ikonTile: "bg-[#FEE2E2] text-[#B91C1C]",
    },
  ];

  const subPrioritasTertinggi =
    statistik.skorTertinggiMasuk !== null
      ? `Prioritas tertinggi: skor ${statistik.skorTertinggiMasuk} (${infoPrioritas(statistik.skorTertinggiMasuk).label})`
      : "Tidak ada antrean baru";

  const tindakan = [
    {
      judul: "Laporan menunggu verifikasi",
      sub: subPrioritasTertinggi,
      jumlah: statistik.menungguVerifikasi,
      href: "/admin/laporan-masuk",
      ikon: Inbox,
      tile: "bg-[#E0E7F1] text-[#0F2C59]",
    },
    {
      judul: "Bukti perlu ditinjau",
      sub: "AI ragu menilai foto petugas",
      jumlah: statistik.buktiPerluDitinjau,
      href: "/admin/verifikasi-bukti",
      ikon: Scale,
      tile: "bg-[#FEF3C7] text-[#854D0E]",
    },
    {
      judul: "Aduan melewati batas waktu",
      sub:
        statistik.hariTerlambatTerlama !== null
          ? `Terlama: ${statistik.hariTerlambatTerlama} hari`
          : "Tidak ada aduan melewati batas",
      jumlah: statistik.lewatBatasWaktu,
      href: "/admin/aduan?filter=terlambat",
      ikon: Clock,
      tile: "bg-[#FEE2E2] text-[#B91C1C]",
    },
    {
      judul: "Laporan ganda terdeteksi",
      sub: "Saran digabung (radius 20 m)",
      jumlah: statistik.laporanGanda,
      href: "/admin/laporan-masuk?tab=kemungkinan_duplikat",
      ikon: Copy,
      tile: "bg-[#E0E7F1] text-[#0F2C59]",
    },
    {
      judul: "Laporan ulang (belum beres)",
      sub: "Warga melapor lagi setelah Selesai",
      jumlah: statistik.laporanUlang,
      href: "/admin/aduan?status=dibuka_kembali",
      ikon: AlertTriangle,
      tile: "bg-[#FEE2E2] text-[#B91C1C]",
    },
  ];

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Row 1: Page Header (tinggi 39px di desktop sesuai Figma) */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <h1 className="text-[28px] font-bold leading-[34px] text-fg">
          Dashboard
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <DropdownFilterRingkas
            ikon={Calendar}
            nilai={periode}
            onPilih={setPeriode}
            ariaLabel="Pilih rentang waktu"
            opsi={[
              { value: "7h", label: "7 hari terakhir" },
              { value: "30h", label: "30 hari terakhir" },
              { value: "90h", label: "90 hari terakhir" },
              { value: "semua", label: "Semua waktu" },
            ]}
          />
          <button
            type="button"
            onClick={unduhCsv}
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-border bg-card px-4 text-[14px] font-medium leading-[normal] text-fg transition-colors hover:bg-subtle active:scale-[0.98] md:h-[39px]"
          >
            <Download className="h-4 w-4 shrink-0 text-fg" strokeWidth={2} aria-hidden="true" />
            <span>Unduh Laporan</span>
          </button>
        </div>
      </div>

      {/* Row 2: Kartu Sambutan Adaptif (tinggi 148px di desktop, pil 35px, tombol 41px) */}
      <div className="relative overflow-hidden rounded-[16px] bg-gradient-to-r from-[#14386F] to-[#0A1F40] px-5 py-6 text-white shadow-card sm:px-8 sm:py-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/admin/welcome-ellipse.svg"
          alt=""
          width={320}
          height={320}
          aria-hidden="true"
          className="pointer-events-none absolute -top-[150px] right-[48px] hidden max-w-none select-none sm:block"
        />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center lg:gap-8">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h2 className="text-[24px] font-bold leading-[31px] text-white sm:text-[26px]">
              {statistik.sapaan}, {namaDepan}
            </h2>
            <p className="text-[13px] font-normal leading-[16px] text-white/70">
              {statistik.tanggalHariIni} · Kota Semarang
            </p>
            <p className="pt-1.5 text-[15px] font-medium leading-[18px] text-white/[0.92]">
              {ctaSambutan.ringkasan}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-4 lg:items-end">
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              {[
                {
                  label: "Laporan baru",
                  n: statistik.menungguVerifikasi,
                  href: "/admin/laporan-masuk",
                },
                {
                  label: "Bukti perlu ditinjau",
                  n: statistik.buktiPerluDitinjau,
                  href: "/admin/verifikasi-bukti",
                },
                {
                  label: "Lewat batas waktu",
                  n: statistik.lewatBatasWaktu,
                  href: "/admin/aduan?filter=terlambat",
                },
              ].map((chip) => (
                <Link
                  key={chip.label}
                  href={chip.href}
                  className="inline-flex h-[35px] items-center gap-1.5 rounded-full border border-white/[0.18] bg-white/[0.12] px-3 transition-colors hover:bg-white/[0.18]"
                >
                  <strong className="text-[14px] font-bold leading-[normal] tabular-nums text-white">
                    {chip.n}
                  </strong>
                  <span className="text-[13px] font-medium leading-[normal] text-white/85">
                    {chip.label}
                  </span>
                </Link>
              ))}
            </div>

            <Link
              href={ctaSambutan.href}
              className="inline-flex h-[41px] items-center gap-2 rounded-[10px] bg-white px-5 text-[14px] font-semibold leading-[normal] text-[#0F2C59] transition-colors hover:bg-brand-soft active:scale-[0.98]"
            >
              <span>{ctaSambutan.label}</span>
              <ArrowRight className="h-4 w-4 text-[#0F2C59]" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Row 3: 5 KPI Cards (tinggi 159px di desktop) */}
      <section
        aria-label="Ringkasan metrik utama"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        {kpi.map((item) => {
          const Ikon = item.ikon;
          return (
            <Card key={item.judul} className="flex flex-col gap-2 p-5">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]",
                    item.ikonTile,
                  )}
                >
                  <Ikon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="truncate text-[13px] font-medium leading-[normal] text-fg-muted">
                  {item.judul}
                </span>
              </div>
              <p className="text-[32px] font-bold leading-[39px] text-fg">
                <AngkaNaik nilai={item.nilai} />
              </p>
              <p className="text-[12px] font-normal leading-[15px] text-fg-muted">
                {item.sub}
              </p>
            </Card>
          );
        })}
      </section>

      {/* Row 4: Peta Sebaran Aduan + Perlu Tindakan Anda */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <Card className="flex min-w-0 flex-1 flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[16px] font-semibold leading-[19px] text-fg">
              Peta sebaran aduan
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <DropdownFilterRingkas
                ikon={Filter}
                nilai={filterStatusPeta}
                onPilih={setFilterStatusPeta}
                ariaLabel="Filter status peta"
                opsi={[
                  { value: "semua", label: "Semua status" },
                  { value: "menunggu", label: "Menunggu verifikasi" },
                  { value: "dikerjakan", label: "Dalam pengerjaan" },
                  { value: "cek_ai", label: "Menunggu cek AI" },
                  { value: "selesai", label: "Selesai" },
                  { value: "ulang", label: "Laporan ulang" },
                ]}
              />
              <DropdownFilterRingkas
                ikon={Filter}
                nilai={filterOpdPeta}
                onPilih={setFilterOpdPeta}
                ariaLabel="Filter OPD peta"
                opsi={[
                  { value: "semua", label: "Semua OPD" },
                  { value: "dpu", label: "Dinas Pekerjaan Umum" },
                  { value: "dishub", label: "Dinas Perhubungan" },
                  { value: "dlh", label: "Dinas Lingkungan Hidup" },
                  { value: "disperkim", label: "Disperkim" },
                  { value: "distaru", label: "Dinas Penataan Ruang" },
                ]}
              />
            </div>
          </div>

          {/* Kanvas Peta Sebaran Semarang */}
          <div className="relative h-[300px] w-full overflow-hidden rounded-[8px] bg-[#EEF3F8] sm:h-[360px]">
            <div
              className="relative h-[360px] w-[670px] origin-center transition-transform duration-200"
              style={{ transform: `scale(${skalaPeta})` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/admin/peta-ilustrasi.svg"
                alt="Ilustrasi peta sebaran aduan Kota Semarang"
                width={670}
                height={360}
                className="block max-w-none select-none"
              />

              {/* Angka klaster */}
              <span
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-[12px] font-bold leading-none text-white tabular-nums"
                style={{ left: 281.2, top: 179.8 }}
              >
                {statistik.menungguVerifikasi > 0 ? statistik.menungguVerifikasi : 12}
              </span>
              <span
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-[12px] font-bold leading-none text-white tabular-nums"
                style={{ left: 522.5, top: 151 }}
              >
                {statistik.dikerjakanOpd > 0 ? statistik.dikerjakanOpd : 8}
              </span>
              <span
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-[12px] font-bold leading-none text-white tabular-nums"
                style={{ left: 167.4, top: 223 }}
              >
                {statistik.selesai > 0 ? statistik.selesai : 5}
              </span>

              {/* Label kecamatan */}
              {LABEL_KECAMATAN_PETA.map((kec) => (
                <span
                  key={kec.nama}
                  className="pointer-events-none absolute text-[11px] font-semibold tracking-[0.44px] text-[#64748B] select-none"
                  style={{ left: kec.left, top: kec.top }}
                >
                  {kec.nama}
                </span>
              ))}
            </div>

            {/* Popup sorotan aduan (pil tinggi 16px sesuai Figma) */}
            <div className="absolute left-3 right-12 top-3 flex max-w-[245px] flex-col gap-1 rounded-[10px] bg-white px-3 py-2.5 shadow-[0_6px_16px_rgba(15,23,41,0.16)] sm:left-[329px] sm:right-auto sm:top-[45px]">
              <p className="truncate text-[13px] font-semibold leading-[16px] text-fg">
                {sorotanPeta
                  ? `${sorotanPeta.kategoriNama}${sorotanPeta.alamat ? ` · ${sorotanPeta.alamat}` : ""}`
                  : "Jalan berlubang · Jl. Majapahit"}
              </p>
              <p className="truncate text-[11px] leading-[13px] text-fg-muted">
                {sorotanPeta
                  ? `Kode ${sorotanPeta.kode} · Kota Semarang`
                  : "Kec. Semarang Utara · laporan ulang"}
              </p>
              <div className="flex flex-wrap items-center gap-1">
                <span
                  className={cn(
                    "inline-flex h-[16px] items-center rounded-full px-1.5 text-[10px] font-semibold leading-none",
                    infoPrioritasSorotan.kelas,
                  )}
                >
                  Prioritas {infoPrioritasSorotan.label} ·{" "}
                  {sorotanPeta?.skorPrioritas ?? 86}/100
                </span>
                {(!sorotanPeta || sorotanPeta.status === "dibuka_kembali") && (
                  <span className="inline-flex h-[16px] items-center rounded-full bg-[#FEE2E2] px-1.5 text-[10px] font-semibold leading-none text-[#B91C1C]">
                    Laporan ulang
                  </span>
                )}
              </div>
            </div>

            {/* Kontrol Zoom + / - */}
            <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-[8px] border border-border bg-white">
              <button
                type="button"
                aria-label="Perbesar peta"
                onClick={() => setSkalaPeta((s) => Math.min(1.25, +(s + 0.1).toFixed(2)))}
                className="flex h-7 w-7 cursor-pointer items-center justify-center border-b border-border text-[15px] font-medium text-fg transition-colors hover:bg-subtle"
              >
                +
              </button>
              <button
                type="button"
                aria-label="Perkecil peta"
                onClick={() => setSkalaPeta((s) => Math.max(0.9, +(s - 0.1).toFixed(2)))}
                className="flex h-7 w-7 cursor-pointer items-center justify-center text-[15px] font-medium text-fg transition-colors hover:bg-subtle"
              >
                −
              </button>
            </div>

            <span className="pointer-events-none absolute bottom-1.5 left-2 text-[10px] leading-[12px] text-[#64748B]">
              Ilustrasi peta · data contoh
            </span>
          </div>

          {/* Legenda 5 status */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] leading-[15px] text-fg-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#A16207]" />
              Menunggu verifikasi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" />
              Dalam pengerjaan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#92400E]" />
              Menunggu cek AI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" />
              Selesai
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B91C1C]" />
              Laporan ulang
            </span>
          </div>
        </Card>

        {/* Panel Perlu Tindakan Anda (gap-1 antarbaris, pil badge 23px, baris 61px) */}
        <Card className="flex w-full shrink-0 flex-col gap-1 p-5 lg:w-[356px] xl:w-[400px]">
          <div className="pb-2">
            <h3 className="text-[16px] font-semibold leading-[19px] text-fg">
              Perlu tindakan Anda
            </h3>
          </div>

          <ul className="flex flex-col gap-1">
            {tindakan.map((item) => {
              const Ikon = item.ikon;
              return (
                <li key={item.judul} className="border-b border-border">
                  <Link
                    href={item.href}
                    className="group flex items-center gap-3 py-3 transition-colors hover:opacity-85"
                  >
                    <span
                      className={cn(
                        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px]",
                        item.tile,
                      )}
                    >
                      <Ikon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p className="truncate text-[14px] font-semibold leading-[17px] text-fg">
                        {item.judul}
                      </p>
                      <p className="truncate text-[12px] font-normal leading-[15px] text-fg-muted">
                        {item.sub}
                      </p>
                    </div>
                    <span className="inline-flex h-[23px] min-w-[24px] items-center justify-center rounded-full border border-attention-border bg-attention-bg px-2 text-[12px] font-semibold leading-none tabular-nums text-attention-fg">
                      {item.jumlah}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-auto pt-2">
            <Link
              href="/admin/laporan-masuk"
              className="inline-flex items-center text-[14px] font-semibold leading-[17px] text-fg transition-colors hover:text-brand"
            >
              <span>Buka Laporan Masuk →</span>
            </Link>
          </div>
        </Card>
      </div>

      {/* Row 5: Tren Aduan Masuk vs Selesai Terverifikasi + Kinerja OPD */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <Card className="flex min-w-0 flex-1 flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[16px] font-semibold leading-[19px] text-fg">
              Tren aduan masuk vs selesai terverifikasi
            </h3>
            <DropdownFilterRingkas
              ikon={Filter}
              nilai={filterKategoriTren}
              onPilih={setFilterKategoriTren}
              ariaLabel="Filter kategori grafik tren"
              opsi={[
                { value: "semua", label: "Per kategori" },
                { value: "jalan", label: "Jalan & Trotoar" },
                { value: "pju", label: "Penerangan Jalan" },
                { value: "drainase", label: "Drainase & Banjir" },
                { value: "sampah", label: "Sampah & Kebersihan" },
                { value: "taman", label: "Taman & Ruang Terbuka" },
              ]}
            />
          </div>

          <div className="w-full overflow-x-auto overflow-y-hidden rounded-[8px] bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="relative h-[220px] w-[670px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/admin/grafik-tren.svg"
                alt="Grafik tren aduan masuk dan selesai terverifikasi"
                width={670}
                height={220}
                className="block max-w-none select-none"
              />
              {SUMBU_Y_TREN.map((y) => (
                <span
                  key={y.label}
                  className="pointer-events-none absolute left-[2px] text-[10px] leading-[12px] text-[#64748B] tabular-nums"
                  style={{ top: y.top }}
                >
                  {y.label}
                </span>
              ))}
              {SUMBU_X_TREN.map((x) => (
                <span
                  key={x.label}
                  className="pointer-events-none absolute top-[202px] text-[10px] leading-[12px] text-[#64748B]"
                  style={{ left: x.left }}
                >
                  {x.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[12px] leading-[15px] text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[3px] w-4 rounded-[2px] bg-[#0F2C59]" />
              Aduan masuk
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[3px] w-4 rounded-[2px] bg-[#5B7DB1]" />
              Selesai terverifikasi
            </span>
          </div>
        </Card>

        <Card className="flex w-full shrink-0 flex-col gap-3 p-5 lg:w-[356px] xl:w-[400px]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-semibold leading-[19px] text-fg">
              Kinerja OPD
            </h3>
            <span className="text-[12px] leading-[15px] text-fg-muted">
              % lolos verifikasi
            </span>
          </div>

          <ul className="flex flex-col gap-3">
            {KINERJA_OPD_CONTOH.map((row) => (
              <li key={row.nama} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-[13px] leading-[16px]">
                  <span className="truncate font-medium text-fg">{row.nama}</span>
                  <span className="font-semibold tabular-nums text-fg">
                    {row.persen}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-[4px] bg-[#F1F5F9]">
                  <div
                    className={cn("h-2 rounded-[4px]", warnaBarKinerja(row.persen))}
                    style={{ width: `${row.persen}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-auto">
            <Link
              href="/admin/kinerja"
              className="inline-flex items-center text-[14px] font-semibold leading-[17px] text-fg transition-colors hover:text-brand"
            >
              <span>Lihat kinerja semua OPD →</span>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
