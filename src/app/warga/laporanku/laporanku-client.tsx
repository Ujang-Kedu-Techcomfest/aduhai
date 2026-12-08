"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Check,
  Clock,
  Columns2,
  Construction,
  FileText,
  Hourglass,
  LampFloor,
  Loader2,
  Search,
  ShieldAlert,
  Trees,
  Users,
} from "lucide-react";
import {
  Button,
  EmptyState,
  PrioritasBadge,
  Select,
  StatusBadge,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import type { ItemLaporanku } from "@/components/warga/laporanku-helper";
import { muatDetailLaporankuAksi } from "./actions";

const OPSI_FILTER_STATUS = [
  { value: "semua", label: "Semua" },
  { value: "menunggu_verifikasi", label: "Menunggu Verifikasi" },
  { value: "didisposisikan", label: "Didisposisikan" },
  { value: "dikerjakan", label: "Dalam Pengerjaan" },
  { value: "menunggu_cek_bukti", label: "Menunggu Hasil Cek" },
  { value: "perlu_tinjau_bukti", label: "Bukti Perlu Ditinjau" },
  { value: "selesai", label: "Selesai" },
  { value: "selesai_terverifikasi", label: "Selesai Terverifikasi" },
  { value: "ditolak", label: "Ditolak" },
];

function ThumbnailLaporan({
  kategori,
  mode = "sebelum",
  ringkas = false,
}: {
  kategori: string;
  mode?: "sebelum" | "sesudah";
  ringkas?: boolean;
}) {
  const k = kategori.toLowerCase();

  if (mode === "sesudah") {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-status-sukses-bg/50 p-4 text-center">
        <Check className="h-8 w-8 text-status-sukses-fg" strokeWidth={2.2} aria-hidden="true" />
        <span className="mt-1.5 text-xs font-semibold text-status-sukses-fg">
          Bukti Sesudah Perbaikan
        </span>
      </div>
    );
  }

  let Ikon = Construction;
  let aksen = "text-brand";
  if (k.includes("pohon") || k.includes("taman")) {
    Ikon = Trees;
    aksen = "text-status-sukses-fg";
  } else if (k.includes("lampu")) {
    Ikon = LampFloor;
    aksen = "text-[#B45309]";
  } else if (k.includes("rambu") || k.includes("halte")) {
    Ikon = ShieldAlert;
    aksen = "text-brand";
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#EBF1F9] p-3 text-center">
      <Ikon
        className={cn(ringkas ? "h-6 w-6" : "h-10 w-10", aksen)}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      {!ringkas && (
        <span className="mt-2 text-xs font-medium text-fg-muted-strong">
          Foto Laporan · {kategori}
        </span>
      )}
    </div>
  );
}

function FotoLaporanLaporanku({
  src,
  kategori,
  ringkas = false,
}: {
  src?: string | null;
  kategori: string;
  ringkas?: boolean;
}) {
  const [gagalSrc, setGagalSrc] = React.useState<string | null>(null);
  if (src && gagalSrc !== src) {
    return (
      <div className="relative h-full w-full bg-subtle">
        <Image
          src={src}
          alt={`Foto laporan ${kategori}`}
          fill
          unoptimized
          className="object-cover"
          onError={() => setGagalSrc(src)}
        />
      </div>
    );
  }
  return <ThumbnailLaporan kategori={kategori} mode="sebelum" ringkas={ringkas} />;
}

