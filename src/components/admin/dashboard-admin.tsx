"use client";

import { lokasiTerdekat, useLokasiPenting } from "./lokasi-penting-peta";
import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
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
import { PilihPeriode, dalamPeriode, labelPeriode, type Periode } from "./pilih-periode";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import { cn } from "@/lib/cn";
import type { AduanRingkas } from "@/server/dal/aduan";
import type { AduanAdmin } from "@/server/dal/admin-daftar";
import type { AngkaKpi, DashboardAdmin as DataDashboard, TitikTren } from "@/server/dal/dashboard-admin";
import type { PeriodeDashboard } from "@/domain/periode-dashboard";
import { fotoAduanAksi, muatDashboardAksi } from "@/app/admin/actions";
import { getTampilanStatus } from "@/lib/status-tampilan";
import { WARNA_VARIAN } from "./warna-peta";
import { KELAS_HALAMAN_ADMIN } from "./halaman-admin";

// MapLibre dimuat dinamis hanya saat dashboard dibuka (docs/performa.md).
const PetaAduan = dynamic(() => import("./peta-aduan").then((m) => m.PetaAduan), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-subtle" />,
});
const abaikanArea = () => {};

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

function infoPrioritas(skor: number, tingkatDari: (skor: number) => TingkatPrioritas) {
  return LABEL_PRIORITAS[tingkatDari(skor)];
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
          "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-[14px] font-medium leading-[normal] text-fg active:scale-[0.97] transition-colors hover:bg-subtle",
          terbuka && "border-selection-border bg-subtle",
        )}
      >
        <Ikon className="h-3.5 w-3.5 shrink-0 text-fg" strokeWidth={2} aria-hidden="true" />
        <span className="whitespace-nowrap">{terpilih.label}</span>
      </button>

      {terbuka && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 z-50 mt-2 min-w-[200px] rounded-card border border-border bg-card p-1.5 shadow-[0_2px_4px_rgb(0_0_0/0.04),0_16px_32px_-12px_rgb(15_44_89/0.25)] animate-[aduhai-muncul_160ms_var(--ease-out)_both]"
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
                  "flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-control px-3 text-left text-[14px] transition-colors",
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

function warnaBarKinerja(persen: number): string {
  if (persen >= 85) return "bg-kinerja-tinggi-bar";
  if (persen >= 75) return "bg-kinerja-sedang-bar";
  return "bg-kinerja-rendah-bar";
}

function kePeriodeDashboard(p: Periode): PeriodeDashboard {
  return p.jenis === "preset" ? { hari: p.hari } : { dari: p.dari, sampai: p.sampai };
}

/** "+12% dari periode sebelumnya" / "sama dengan periode sebelumnya" / null bila tanpa pembanding. */
function teksPerubahan(k: AngkaKpi | undefined): string | null {
  if (!k || k.perubahanPersen === null) return null;
  if (k.perubahanPersen === 0) return "sama dengan periode sebelumnya";
  const tanda = k.perubahanPersen > 0 ? "+" : "−";
  return `${tanda}${Math.abs(k.perubahanPersen)}% dari periode sebelumnya`;
}

const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function labelTitik(t: TitikTren, satuan: DataDashboard["tren"]["satuan"]): string {
  const [, b, h] = t.awal.split("-").map(Number);
  return satuan === "bulan" ? BULAN_PENDEK[b - 1] : `${h} ${BULAN_PENDEK[b - 1]}`;
}

/** Grafik garis tren (SVG responsif, tanpa pustaka): aduan masuk vs selesai terverifikasi. */
function GrafikTren({ tren }: { tren: DataDashboard["tren"] }) {
  const titik = tren.titik;
  const L = 640, T = 200, kiri = 30, bawah = 22, atas = 8;
  const maks = Math.max(4, ...titik.map((t) => Math.max(t.masuk, t.terverifikasi)));
  const langkah = Math.ceil(maks / 4);
  const puncak = langkah * 4;
  const lebar = L - kiri - 8;
  const tinggi = T - bawah - atas;
  const x = (i: number) => kiri + (titik.length <= 1 ? lebar / 2 : (i * lebar) / (titik.length - 1));
  const y = (v: number) => atas + tinggi - (v / puncak) * tinggi;
  const garis = (k: "masuk" | "terverifikasi") => titik.map((t, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(t[k]).toFixed(1)}`).join(" ");
  const tiapLabel = Math.max(1, Math.ceil(titik.length / 8));
  const [arah, setArah] = React.useState<number | null>(null);
  const kunciData = titik.map((t) => `${t.kunci}:${t.masuk}:${t.terverifikasi}`).join("|");

  if (titik.length === 0) {
    return <p className="flex h-[200px] items-center justify-center text-[13.5px] text-fg-muted">Belum ada data pada periode ini.</p>;
  }
  return (
    <svg
      viewBox={`0 0 ${L} ${T}`}
      className="h-auto w-full min-w-[560px]"
      role="img"
      aria-label={`Tren ${titik.length} titik: total ${titik.reduce((n, t) => n + t.masuk, 0)} aduan masuk, ${titik.reduce((n, t) => n + t.terverifikasi, 0)} selesai terverifikasi`}
      onMouseLeave={() => setArah(null)}
    >
      {[0, 1, 2, 3, 4].map((g) => (
        <g key={g}>
          <line x1={kiri} x2={L - 8} y1={y(g * langkah)} y2={y(g * langkah)} stroke="#E2E8F0" strokeDasharray={g ? "3 4" : undefined} />
          <text x={kiri - 6} y={y(g * langkah) + 3.5} textAnchor="end" fontSize="10" fill="#64748B">{g * langkah}</text>
        </g>
      ))}
      {titik.map((t, i) =>
        i % tiapLabel === 0 || i === titik.length - 1 ? (
          <text key={t.kunci} x={x(i)} y={T - 6} textAnchor={i === 0 && titik.length > 1 ? "start" : i === titik.length - 1 && titik.length > 1 ? "end" : "middle"} fontSize="10" fill="#64748B">{labelTitik(t, tren.satuan)}</text>
        ) : null,
      )}
      {/* Area lembut di bawah garis masuk muncul memudar; garis tergambar dari kiri setiap data berganti. */}
      <path
        key={`a-${kunciData}`}
        d={`${garis("masuk")} L${x(titik.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`}
        fill="url(#isiMasuk)"
        className="animate-[aduhai-muncul_700ms_var(--ease-out)_both] [animation-delay:250ms]"
      />
      <defs>
        <linearGradient id="isiMasuk" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#0F2C59" stopOpacity="0.12" />
          <stop offset="1" stopColor="#0F2C59" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path key={`m-${kunciData}`} pathLength={1} className="animate-gambar" d={garis("masuk")} fill="none" stroke="#0F2C59" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
      <path key={`t-${kunciData}`} pathLength={1} className="animate-gambar [animation-delay:150ms]" d={garis("terverifikasi")} fill="none" stroke="#5B7DB1" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
      {titik.map((t, i) => (
        <rect key={t.kunci} x={x(i) - lebar / Math.max(1, titik.length) / 2} y={atas} width={lebar / Math.max(1, titik.length)} height={tinggi} fill="transparent" onMouseEnter={() => setArah(i)} />
      ))}
      {arah !== null && (
        <g pointerEvents="none">
          <line x1={x(arah)} x2={x(arah)} y1={atas} y2={atas + tinggi} stroke="#94A3B8" strokeDasharray="2 3" />
          <circle cx={x(arah)} cy={y(titik[arah].masuk)} r="4" fill="#0F2C59" stroke="#fff" strokeWidth="2" />
          <circle cx={x(arah)} cy={y(titik[arah].terverifikasi)} r="4" fill="#5B7DB1" stroke="#fff" strokeWidth="2" />
          <g transform={`translate(${Math.min(Math.max(x(arah) - 70, kiri), L - 148)},${atas + 2})`}>
            <rect width="140" height="48" rx="6" fill="#1E293B" />
            <text x="10" y="17" fontSize="11" fontWeight="600" fill="#fff">{labelTitik(titik[arah], tren.satuan)}</text>
            <text x="10" y="32" fontSize="10.5" fill="#CBD5E1">Masuk: {titik[arah].masuk}</text>
            <text x="10" y="44" fontSize="10.5" fill="#CBD5E1">Terverifikasi: {titik[arah].terverifikasi}</text>
          </g>
        </g>
      )}
    </svg>
  );
}

/** Batang horizontal jumlah aduan masuk per kategori pada periode terpilih. */
function GrafikKategori({ data }: { data: DataDashboard["tren"]["perKategori"] }) {
  const maks = Math.max(1, ...data.map((d) => d.jumlah));
  if (data.length === 0) {
    return <p className="flex h-[200px] items-center justify-center text-[13.5px] text-fg-muted">Belum ada data pada periode ini.</p>;
  }
  return (
    <ul className="flex min-h-[200px] flex-col justify-center gap-2.5">
      {data.map((d, i) => (
        <li key={d.kode} className="grid grid-cols-[minmax(0,140px)_1fr_36px] items-center gap-3 text-[13px]">
          <span className="truncate text-fg-muted-strong">{d.nama}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-[#F1F5F9]">
            <span
              className="block h-full origin-left animate-[aduhai-isi_700ms_var(--ease-out)_both] rounded-full bg-[#0F2C59]"
              style={{ width: `${(d.jumlah / maks) * 100}%`, animationDelay: `${i * 60}ms` }}
            />
          </span>
          <span className="text-right font-semibold tabular-nums text-fg">{d.jumlah}</span>
        </li>
      ))}
    </ul>
  );
}

function umurLaporan(d: Date | string): string {
  const hari = Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000);
  if (hari <= 0) return "Hari ini";
  if (hari === 1) return "Kemarin";
  return `${hari} hari lalu`;
}

/** Ringkasan aduan di popup peta: foto laporan, prioritas, status, pelapor, OPD, umur. */
function PopupAduan({
  a,
  tingkatDari,
  opdNama,
}: {
  a: AduanAdmin;
  tingkatDari: (skor: number) => TingkatPrioritas;
  opdNama: string | null;
}) {
  const tingkat = LABEL_PRIORITAS[tingkatDari(a.skorPrioritas)];
  const st = getTampilanStatus(a.status);
  const menunggu = a.status === "menunggu_verifikasi";
  const dekat = lokasiTerdekat(a.titik, useLokasiPenting(), 500);
  // Dashboard tidak membuat signed URL untuk semua titik (lambat); foto diambil saat popup dibuka.
  const [foto, setFoto] = React.useState<{ id: string; url: string | null } | null>(null);
  React.useEffect(() => {
    if (a.fotoUrl) return;
    let batal = false;
    fotoAduanAksi(a.id).then((url) => {
      if (!batal) setFoto({ id: a.id, url });
    });
    return () => {
      batal = true;
    };
  }, [a.id, a.fotoUrl]);
  const fotoUrl = a.fotoUrl ?? (foto?.id === a.id ? foto.url : undefined);
  const href = menunggu ? `/admin/laporan-masuk?id=${a.id}` : `/admin/aduan/${a.id}`;
  return (
    <div className="w-[284px] p-3 text-left">
      {/* Peta hanya ~310 px: foto sebagai thumbnail di samping judul agar popup selalu muat di dalam peta. */}
      <div className="flex gap-3">
        <div className="relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-[8px] bg-subtle">
          {fotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed URL Supabase, tidak lewat next/image
            <img src={fotoUrl} alt={`Foto laporan ${a.kode}`} className="h-full w-full object-cover" />
          ) : fotoUrl === undefined ? (
            <div className="h-full w-full animate-pulse bg-border/60" aria-label="Memuat foto" />
          ) : (
            <div className="grid h-full place-items-center px-1 text-center text-[10.5px] leading-tight text-fg-muted">Belum ada foto</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-medium text-fg-muted">{a.kode}</p>
          <p className="text-[14px] font-semibold leading-snug text-fg">{a.kategoriNama ?? "Aduan"}</p>
          <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-fg-muted-strong">
            {a.alamat ?? "Lokasi tanpa alamat"}
            {a.kecamatanNama ? `, Kec. ${a.kecamatanNama}` : ""}
          </p>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-semibold", tingkat.kelas)}>
          {tingkat.label} · {a.skorPrioritas}
        </span>
        <span className="rounded-full bg-subtle px-2 py-0.5 text-[11.5px] font-medium text-fg-muted-strong">
          {a.jumlahLaporan} pelapor
        </span>
      </div>
      <div>
        <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-border pt-2.5 text-[12.5px]">
          <dt className="text-fg-muted">Status</dt>
          <dd className="flex items-center gap-1.5 font-medium text-fg">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: WARNA_VARIAN[st.varian] }} aria-hidden="true" />
            {st.label}
          </dd>
          <dt className="text-fg-muted">OPD</dt>
          <dd className="truncate font-medium text-fg">{opdNama ?? "Belum didisposisikan"}</dd>
          <dt className="text-fg-muted">Dilaporkan</dt>
          <dd className="font-medium text-fg">{umurLaporan(a.dibuatPada)}</dd>
          {dekat && (
            <>
              <dt className="text-fg-muted">Dekat</dt>
              <dd className="min-w-0 font-medium text-fg">
                <span className="block truncate">
                  {dekat.l.nama} <span className="font-normal text-fg-muted">· {Math.round(dekat.jarak)} m</span>
                </span>
                {dekat.dalamRadius && (
                  <span className="mt-0.5 inline-block rounded-full bg-status-info-bg px-1.5 py-px text-[11px] font-medium text-status-info-fg">
                    Dalam radius · +skor prioritas
                  </span>
                )}
              </dd>
            </>
          )}
        </dl>
        <Link
          href={href}
          className="mt-3 flex h-9 items-center justify-center gap-1.5 rounded-control bg-brand text-[13px] font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
        >
          {menunggu ? "Verifikasi laporan" : "Buka detail"}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

export function DashboardAdmin({
  namaAdmin,
  statistik,
  daftarAduan,
  petaAduan,
  dataAwal,
  opd,
}: {
  namaAdmin: string;
  statistik: StatistikDashboardAdmin;
  daftarAduan: AduanRingkas[];
  petaAduan: AduanAdmin[];
  dataAwal: DataDashboard | null;
  opd: { id: string; nama: string }[];
}) {
  const tingkatDari = useTingkatPrioritas();
  const namaOpd = React.useMemo(() => new Map(opd.map((o) => [o.id, o.nama])), [opd]);
  const { tampilkanToast } = useToast();
  const [periode, setPeriode] = React.useState<Periode>({ jenis: "preset", hari: 7 });
  const [filterStatusPeta, setFilterStatusPeta] = React.useState("semua");
  const [filterOpdPeta, setFilterOpdPeta] = React.useState("semua");
  const [filterKategoriTren, setFilterKategoriTren] = React.useState("semua");
  const [dipilihPeta, setDipilihPeta] = React.useState<string | null>(null);
  const [data, setData] = React.useState<DataDashboard | null>(dataAwal);
  const [memuat, setMemuat] = React.useState(false);
  const periodePertama = React.useRef(true);

  // Periode berubah: muat ulang KPI, tren, dan kinerja dari server.
  React.useEffect(() => {
    if (periodePertama.current) {
      periodePertama.current = false;
      return;
    }
    let batal = false;
    setMemuat(true);
    muatDashboardAksi(kePeriodeDashboard(periode)).then((h) => {
      if (batal) return;
      setMemuat(false);
      if (h.ok) setData(h.data);
      else tampilkanToast({ jenis: "gagal", pesan: h.pesan });
    });
    return () => {
      batal = true;
    };
  }, [periode, tampilkanToast]);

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
    const dalam = daftarAduan.filter((a) => dalamPeriode(a.dibuatPada, periode));
    const rows = dalam.map((a) => [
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
    link.download = `laporan-aduhai-${labelPeriode(periode).replace(/[^w]+/g, "-").toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    tampilkanToast({
      jenis: "sukses",
      pesan: `Mengunduh ${dalam.length} aduan (${labelPeriode(periode)}) sebagai CSV.`,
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

  const idTersaringPeta = React.useMemo(() => new Set(aduanTersaringPeta.map((a) => a.id)), [aduanTersaringPeta]);
  const titikPeta = React.useMemo(
    () =>
      petaAduan.filter(
        (a) =>
          (filterStatusPeta === "semua" || idTersaringPeta.has(a.id)) &&
          (filterOpdPeta === "semua" || a.opdId === filterOpdPeta),
      ),
    [petaAduan, idTersaringPeta, filterStatusPeta, filterOpdPeta],
  );

  const kpi = [
    {
      judul: "Aduan masuk",
      nilai: data?.kpi.masuk.nilai ?? statistik.totalAduan,
      sub: ["Laporan baru dari warga", teksPerubahan(data?.kpi.masuk)].filter(Boolean).join(" · "),
      ikon: FileText,
      ikonTile: "bg-[#E0E7F1] text-[#0F2C59]",
    },
    {
      judul: "Menunggu verifikasi",
      // Antrean saat ini (tidak ikut periode): pekerjaan yang masih harus diselesaikan admin.
      nilai: data?.perluTindakan.menungguVerifikasi.jumlah ?? statistik.menungguVerifikasi,
      sub: "Antrean saat ini · belum didisposisikan",
      ikon: Clock,
      ikonTile: "bg-[#FEF3C7] text-[#854D0E]",
    },
    {
      judul: "Dikerjakan OPD",
      nilai: data?.kpi.dikerjakanOpd.nilai ?? statistik.dikerjakanOpd,
      sub: ["Sudah didisposisikan", teksPerubahan(data?.kpi.dikerjakanOpd)].filter(Boolean).join(" · "),
      ikon: Wrench,
      ikonTile: "bg-[#DBEAFE] text-[#1D4ED8]",
    },
    {
      judul: "Selesai terverifikasi",
      nilai: data?.kpi.selesaiTerverifikasi.nilai ?? statistik.selesai,
      sub:
        data?.kepuasan.nilai != null
          ? `Lolos cek AI · kepuasan warga ★ ${data.kepuasan.nilai.toLocaleString("id-ID")}`
          : "Lolos cek AI · belum ada penilaian warga",
      ikon: ShieldCheck,
      ikonTile: "bg-[#DCFCE7] text-[#15803D]",
    },
    {
      judul: "Laporan ulang",
      nilai: data?.kpi.laporanUlang.nilai ?? statistik.laporanUlang,
      sub: ["Warga menilai belum beres", teksPerubahan(data?.kpi.laporanUlang)].filter(Boolean).join(" · "),
      ikon: RotateCcw,
      ikonTile: "bg-[#FEE2E2] text-[#B91C1C]",
    },
  ];

  const subPrioritasTertinggi =
    statistik.skorTertinggiMasuk !== null
      ? `Prioritas tertinggi: skor ${statistik.skorTertinggiMasuk} (${infoPrioritas(statistik.skorTertinggiMasuk, tingkatDari).label})`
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
    <div className={KELAS_HALAMAN_ADMIN}>
      {/* Row 1: Page Header */}
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-end">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-fg">
          Dashboard
        </h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <PilihPeriode nilai={periode} onUbah={setPeriode} />
          <button
            type="button"
            onClick={unduhCsv}
            className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-[14px] font-medium leading-[normal] text-fg transition-colors hover:bg-subtle active:scale-[0.97]"
          >
            <Download className="h-4 w-4 shrink-0 text-fg" strokeWidth={2} aria-hidden="true" />
            <span>Unduh Laporan</span>
          </button>
        </div>
      </div>

      {/* Row 2: Kartu Sambutan Adaptif */}
      <div className="relative overflow-hidden rounded-large bg-gradient-to-r from-[#14386F] to-[#0A1F40] px-6 py-6 text-white shadow-card sm:px-8 sm:py-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/admin/welcome-ellipse.svg"
          alt=""
          width={320}
          height={320}
          aria-hidden="true"
          className="pointer-events-none absolute -top-[160px] right-[40px] hidden max-w-none select-none sm:block"
        />
        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center lg:gap-7">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="text-[24px] font-bold leading-tight text-white sm:text-[26px]">
              {statistik.sapaan}, {namaDepan}
            </h2>
            <p className="text-[13.5px] font-normal leading-snug text-white/70">
              {statistik.tanggalHariIni} · Kota Semarang
            </p>
            <p className="pt-2 text-[15px] font-medium leading-snug text-white/[0.92]">
              {ctaSambutan.ringkasan}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-3 lg:items-end">
            <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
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
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.18] bg-white/[0.12] px-3 transition-[background-color,transform] hover:-translate-y-px hover:bg-white/[0.2]"
                >
                  <strong className="text-[13.5px] font-bold leading-none tabular-nums text-white">
                    {chip.n}
                  </strong>
                  <span className="text-[13px] font-medium leading-none text-white/85">
                    {chip.label}
                  </span>
                </Link>
              ))}
            </div>

            <Link
              href={ctaSambutan.href}
              className="group inline-flex h-10 items-center gap-2 rounded-control bg-white px-5 text-[14px] font-semibold leading-none text-[#0F2C59] transition-[background-color,transform,box-shadow] hover:-translate-y-px hover:bg-brand-soft hover:shadow-[0_8px_20px_-8px_rgb(0_0_0/0.45)] active:scale-[0.98]"
            >
              <span>{ctaSambutan.label}</span>
              <ArrowRight className="h-4 w-4 text-[#0F2C59] transition-transform group-hover:translate-x-0.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Row 3: 5 KPI Cards */}
      <section
        aria-label="Ringkasan metrik utama"
        aria-busy={memuat}
        data-memuat={memuat}
        className="transition-opacity duration-[var(--duration-sedang)] data-[memuat=true]:opacity-60 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        {kpi.map((item) => {
          const Ikon = item.ikon;
          return (
            <Card key={item.judul} className="flex flex-col gap-2 p-5 transition-[transform,box-shadow,border-color] duration-[var(--duration-sedang)] ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-selection-border hover:shadow-[0_2px_4px_rgb(0_0_0/0.04),0_14px_28px_-14px_rgb(15_44_89/0.3)]">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex h-[27px] w-[27px] shrink-0 items-center justify-center rounded-[7px]",
                    item.ikonTile,
                  )}
                >
                  <Ikon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="truncate text-[13.5px] font-medium leading-[normal] text-fg-muted-strong">
                  {item.judul}
                </span>
              </div>
              <p className="pt-1 text-[32px] font-bold leading-none tracking-tight text-fg tabular-nums">
                <AngkaNaik nilai={item.nilai} />
              </p>
              <p className="text-[12.5px] font-normal leading-snug text-fg-muted">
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
            <h3 className="text-[16px] font-semibold leading-snug text-fg">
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
                opsi={[{ value: "semua", label: "Semua OPD" }, ...opd.map((o) => ({ value: o.id, label: o.nama }))]}
              />
            </div>
          </div>

          {/* Peta sebaran Semarang: MapLibre + OpenFreeMap (docs/tech-stack.md), sama dengan Daftar Aduan */}
          <div className="relative h-[340px] w-full overflow-hidden rounded-[8px] bg-[#EEF3F8] sm:h-[380px]">
            <PetaAduan
              legendaStatus
              aduan={titikPeta}
              dipilih={dipilihPeta}
              onPilih={setDipilihPeta}
              onAreaBerubah={abaikanArea}
              onTutupPopup={() => setDipilihPeta(null)}
              kelasTinggi="min-h-0"
              renderPopup={(a) => <PopupAduan a={a} tingkatDari={tingkatDari} opdNama={a.opdId ? (namaOpd.get(a.opdId) ?? null) : null} />}
            />
          </div>

          {/* Legenda 5 status */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] leading-snug text-fg-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#A16207]" />
              Menunggu verifikasi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
              Dalam pengerjaan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#92400E]" />
              Menunggu cek AI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              Selesai
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#B91C1C]" />
              Laporan ulang
            </span>
          </div>
        </Card>

        {/* Panel Perlu Tindakan Anda */}
        <Card className="flex w-full shrink-0 flex-col p-5 lg:w-[35.5%]">
          <div className="pb-2">
            <h3 className="text-[16px] font-semibold leading-snug text-fg">
              Perlu tindakan Anda
            </h3>
          </div>

          <ul className="flex flex-col">
            {tindakan.map((item) => {
              const Ikon = item.ikon;
              return (
                <li key={item.judul} className="border-b border-border last:border-b-0">
                  <Link
                    href={item.href}
                    className="group -mx-2 flex items-center gap-3 rounded-control px-2 py-3 transition-colors duration-[var(--duration-cepat)] hover:bg-subtle"
                  >
                    <span
                      className={cn(
                        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px]",
                        item.tile,
                      )}
                    >
                      <Ikon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <p className="truncate text-[14px] font-semibold leading-snug text-fg group-hover:text-brand">
                        {item.judul}
                      </p>
                      <p className="truncate text-[12.5px] font-normal leading-snug text-fg-muted">
                        {item.sub}
                      </p>
                    </div>
                    <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full border border-attention-border bg-attention-bg px-1.5 text-[12px] font-semibold leading-none tabular-nums text-attention-fg">
                      {item.jumlah}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-fg-muted transition-[transform,color] group-hover:translate-x-1 group-hover:text-brand"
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
              className="group inline-flex items-center gap-1 text-[14px] font-semibold leading-snug text-fg transition-colors hover:text-brand"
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
            <h3 className="text-[16px] font-semibold leading-snug text-fg">
              Tren aduan masuk vs selesai terverifikasi
            </h3>
            <DropdownFilterRingkas
              ikon={Filter}
              nilai={filterKategoriTren}
              onPilih={setFilterKategoriTren}
              ariaLabel="Filter kategori grafik tren"
              opsi={[
                { value: "semua", label: "Tren waktu" },
                { value: "kategori", label: "Per kategori" },
              ]}
            />
          </div>

          <div className={cn("w-full overflow-x-auto overscroll-x-contain transition-opacity duration-[var(--duration-sedang)]", memuat && "opacity-60")}>
            {!data ? (
              <p className="flex h-[200px] items-center justify-center text-[13.5px] text-fg-muted">Data tren belum dapat dimuat.</p>
            ) : (
              // key = tampilan: pergantian Tren waktu ↔ Per kategori muncul halus.
              <div key={filterKategoriTren} className="animate-ganti">
                {filterKategoriTren === "kategori" ? <GrafikKategori data={data.tren.perKategori} /> : <GrafikTren tren={data.tren} />}
              </div>
            )}
          </div>

          <div className={cn("flex flex-wrap items-center gap-4 text-[12.5px] leading-snug text-[#475569]", filterKategoriTren === "kategori" && "hidden")}>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[2.5px] w-3.5 rounded-[2px] bg-[#0F2C59]" />
              Aduan masuk
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[2.5px] w-3.5 rounded-[2px] bg-[#5B7DB1]" />
              Selesai terverifikasi
            </span>
          </div>
        </Card>

        <Card className="flex w-full shrink-0 flex-col gap-4 p-5 lg:w-[35.5%]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-semibold leading-snug text-fg">
              Kinerja OPD
            </h3>
            <span className="text-[12.5px] leading-snug text-fg-muted">
              % lolos verifikasi
            </span>
          </div>

          <ul className="flex flex-col gap-3.5">
            {(data?.kinerja ?? []).length === 0 && (
              <li className="py-6 text-center text-[13.5px] text-fg-muted">Belum ada keputusan bukti pada periode ini.</li>
            )}
            {(data?.kinerja ?? []).map((row) => {
              const persen = row.lolosPertama ?? 0;
              return (
                <li key={row.opd.id} className="group flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 text-[14px] leading-snug">
                    <span className="truncate font-medium text-fg">
                      {row.peringkat}. {row.opd.nama}
                    </span>
                    <span className="font-semibold tabular-nums text-fg">{row.lolosPertama === null ? "–" : `${persen}%`}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      className={cn("h-2 origin-left rounded-full animate-[aduhai-isi_900ms_var(--ease-out)_both] [animation-delay:300ms] transition-[filter] group-hover:brightness-110", warnaBarKinerja(persen))}
                      style={{ width: `${persen}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-auto">
            <Link
              href="/admin/kinerja"
              className="group inline-flex items-center gap-1 text-[14px] font-semibold leading-snug text-fg transition-colors hover:text-brand"
            >
              <span>Lihat kinerja semua OPD →</span>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
