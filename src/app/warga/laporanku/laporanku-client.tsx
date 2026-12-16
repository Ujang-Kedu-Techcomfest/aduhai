"use client";

import * as React from "react";
import { PitaKepala } from "@/components/publik/header-halaman";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  Check,
  Construction,
  FileText,
  LampFloor,
  Loader2,
  ScanSearch,
  Search,
  ShieldAlert,
  Trees,
  Users,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  PrioritasBadge,
  Select,
  StatusBadge,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { LihatFoto } from "@/components/ui/lihat-foto";
import { PanelPenilaianPerbaikan } from "@/components/warga/panel-penilaian-perbaikan";
import type { ItemLaporanku } from "@/components/warga/laporanku-helper";
import { TimelineStatusPenanganan } from "@/components/warga/timeline-status-penanganan";
import { muatDetailLaporankuAksi } from "./actions";
import { JudulAduan } from "@/components/publik/judul-aduan";
import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";

const OPSI_FILTER_STATUS = [
  { value: "semua", label: "Semua" },
  { value: "menunggu_verifikasi", label: "Menunggu Verifikasi" },
  { value: "didisposisikan", label: "Didisposisikan" },
  { value: "dikerjakan", label: "Dalam Pengerjaan" },
  { value: "menunggu_cek_bukti", label: "Menunggu Hasil Cek" },
  { value: "perlu_tinjau_bukti", label: "Bukti Perlu Ditinjau" },
  { value: "foto_ulang", label: "Foto Ulang" },
  { value: "selesai", label: "Selesai" },
  { value: "selesai_terverifikasi", label: "Selesai Terverifikasi" },
  { value: "dibuka_kembali", label: "Dibuka Kembali" },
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
  tabAwal = "semua",
  kodeAwal = "",
}: {
  daftarLaporan: ItemLaporanku[];
  kueriAwal?: string;
  gagalMuat?: boolean;
  tabAwal?: "semua" | "siap_nilai";
  kodeAwal?: string;
}) {
  const router = useRouter();
  const [detailTambahanById, setDetailTambahanById] = React.useState<
    Record<string, ItemLaporanku>
  >({});
  const [inputCari, setInputCari] = React.useState(kueriAwal);
  const [kataKunci, setKataKunci] = React.useState(kueriAwal);
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [chipCepat, setChipCepat] = React.useState<
    "semua" | "aktif" | "siap_nilai" | "tuntas"
  >(tabAwal);
  const idPertama = daftarLaporan[0]?.id ?? "";
  const [pilihanState, setPilihanState] = React.useState<{
    topId: string;
    id: string;
  } | null>(() => {
    // Dari notifikasi / alamat lama /warga/verifikasi?kode=…: langsung pilih aduan itu.
    const k = kodeAwal.trim().toLowerCase();
    const cocok = k ? daftarLaporan.find((d) => d.aduanKode.toLowerCase() === k) : undefined;
    if (cocok) return { topId: idPertama, id: cocok.id };
    if (tabAwal === "siap_nilai") {
      const nilai = daftarLaporan.find((d) => d.status === "selesai");
      if (nilai) return { topId: idPertama, id: nilai.id };
    }
    return null;
  });
  const [memuatDetailId, setMemuatDetailId] = React.useState<string | null>(null);
  const [fotoTerbuka, setFotoTerbuka] = React.useState<number | null>(null);
  const tutupFoto = React.useCallback(() => setFotoTerbuka(null), []);
  const perluRefreshRef = React.useRef(true);

  React.useEffect(() => {
    if (perluRefreshRef.current) {
      perluRefreshRef.current = false;
      router.refresh();
    }
    return () => {
      perluRefreshRef.current = true;
    };
  }, [router]);

  const daftarItem = React.useMemo(() => {
    return daftarLaporan.map((baru) => {
      const detail = detailTambahanById[baru.id];
      if (
        detail &&
        detail.detailDimuat &&
        !baru.detailDimuat &&
        detail.aduanId === baru.aduanId &&
        detail.statusLaporan === baru.statusLaporan &&
        detail.status === baru.status
      ) {
        return detail;
      }
      return baru;
    });
  }, [daftarLaporan, detailTambahanById]);

  const terpilihId =
    pilihanState &&
    pilihanState.topId === idPertama &&
    daftarItem.some((item) => item.id === pilihanState.id)
      ? pilihanState.id
      : idPertama;

  const ringkasanKpi = React.useMemo(() => {
    let induk = 0;
    let menungguDisposisi = 0;
    let pengerjaan = 0;
    let siapNilai = 0;
    let tuntas = 0;
    for (const it of daftarItem) {
      if (it.peran === "utama") induk += 1;
      if (
        it.statusLaporan === "menunggu_ai" ||
        it.status === "menunggu_verifikasi" ||
        it.status === "didisposisikan"
      ) {
        menungguDisposisi += 1;
      } else if (
        it.status === "dikerjakan" ||
        it.status === "menunggu_cek_bukti" ||
        it.status === "perlu_tinjau_bukti" ||
        it.status === "foto_ulang" ||
        it.status === "dibuka_kembali"
      ) {
        pengerjaan += 1;
      } else if (it.status === "selesai") {
        siapNilai += 1;
      } else if (it.status === "selesai_terverifikasi") {
        tuntas += 1;
      }
    }
    return {
      total: daftarItem.length,
      induk,
      pendukung: daftarItem.length - induk,
      menungguDisposisi,
      pengerjaan,
      siapNilai,
      tuntas,
      selesaiTotal: siapNilai + tuntas,
    };
  }, [daftarItem]);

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
      const cocokChip =
        chipCepat === "semua"
          ? true
          : chipCepat === "aktif"
            ? item.status !== "selesai" &&
              item.status !== "selesai_terverifikasi" &&
              item.status !== "ditolak"
            : chipCepat === "siap_nilai"
              ? item.status === "selesai"
              : item.status === "selesai_terverifikasi";
      return cocokQ && cocokStatus && cocokChip;
    });
  }, [daftarItem, kataKunci, statusFilter, chipCepat]);

  const itemAktif =
    laporanTersaring.find((i) => i.id === terpilihId) ??
    laporanTersaring[0] ??
    null;

  async function pilihLaporan(item: ItemLaporanku) {
    setPilihanState({ topId: idPertama, id: item.id });
    if (item.aduanId && !item.detailDimuat) {
      setMemuatDetailId(item.id);
      try {
        const detail = await muatDetailLaporankuAksi(
          item.kodeLaporan,
          item.aduanId,
          item.aduanKode,
        );
        if (detail) {
          setDetailTambahanById((prev) => ({
            ...prev,
            [item.id]: detail,
          }));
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
    <div className="text-fg">
      {/* Header Halaman Laporanku */}
      <PitaKepala>
        <div className="max-w-2xl space-y-2">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">Laporan saya</p>
          <h1 className="text-balance text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px]">
            Laporanku
          </h1>
          <p className="text-[15px] leading-relaxed sm:text-[16px] text-white/75">
            Pantau setiap tahap penanganan laporan Anda, dari pemeriksaan AI
            hingga Anda menilai hasil perbaikannya.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            href="/warga/semua-laporan"
            className="inline-flex h-10 items-center gap-1.5 rounded-control border border-white/35 bg-white/[0.06] px-4 text-sm font-semibold text-white transition-colors hover:border-white/60 hover:bg-white/15"
          >
            <span>Semua Aduan</span>
          </Link>
          <Link
            href="/warga/lapor"
            className="inline-flex h-10 items-center gap-2 rounded-control bg-oranye px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgb(234_88_12/0.7)] transition-colors hover:bg-oranye-strong"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Buat Laporan Baru</span>
          </Link>
        </div>
      </PitaKepala>
      <div className="wadah space-y-6 py-7 sm:py-9">

      {/* 4 Kartu Ringkasan KPI Biru Navy (seragam dengan halaman Publik) */}
      <section
        aria-label="Ringkasan laporan saya"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Total Laporan Saya
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanKpi.total}
          </p>
          <p className="truncate text-xs text-white/75 tabular-nums">
            {ringkasanKpi.induk} laporan induk · {ringkasanKpi.pendukung}{" "}
            dukungan
          </p>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Menunggu &amp; Disposisi
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanKpi.menungguDisposisi}
          </p>
          <p className="truncate text-xs text-white/75">
            Pemeriksaan AI, admin, atau antrean OPD
          </p>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Dalam Pengerjaan
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanKpi.pengerjaan}
          </p>
          <p className="truncate text-xs text-white/75">
            Ditangani petugas atau cek bukti perbaikan
          </p>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Siap Dinilai / Tuntas
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanKpi.selesaiTotal}
          </p>
          <p className="truncate text-xs text-white/75 tabular-nums">
            {ringkasanKpi.siapNilai} menunggu penilaian · {ringkasanKpi.tuntas}{" "}
            tuntas
          </p>
        </article>
      </section>

      {/* Panel Pencarian & Filter Terpadu */}
      <div className="rounded-large border border-border bg-card p-4 sm:p-5 shadow-card space-y-3.5">
        <form
          onSubmit={handleCariSubmit}
          className="grid grid-cols-1 gap-3 lg:grid-cols-12"
        >
          <div className="lg:col-span-7">
            <label htmlFor="laporanku-cari" className="sr-only">
              Cari laporan saya
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                aria-hidden="true"
              />
              <input
                id="laporanku-cari"
                type="search"
                value={inputCari}
                onChange={(e) => {
                  setInputCari(e.target.value);
                  setKataKunci(e.target.value);
                }}
                placeholder="Cari kode aduan (contoh: ADH-000018), jenis kerusakan, atau alamat..."
                className="h-10 w-full rounded-control border border-border-control bg-page/70 pl-9 pr-3 text-sm text-fg placeholder:text-fg-muted focus:border-brand focus:bg-card focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <Select
              value={statusFilter}
              onValueChange={setStatusFilter}
              options={OPSI_FILTER_STATUS}
              placeholder="Semua Status"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-control bg-brand px-4 text-sm font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
            >
              Terapkan
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "semua", label: `Semua (${ringkasanKpi.total})` },
                {
                  id: "aktif",
                  label: `Sedang Diproses (${ringkasanKpi.menungguDisposisi + ringkasanKpi.pengerjaan})`,
                },
                {
                  id: "siap_nilai",
                  label: `Perlu Dinilai (${ringkasanKpi.siapNilai})`,
                },
                { id: "tuntas", label: `Tuntas (${ringkasanKpi.tuntas})` },
              ] as const
            ).map((chip) => {
              const aktif = chipCepat === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setChipCepat(chip.id)}
                  aria-pressed={aktif}
                  className={cn(
                    "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors tabular-nums",
                    aktif
                      ? "border-brand bg-brand text-white"
                      : "border-border bg-page/70 text-fg-muted-strong hover:border-selection-border hover:bg-card",
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {(kataKunci || statusFilter !== "semua" || chipCepat !== "semua") && (
            <button
              type="button"
              onClick={() => {
                setInputCari("");
                setKataKunci("");
                setStatusFilter("semua");
                setChipCepat("semua");
              }}
              className="cursor-pointer text-xs font-semibold text-brand hover:underline"
            >
              Reset filter
            </button>
          )}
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
              daftarItem.length === 0
                ? "Belum Ada Laporan"
                : chipCepat === "siap_nilai" && !kataKunci && statusFilter === "semua"
                  ? "Belum ada perbaikan untuk dinilai"
                  : "Tidak Ada Laporan yang Cocok"
            }
            deskripsi={
              daftarItem.length === 0
                ? "Anda belum pernah membuat laporan kerusakan infrastruktur. Jika melihat jalan berlubang atau fasilitas rusak, laporkan sekarang."
                : chipCepat === "siap_nilai" && !kataKunci && statusFilter === "semua"
                  ? "Saat dinas menyelesaikan perbaikan laporan Anda, aduannya muncul di sini. Anda punya 14 hari untuk menilai hasilnya."
                : "Tidak ditemukan laporan dengan kata kunci atau filter status tersebut."
            }
            aksi={
              daftarItem.length === 0 ? (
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
                    setChipCepat("semua");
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
            {/* Kolom Kiri: Daftar Kartu Laporan Saya */}
            <div className="space-y-3 lg:col-span-5">
              <div className="flex items-center justify-between px-1 text-xs font-medium text-fg-muted-strong">
                <span className="tabular-nums">
                  Menampilkan {laporanTersaring.length} dari {daftarItem.length} laporan
                </span>
                <span>Klik kartu untuk pratinjau</span>
              </div>

              <div className="space-y-3 lg:max-h-[1120px] lg:overflow-y-auto lg:pr-1">
                {laporanTersaring.map((item) => {
                  const terpilih = itemAktif?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => pilihLaporan(item)}
                      aria-pressed={terpilih}
                      className={cn(
                        "w-full cursor-pointer rounded-card border p-3.5 text-left transition-all",
                        terpilih
                          ? "border-brand bg-selection-bg shadow-2xs ring-1 ring-brand/15"
                          : "border-border bg-page/65 hover:border-selection-border hover:bg-card",
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-control border border-border bg-subtle">
                          <FotoLaporanLaporanku
                            src={item.fotoSebelumUrl}
                            kategori={item.kategori}
                            ringkas
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                            <span className="whitespace-nowrap text-xs font-semibold text-fg-muted-strong tabular-nums">
                              {item.aduanId ? `#${item.aduanKode}` : item.kodeLaporan}
                            </span>
                            {item.statusLaporan === "menunggu_ai" ? (
                              <Badge tone="menunggu" ikon={ScanSearch}>
                                Menunggu Cek AI
                              </Badge>
                            ) : (
                              <StatusBadge status={item.status} />
                            )}
                          </div>

                          <JudulAduan as="h2" kategori={item.kategori} jenis={item.jenisKerusakan} kelasJudul="text-[15.5px]" />

                          <p className="text-xs text-fg-muted-strong line-clamp-1">
                            {item.alamat}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-[11.5px]">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded px-2 py-0.5 font-semibold text-fg",
                              terpilih ? "bg-card" : "bg-subtle",
                            )}
                          >
                            {item.opdSingkatan}
                          </span>
                          <span
                            className={cn(
                              "rounded px-2 py-0.5 font-medium text-fg tabular-nums",
                              terpilih ? "bg-card" : "bg-subtle",
                            )}
                          >
                            Keparahan {item.keparahan}/5
                          </span>
                        </div>
                        <span className="font-medium text-fg-muted-strong tabular-nums">
                          {item.jumlahPelapor} Pelapor · {item.tanggalMasuk.split(",")[0]}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Kolom Kanan: Detail Laporan Terpilih */}
            {itemAktif && (
              <div className="rounded-large border border-border bg-page/75 p-4 sm:p-5 space-y-4 lg:col-span-7">
                {/* Header Detail dalam Card Putih */}
                <div className="rounded-card border border-border bg-card p-5 space-y-3.5 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-subtle px-2.5 py-0.5 text-xs font-semibold text-brand tabular-nums">
                        {itemAktif.aduanId
                          ? `#${itemAktif.aduanKode} · ${itemAktif.kodeLaporan}`
                          : itemAktif.kodeLaporan}
                      </span>
                      {itemAktif.statusLaporan === "menunggu_ai" ? (
                        <Badge tone="menunggu" ikon={ScanSearch}>
                          Menunggu Cek AI
                        </Badge>
                      ) : (
                        <StatusBadge status={itemAktif.status} />
                      )}
                    </div>
                    {itemAktif.aduanId && (
                      <Link
                        href={`/warga/aduan/${encodeURIComponent(itemAktif.aduanId)}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                      >
                        <span>Buka detail penuh</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>

                  <div>
                    <h2 className="text-[20px] font-bold text-fg leading-snug">
                      {itemAktif.kategori}
                    </h2>
                    <p className="mt-0.5 text-sm text-fg-muted-strong">
                      {itemAktif.alamat}
                    </p>
                  </div>

                  <dl className="grid grid-cols-1 gap-x-6 gap-y-3 border-t border-border pt-3.5 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-fg-muted">OPD Penanggung Jawab</dt>
                      <dd className="mt-1 font-semibold text-fg">
                        {itemAktif.opdNama}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-muted">Prioritas &amp; Keparahan</dt>
                      <dd className="mt-1 flex flex-wrap items-center gap-2">
                        <PrioritasBadge skor={itemAktif.skorPrioritas} awalan />
                        <span className="font-semibold text-fg tabular-nums">
                          · Skala {itemAktif.keparahan}/5
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-muted">Masuk Sistem</dt>
                      <dd className="mt-1 font-medium text-fg tabular-nums">
                        {itemAktif.tanggalMasuk}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-muted">Dukungan Warga</dt>
                      <dd className="mt-1 font-semibold text-fg tabular-nums">
                        {itemAktif.jumlahPelapor} pelapor (
                        {itemAktif.peran === "utama"
                          ? "Laporan induk"
                          : "Pendukung"}
                        )
                      </dd>
                    </div>
                  </dl>

                </div>

                {/* Penilaian hasil perbaikan (dulu halaman Verifikasi Perbaikan) */}
                {itemAktif.aduanId &&
                  (itemAktif.status === "selesai" || itemAktif.status === "selesai_terverifikasi") && (
                    <PanelPenilaianPerbaikan
                      key={itemAktif.aduanId}
                      aduanId={itemAktif.aduanId}
                      onTerkirim={() => router.refresh()}
                    />
                  )}

                {/* Foto Bukti & Box Ringkasan Terisi Penuh */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="min-h-[190px] overflow-hidden rounded-card border border-border bg-card sm:col-span-5">
                    <FotoLaporanLaporanku
                      src={itemAktif.fotoSebelumUrl}
                      kategori={itemAktif.kategori}
                    />
                  </div>
                  <div className="flex flex-col justify-between gap-3 rounded-card border border-border bg-card p-4 sm:col-span-7 shadow-2xs">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-fg-muted-strong">
                          Identifikasi &amp; Ringkasan
                        </span>
                        {memuatDetailId === itemAktif.id && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-fg-muted">
                            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                            Memuat detail...
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-brand">
                        Jenis kerusakan: {rapikanJenisPetugas(itemAktif.jenisKerusakan) ?? itemAktif.kategori} · Kec.{" "}
                        {itemAktif.kecamatan}
                      </p>
                      <p className="text-[13.5px] leading-relaxed text-fg">
                        {itemAktif.ringkasan}
                      </p>
                      {itemAktif.alasanTolak && (
                        <p className="rounded-control border border-status-bahaya-fg/25 bg-status-bahaya-bg/50 px-3 py-2 text-xs text-status-bahaya-fg">
                          <strong>Catatan penolakan:</strong> {itemAktif.alasanTolak}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5 border-t border-border pt-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-fg-muted-strong">
                          Skor Prioritas Penanganan
                        </span>
                        <span className="font-bold text-brand tabular-nums">
                          {itemAktif.skorPrioritas} / 100
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{
                            width: `${Math.min(100, Math.max(8, itemAktif.skorPrioritas))}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Timeline Aduan dalam Card Putih */}
                <div className="rounded-card border border-border bg-card p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <h3 className="text-base font-bold text-fg">
                      Timeline Aduan
                    </h3>
                    <span className="text-xs font-medium text-fg-muted">
                      Terbaru di atas
                    </span>
                  </div>

                  <TimelineStatusPenanganan
                    riwayat={itemAktif.timelineRiwayat ?? []}
                    tampilkanPeran
                  />
                </div>

                {/* Warga Melaporkan Kerusakan Ini + Dokumentasi dalam Card Putih */}
                <div className="rounded-card border border-border bg-card p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <div className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-brand" aria-hidden="true" />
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

                  {/* Dokumentasi Sebelum & Sesudah (2 slot seimbang) */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-fg-muted-strong">
                      Dokumentasi Laporan
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="overflow-hidden rounded-control border border-border bg-page/50">
                        <button
                          type="button"
                          disabled={!itemAktif.fotoSebelumUrl}
                          onClick={() => setFotoTerbuka(0)}
                          aria-label="Perbesar foto awal laporan"
                          className="group block h-28 w-full cursor-zoom-in overflow-hidden disabled:cursor-default"
                        >
                          <span className="block h-full w-full transition-transform duration-200 group-hover:scale-[1.03] group-disabled:scale-100">
                            <FotoLaporanLaporanku
                              src={itemAktif.fotoSebelumUrl}
                              kategori={itemAktif.kategori}
                              ringkas
                            />
                          </span>
                        </button>
                        <div className="border-t border-border bg-subtle/60 px-3 py-1.5 text-xs font-semibold text-fg">
                          Foto Awal Laporan
                        </div>
                      </div>

                      {itemAktif.fotoSesudahUrl ? (
                        <div className="overflow-hidden rounded-control border border-border bg-page/50">
                          <button
                            type="button"
                            onClick={() => setFotoTerbuka(itemAktif.fotoSebelumUrl ? 1 : 0)}
                            aria-label="Perbesar foto bukti sesudah perbaikan"
                            className="group block h-28 w-full cursor-zoom-in overflow-hidden"
                          >
                            <span className="block h-full w-full transition-transform duration-200 group-hover:scale-[1.03]">
                              <FotoLaporanLaporanku
                                src={itemAktif.fotoSesudahUrl}
                                kategori={itemAktif.kategori}
                                ringkas
                              />
                            </span>
                          </button>
                          <div className="border-t border-border bg-status-sukses-bg/50 px-3 py-1.5 text-xs font-semibold text-status-sukses-fg">
                            Bukti Sesudah Perbaikan
                          </div>
                        </div>
                      ) : (
                        <div className="flex h-full min-h-[120px] flex-col justify-center rounded-control border border-dashed border-border bg-page/50 px-4 py-3 text-xs text-fg-muted-strong">
                          <span className="font-semibold text-fg">
                            Foto Sesudah Perbaikan
                          </span>
                          <span className="mt-1 leading-relaxed">
                            Belum tersedia. Foto bukti dari petugas lapangan akan
                            muncul di sini setelah perbaikan dikerjakan.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <LihatFoto
                    foto={[
                      ...(itemAktif.fotoSebelumUrl ? [{ src: itemAktif.fotoSebelumUrl, label: "Foto awal laporan" }] : []),
                      ...(itemAktif.fotoSesudahUrl ? [{ src: itemAktif.fotoSesudahUrl, label: "Bukti sesudah perbaikan" }] : []),
                    ]}
                    indeks={fotoTerbuka}
                    onTutup={tutupFoto}
                    onPindah={setFotoTerbuka}
                  />

                  {/* Daftar Laporan Pendukung */}
                  {itemAktif.pendukungList.length > 0 && (
                    <div className="space-y-2 border-t border-border pt-3">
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
    </div>
  );
}