export function LaporankuClient({
  daftarLaporan,
  kueriAwal = "",
  gagalMuat = false,
}: {
  daftarLaporan: ItemLaporanku[];
  kueriAwal?: string;
  gagalMuat?: boolean;
}) {
  const [daftarItem, setDaftarItem] = React.useState<ItemLaporanku[]>(daftarLaporan);
  const [inputCari, setInputCari] = React.useState(kueriAwal);
  const [kataKunci, setKataKunci] = React.useState(kueriAwal);
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [terpilihId, setTerpilihId] = React.useState<string>(
    daftarLaporan[0]?.id ?? "",
  );
  const [memuatDetailId, setMemuatDetailId] = React.useState<string | null>(null);

  const laporanTersaring = React.useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    return daftarItem.filter((item) => {
      const cocokQ =
        !q ||
        item.aduanKode.toLowerCase().includes(q) ||
        item.kodeLaporan.toLowerCase().includes(q) ||
        item.jenisKerusakan.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q) ||
        item.alamat.toLowerCase().includes(q);
      const cocokStatus =
        statusFilter === "semua" || item.status === statusFilter;
      return cocokQ && cocokStatus;
    });
  }, [daftarItem, kataKunci, statusFilter]);

  const itemAktif =
    laporanTersaring.find((i) => i.id === terpilihId) ??
    laporanTersaring[0] ??
    null;

  async function pilihLaporan(item: ItemLaporanku) {
    setTerpilihId(item.id);
    if (item.aduanId && !item.detailDimuat) {
      setMemuatDetailId(item.id);
      try {
        const detail = await muatDetailLaporankuAksi(
          item.kodeLaporan,
          item.aduanId,
          item.aduanKode,
        );
        if (detail) {
          setDaftarItem((prev) =>
            prev.map((it) => (it.id === item.id ? detail : it)),
          );
        }
      } catch {
        // Pertahankan ringkasan daftar bila detail tambahan gagal dimuat.
      } finally {
        setMemuatDetailId((cur) => (cur === item.id ? null : cur));
      }
    }
  }

  function handleCariSubmit(e: React.FormEvent) {
    e.preventDefault();
    setKataKunci(inputCari);
  }

  return (
    <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
      {/* Search Bar Atas (sesuai Frame 13 + Frame 14 Figma) */}
      <form
        onSubmit={handleCariSubmit}
        className="flex h-12 sm:h-14 w-full items-stretch overflow-hidden rounded-large border border-border bg-card shadow-card focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15"
      >
        <div className="flex flex-1 items-center gap-3 px-4 sm:px-5">
          <Search className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
          <input
            type="text"
            value={inputCari}
            onChange={(e) => {
              setInputCari(e.target.value);
              setKataKunci(e.target.value);
            }}
            placeholder="Cari dengan kode laporan (contoh: ADH-000010) atau alamat..."
            className="w-full bg-transparent text-sm sm:text-[15px] text-fg placeholder:text-fg-muted focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="flex cursor-pointer items-center justify-center bg-brand px-6 sm:px-9 text-sm sm:text-base font-bold text-fg-inverse transition-colors hover:bg-brand-hover"
        >
          Cari
        </button>
      </form>

      {/* Header Judul & Baris Filter + CTA */}
      <div className="space-y-4">
        <div>
          <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-fg leading-tight">
            Laporanku
          </h1>
          <p className="mt-1 text-sm sm:text-[16px] text-fg-muted-strong">
            Pantau setiap tahap penanganan laporan Anda, dari pemeriksaan AI sampai Anda menilai hasil perbaikannya.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-medium text-fg whitespace-nowrap">
              Filter Status:
            </span>
            <div className="w-52 sm:w-56">
              <Select
                value={statusFilter}
                onValueChange={setStatusFilter}
                options={OPSI_FILTER_STATUS}
                placeholder="Semua"
              />
            </div>
          </div>

          <Link
            href="/warga/lapor"
            className="inline-flex h-10 items-center gap-2 rounded-control bg-fg px-4 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Buat Laporan Baru</span>
          </Link>
        </div>
      </div>

      {/* Master-Detail Panel Putih (Frame 29 Figma) */}
      {gagalMuat ? (
        <div
          role="alert"
          className="rounded-card border border-status-bahaya-fg/30 bg-status-bahaya-bg px-5 py-4 text-sm text-status-bahaya-fg"
        >
          Daftar laporan Anda tidak dapat dimuat dari server saat ini. Muat ulang halaman beberapa saat lagi.
        </div>
      ) : laporanTersaring.length === 0 ? (
        <div className="rounded-large border border-border bg-card p-6 sm:p-10 shadow-card">
          <EmptyState
            ikon={<FileText className="h-5 w-5" aria-hidden="true" />}
            judul={
              daftarLaporan.length === 0
                ? "Belum Ada Laporan"
                : "Tidak Ada Laporan yang Cocok"
            }
            deskripsi={
              daftarLaporan.length === 0
                ? "Anda belum pernah membuat laporan kerusakan infrastruktur. Jika melihat jalan berlubang atau fasilitas rusak, laporkan sekarang."
                : "Tidak ditemukan laporan dengan kata kunci atau filter status tersebut."
            }
            aksi={
              daftarLaporan.length === 0 ? (
                <Link
                  href="/warga/lapor"
                  className="inline-flex h-10 items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Buat Laporan Baru</span>
                </Link>
              ) : (
                <Button
                  variant="sekunder"
                  onClick={() => {
                    setInputCari("");
                    setKataKunci("");
                    setStatusFilter("semua");
                  }}
                >
                  Reset Pencarian &amp; Filter
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="rounded-large border border-border bg-card p-4 sm:p-6 shadow-card">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Kolom Kiri: Daftar Kartu Laporan Saya (Frame 40) */}
            <div className="space-y-3.5 lg:col-span-5 lg:max-h-[1120px] lg:overflow-y-auto lg:pr-1">
              {laporanTersaring.map((item) => {
                const terpilih = itemAktif?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => pilihLaporan(item)}
                    aria-pressed={terpilih}
                    className={cn(
                      "w-full cursor-pointer rounded-card border p-4 text-left transition-all",
                      terpilih
                        ? "border-brand bg-selection-bg shadow-2xs"
                        : "border-border bg-page hover:border-selection-border hover:bg-card",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-fg-muted-strong tabular-nums">
                        #{item.aduanKode}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>

                    <h2 className="mt-2 text-[17px] font-bold text-fg line-clamp-1">
                      {item.kategori}
                    </h2>
                    <p className="mt-0.5 text-[14px] text-fg-muted-strong line-clamp-1">
                      {item.alamat}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-control px-2.5 py-1 font-medium text-fg",
                            terpilih ? "bg-card" : "bg-subtle",
                          )}
                        >
                          {item.opdSingkatan}
                        </span>
                        <span
                          className={cn(
                            "rounded-control px-2.5 py-1 font-medium text-fg tabular-nums",
                            terpilih ? "bg-card" : "bg-subtle",
                          )}
                        >
                          Keparahan {item.keparahan}/5
                        </span>
                      </div>
                      <span className="font-medium text-fg-muted-strong tabular-nums">
                        {item.jumlahPelapor} Pelapor
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Kolom Kanan: Detail Laporan Terpilih (Frame 41) */}
            {itemAktif && (
              <div className="rounded-large border border-border bg-page p-5 sm:p-6 space-y-6 lg:col-span-7">
                {/* Header Detail */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-fg-muted-strong tabular-nums">
                        #{itemAktif.aduanKode}
                      </span>
                      <StatusBadge status={itemAktif.status} />
                    </div>
                    <Link
                      href={`/warga/aduan/${encodeURIComponent(itemAktif.aduanId ?? itemAktif.aduanKode)}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                    >
                      <span>Buka detail penuh</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <h2 className="text-[20px] font-bold text-fg leading-snug">
                    {itemAktif.kategori}
                  </h2>
                  <p className="text-sm text-fg-muted-strong">{itemAktif.alamat}</p>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-sm text-fg">
                    <span className="font-medium">{itemAktif.opdNama}</span>
                    <span className="text-fg-muted">·</span>
                    <PrioritasBadge skor={itemAktif.skorPrioritas} awalan />
                  </div>

                  {itemAktif.status === "selesai" && (
                    <div className="pt-2">
                      <Link
                        href={`/warga/verifikasi?kode=${encodeURIComponent(itemAktif.aduanKode)}`}
                        className="inline-flex h-10 items-center gap-2 rounded-control bg-oranye px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-oranye-strong"
                      >
                        <Columns2 className="h-4 w-4" aria-hidden="true" />
                        <span>Verifikasi Before-After</span>
                      </Link>
                    </div>
                  )}
                </div>

                {/* Foto Bukti & Box Ringkasan (Frame 42 + Frame 44) */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="h-44 overflow-hidden rounded-card border border-border sm:col-span-5">
                    <FotoLaporanLaporanku
                      src={itemAktif.fotoSebelumUrl}
                      kategori={itemAktif.kategori}
                    />
                  </div>
                  <div className="flex flex-col justify-center rounded-card border border-border bg-subtle p-4 sm:col-span-7">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-fg-muted-strong">
                        Ringkasan
                      </span>
                      {memuatDetailId === itemAktif.id && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-fg-muted">
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          Memuat detail...
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-fg">
                      {itemAktif.ringkasan}
                    </p>
                  </div>
                </div>

                {/* Timeline Status Penanganan (Frame 53) */}
                <div className="space-y-4 border-t border-border pt-5">
                  <h3 className="text-base font-bold text-fg">
                    Timeline Status Penanganan
                  </h3>

                  <ol className="space-y-4">
                    {itemAktif.timelineSteps.map((step) => (
                      <li key={step.nomor} className="flex items-start gap-3.5">
                        {step.state === "selesai" ? (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-status-sukses-fg text-white">
                            <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                          </span>
                        ) : step.state === "aktif" ? (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-oranye text-white">
                            <Hourglass className="h-4 w-4" aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-border text-fg-muted">
                            <Clock className="h-4 w-4" aria-hidden="true" />
                          </span>
                        )}

                        <div className="flex-1 pt-0.5">
                          <div
                            className={cn(
                              "text-[15px] font-semibold",
                              step.state === "aktif"
                                ? "text-oranye-strong"
                                : "text-fg",
                            )}
                          >
                            {step.nomor}. {step.judul}
                          </div>
                          <p className="mt-0.5 text-[13.5px] leading-relaxed text-fg-muted-strong">
                            {step.waktu && (
                              <span className="font-medium text-fg tabular-nums">
                                {step.waktu} •{" "}
                              </span>
                            )}
                            {step.deskripsi}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Warga Melaporkan Kerusakan Ini + Galeri & Pendukung (Group 1) */}
                <div className="space-y-4 border-t border-border pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-fg" aria-hidden="true" />
                      <h3 className="text-base font-bold text-fg tabular-nums">
                        {itemAktif.jumlahPelapor} Warga Melaporkan Kerusakan Ini
                      </h3>
                    </div>
                    <span className="rounded-full bg-status-info-bg px-3 py-1 text-xs font-semibold text-brand">
                      {itemAktif.peran === "utama"
                        ? "Laporan Induk"
                        : "Laporan Pendukung"}
                    </span>
                  </div>

                  {/* Galeri Foto Laporan & Bukti */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-fg-muted-strong">
                      Dokumentasi Laporan
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="h-20 overflow-hidden rounded-control border border-border bg-card">
                        <FotoLaporanLaporanku
                          src={itemAktif.fotoSebelumUrl}
                          kategori={itemAktif.kategori}
                          ringkas
                        />
                      </div>
                      {itemAktif.fotoSesudahUrl && (
                        <div className="h-20 overflow-hidden rounded-control border border-border bg-card">
                          <FotoLaporanLaporanku
                            src={itemAktif.fotoSesudahUrl}
                            kategori={itemAktif.kategori}
                            ringkas
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Daftar Laporan Pendukung */}
                  {itemAktif.pendukungList.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-fg-muted-strong">
                        Daftar Laporan Pendukung
                      </div>
                      <div className="space-y-2">
                        {itemAktif.pendukungList.map((p) => (
                          <div
                            key={p.tag}
                            className="flex items-center justify-between gap-3 rounded-control bg-subtle px-4 py-2.5 text-xs sm:text-sm"
                          >
                            <div>
                              <div className="font-semibold text-fg">{p.label}</div>
                              <div className="text-xs text-fg-muted tabular-nums">
                                {p.waktu}
                              </div>
                            </div>
                            <span className="font-semibold text-fg-muted-strong">
                              {p.tag}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
