"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, ChevronLeft } from "lucide-react";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import { IlustrasiHpBukti } from "@/components/opd/halaman-opd";
import type { TingkatPrioritas } from "@/domain/prioritas";
import type { StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import { getTampilanStatus } from "@/lib/status-tampilan";
import type { LabelTugas } from "@/server/dal/petugas";
import { useShellPetugas } from "./petugas-shell";

/* ── Tombol Lonceng HP (dengan lencana angka champagne sesuai Figma M01/M02/M13/M14) ── */
export function LoncengHp({
  gelap = false,
  className,
}: {
  gelap?: boolean;
  className?: string;
}) {
  const { jumlahNotifikasi } = useShellPetugas();
  return (
    <Link
      href="/petugas/notifikasi"
      aria-label={jumlahNotifikasi > 0 ? `Notifikasi (${jumlahNotifikasi} belum dibaca)` : "Notifikasi"}
      className={cn(
        "relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors active:scale-95",
        gelap
          ? "bg-white/10 text-fg-inverse ring-1 ring-white/15 hover:bg-white/18"
          : "bg-subtle text-brand ring-1 ring-border hover:bg-brand-soft",
        className,
      )}
    >
      <Bell className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
      {jumlahNotifikasi > 0 && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute -right-0.5 -top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-badge-champagne-bg px-1 text-[10.5px] font-bold leading-none text-badge-champagne-fg tabular-nums",
            gelap ? "ring-2 ring-[#0E264E]" : "ring-2 ring-card",
          )}
        >
          {jumlahNotifikasi > 99 ? "99+" : jumlahNotifikasi}
        </span>
      )}
    </Link>
  );
}

/* ── App Bar HP (< lg) untuk halaman sub-alur (M03, M04–M11, M17, M18, M19) ── */
export function AppBarHp({
  judul,
  subjudul,
  kembaliHref,
  onKembali,
  gelap = false,
  kanan,
  sticky = true,
}: {
  judul: string;
  subjudul?: string | null;
  kembaliHref?: string;
  onKembali?: () => void;
  gelap?: boolean;
  kanan?: React.ReactNode;
  sticky?: boolean;
}) {
  const router = useRouter();
  const kelasTombol = cn(
    "inline-flex h-11 w-11 -ml-2 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors",
    gelap ? "text-fg-inverse hover:bg-white/10" : "text-brand hover:bg-subtle",
  );

  return (
    <header
      className={cn(
        "z-30 flex min-h-14 items-center justify-between gap-2 px-4 py-2 lg:hidden",
        sticky && "sticky top-0",
        gelap ? "bg-[#0B1220] text-fg-inverse" : "border-b border-border bg-card/95 text-fg backdrop-blur-sm",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        {onKembali ? (
          <button type="button" onClick={onKembali} aria-label="Kembali" className={kelasTombol}>
            <ChevronLeft className="h-6 w-6" strokeWidth={2.2} aria-hidden="true" />
          </button>
        ) : kembaliHref ? (
          <Link href={kembaliHref} aria-label="Kembali" className={kelasTombol}>
            <ChevronLeft className="h-6 w-6" strokeWidth={2.2} aria-hidden="true" />
          </Link>
        ) : (
          <button type="button" onClick={() => router.back()} aria-label="Kembali" className={kelasTombol}>
            <ChevronLeft className="h-6 w-6" strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1
            className={cn(
              "truncate text-[17px] font-bold leading-tight",
              gelap ? "text-fg-inverse" : "text-[#0B1F3F]",
            )}
          >
            {judul}
          </h1>
          {subjudul && (
            <p className={cn("truncate text-[12px] leading-tight", gelap ? "text-white/65" : "text-fg-muted")}>
              {subjudul}
            </p>
          )}
        </div>
      </div>
      {kanan && <div className="flex shrink-0 items-center gap-1.5">{kanan}</div>}
    </header>
  );
}

/* ── Header daftar utama HP (tanpa tombol kembali, dengan lonceng kanan: M02, M13) ── */
export function HeaderUtamaHp({ judul }: { judul: string }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-sm lg:hidden">
      <h1 className="truncate text-[20px] font-bold tracking-tight text-[#0B1F3F]">{judul}</h1>
      <LoncengHp />
    </header>
  );
}

/* ── Pil Prioritas Petugas ("Prioritas Kritis · 91/100" atau "Kritis · 91/100") ── */
const GAYA_PRIORITAS: Record<TingkatPrioritas, { label: string; kelas: string }> = {
  kritis: { label: "Kritis", kelas: "bg-status-bahaya-bg text-status-bahaya-fg" },
  tinggi: { label: "Tinggi", kelas: "bg-[#FFEDD5] text-[#9A3412]" },
  sedang: { label: "Sedang", kelas: "bg-status-menunggu-bg text-status-menunggu-fg" },
  rendah: { label: "Rendah", kelas: "bg-subtle text-fg-muted-strong" },
};

export function PilPrioritasPetugas({
  skor,
  ringkas = false,
  className,
}: {
  skor: number;
  /** `true` = "Kritis · 91/100" (tabel desktop); `false` = "Prioritas Kritis · 91/100" (kartu). */
  ringkas?: boolean;
  className?: string;
}) {
  const tingkatDari = useTingkatPrioritas();
  const g = GAYA_PRIORITAS[tingkatDari(skor)];
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold leading-5 tabular-nums",
        g.kelas,
        className,
      )}
    >
      {ringkas ? `${g.label} · ${skor}/100` : `Prioritas ${g.label} · ${skor}/100`}
    </span>
  );
}

/* ── Badge Status Tugas Petugas (memperhitungkan Baru diterima / Laporan ulang / Foto ulang) ── */
export function BadgeStatusPetugas({
  status,
  label,
}: {
  status: StatusAduan;
  label?: LabelTugas | null;
}) {
  if (label === "baru_diterima") {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-status-info-bg px-2.5 py-0.5 text-[12px] font-semibold leading-5 text-status-info-fg">
        Baru diterima
      </span>
    );
  }
  if (label === "laporan_ulang") {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-status-bahaya-bg px-2.5 py-0.5 text-[12px] font-semibold leading-5 text-status-bahaya-fg">
        Laporan ulang
      </span>
    );
  }
  if (status === "foto_ulang" || label === "foto_ulang") {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-status-menunggu-bg px-2.5 py-0.5 text-[12px] font-semibold leading-5 text-status-menunggu-fg">
        Foto ulang
      </span>
    );
  }
  if (status === "dikerjakan") {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-status-dikerjakan-bg px-2.5 py-0.5 text-[12px] font-semibold leading-5 text-status-dikerjakan-fg">
        Dikerjakan
      </span>
    );
  }
  const t = getTampilanStatus(status);
  const gayaVarian: Record<string, string> = {
    sukses: "bg-status-sukses-bg text-status-sukses-fg",
    menunggu: "bg-status-menunggu-bg text-status-menunggu-fg",
    info: "bg-status-info-bg text-status-info-fg",
    dikerjakan: "bg-status-dikerjakan-bg text-status-dikerjakan-fg",
    bahaya: "bg-status-bahaya-bg text-status-bahaya-fg",
    eskalasi: "bg-status-bahaya-fg text-fg-inverse",
    netral: "bg-subtle text-fg-muted-strong",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold leading-5",
        gayaVarian[t.varian] ?? gayaVarian.netral,
      )}
    >
      {t.label}
    </span>
  );
}

/* ── Teks Sisa Waktu / Target ("Sisa 1 hari" / "Target 11 Nov, sisa 1 hari" / "Lewat 1 hari") ── */
export function formatTanggalSingkat(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00+07:00` : isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
  }).format(d);
}

export function formatTanggalPenuh(isoDate: string | Date | null | undefined): string {
  if (!isoDate) return "—";
  const d = isoDate instanceof Date ? isoDate : new Date(String(isoDate).length === 10 ? `${isoDate}T00:00:00+07:00` : isoDate);
  if (Number.isNaN(d.getTime())) return String(isoDate);
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatTanggalJamWib(nilai: string | Date | null | undefined): string {
  if (!nilai) return "—";
  const d = nilai instanceof Date ? nilai : new Date(nilai);
  if (Number.isNaN(d.getTime())) return "—";
  const tgl = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
  const jam = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(d)
    .replace(":", ".");
  return `${tgl}, ${jam}`;
}

export function TeksSisaHariPetugas({
  sisaHari,
  targetSelesai,
  tampilkanTarget = false,
}: {
  sisaHari: number | null;
  targetSelesai?: string | null;
  tampilkanTarget?: boolean;
}) {
  if (sisaHari === null) {
    return <span className="text-[12.5px] text-fg-muted">Menunggu cek</span>;
  }
  const awalan = tampilkanTarget && targetSelesai ? `Target ${formatTanggalSingkat(targetSelesai)}, ` : "";
  if (sisaHari < 0) {
    return (
      <span className="text-[12.5px] font-semibold text-status-bahaya-fg tabular-nums">
        {awalan}
        {awalan ? `lewat ${Math.abs(sisaHari)} hari` : `Lewat ${Math.abs(sisaHari)} hari`}
      </span>
    );
  }
  if (sisaHari === 0) {
    return (
      <span className="text-[12.5px] font-semibold text-[#9A3412] tabular-nums">
        {awalan}
        {awalan ? "batas hari ini" : "Batas hari ini"}
      </span>
    );
  }
  const mendesak = sisaHari <= 1;
  return (
    <span
      className={cn(
        "text-[12.5px] tabular-nums",
        mendesak ? "font-semibold text-fg" : "font-medium text-fg-muted-strong",
      )}
    >
      {awalan}
      {awalan ? `sisa ${sisaHari} hari` : `Sisa ${sisaHari} hari`}
    </span>
  );
}

/* ── Kartu Desktop "Unggah bukti lewat HP" (sesuai D01 & D03) ── */
export function KartuUnggahLewatHp({ varian = "beranda" }: { varian?: "beranda" | "detail" }) {
  return (
    <div className="rounded-card border border-border bg-card p-5 shadow-card">
      <h3 className="text-[15px] font-semibold text-fg">Unggah bukti lewat HP</h3>
      <div className="mt-3 flex items-start gap-3.5">
        <IlustrasiHpBukti />
        <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-fg-muted">
          {varian === "detail"
            ? "Foto bukti wajib diambil dari kamera HP di lokasi agar lolos cek AI. Buka tugas ini di ADUHAI versi HP, lalu tekan Ambil Foto Bukti."
            : "Foto bukti wajib diambil dari kamera HP di lokasi agar lolos cek AI. Buka ADUHAI di HP dan masuk dengan nomor yang sama."}
        </p>
      </div>
    </div>
  );
}

/* ── Utilitas waktu, sapaan, navigasi, & jarak GPS Haversine ── */
export function sapaanWaktuJakarta(sekarang: Date = new Date()): string {
  const jam = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(sekarang),
  );
  if (jam >= 4 && jam < 11) return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 18) return "Selamat sore";
  return "Selamat malam";
}

export function namaDepan(nama: string): string {
  const bagian = nama.trim().split(/\s+/);
  return bagian[0] || nama;
}

export function urlNavigasiGoogleMaps(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

/** Jarak permukaan bumi (meter) antar dua titik WGS84 untuk indikator GPS langsung di browser HP. */
export function hitungJarakMeter(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6_371_000;
  const keRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = keRad(b.lat - a.lat);
  const dLng = keRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(keRad(a.lat)) * Math.cos(keRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

export function formatJarakSingkat(meter: number | null | undefined): string {
  if (meter === null || meter === undefined || Number.isNaN(meter)) return "";
  if (meter < 1000) return `${Math.round(meter)} m`;
  return `${(meter / 1000).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
}

/** Gabungkan alamat & kecamatan tanpa pengulangan bila alamat sudah memuat nama kecamatan. */
export function gabungAlamatKecamatan(
  alamat: string | null | undefined,
  kecamatanNama: string | null | undefined,
): string {
  const a = alamat?.trim() ?? "";
  const k = kecamatanNama?.trim() ?? "";
  if (a && k) {
    if (a.toLowerCase().includes(k.toLowerCase())) return a;
    return `${a}, Kec. ${k}`;
  }
  if (a) return a;
  if (k) return `Kec. ${k}`;
  return "";
}

/** Inisial 2 huruf dari nama asli (mengabaikan keterangan dalam tanda kurung seperti "(Demo Petugas DPU)"). */
export function inisialPetugas(nama: string): string {
  const bersih = nama.replace(/\([^)]*\)/g, "").trim();
  const kata = (bersih || nama).split(/\s+/).filter(Boolean);
  if (kata.length === 0) return "PT";
  if (kata.length === 1) return kata[0].slice(0, 2).toUpperCase();
  return `${kata[0][0]}${kata[kata.length - 1][0]}`.toUpperCase();
}
