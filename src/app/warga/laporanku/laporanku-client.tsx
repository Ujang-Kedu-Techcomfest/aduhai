"use client";

import * as React from "react";
import { PitaKepala } from "@/components/publik/header-halaman";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Camera,
  Check,
  ChevronRight,
  CircleCheckBig,
  Construction,
  FileText,
  Hourglass,
  LampFloor,
  Loader2,
  MapPin,
  ScanSearch,
  Search,
  ShieldAlert,
  Trees,
  Wrench,
  ZoomIn,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  ResponsiveDialog,
  Select,
  StatusBadge,
} from "@/components/ui";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import { cn } from "@/lib/cn";
import { LihatFoto } from "@/components/ui/lihat-foto";
import { MenuUrutan, type OpsiUrutan } from "@/components/ui/menu-urutan";
import { umurLaporanPublik } from "@/components/publik/label-publik";
import { PanelPenilaianPerbaikan } from "@/components/warga/panel-penilaian-perbaikan";
import type {
  ItemLaporanku,
  ItemPendukungLaporanku,
} from "@/components/warga/laporanku-helper";
import {
  BadgeDilaporkanUlang,
  laporanUlangAktif,
  TimelineStatusPenanganan,
} from "@/components/warga/timeline-status-penanganan";
import { muatDetailLaporankuAksi } from "./actions";
import { JudulAduan } from "@/components/publik/judul-aduan";
import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";
import { Muncul } from "@/components/gerak";
import { AngkaNaik } from "@/components/gerak/angka-naik";
import { RincianSkorPrioritas } from "@/components/ui/rincian-skor-prioritas";

/** Kurva keluar yang sama dengan animasi masuk lain di ADUHAI. */
const EASE_KELUAR = [0.16, 1, 0.3, 1] as const;

const LABEL_PRIORITAS = {
  kritis: "Kritis",
  tinggi: "Tinggi",
  sedang: "Sedang",
  rendah: "Rendah",
} as const;

const OPSI_URUTAN: OpsiUrutan<"terbaru" | "urgensi" | "pelapor">[] = [
  { value: "terbaru", label: "Terbaru", panjang: "Terbaru" },
  { value: "urgensi", label: "Urgensi", panjang: "Urgensi tertinggi" },
  { value: "pelapor", label: "Pelapor", panjang: "Pelapor terbanyak" },
];

const OPSI_FILTER_STATUS = [
  { value: "semua", label: "Semua status" },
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

/** Foto kecil di daftar laporan (seragam dengan Peta & Aduan). */
function FotoMiniLaporanku({ src }: { src: string | null }) {
  const [gagalSrc, setGagalSrc] = React.useState<string | null>(null);
  const tampilFallback = !src || gagalSrc === src;
  return (
    <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-subtle text-fg-muted">
      {tampilFallback ? (
        <MapPin className="h-5 w-5 opacity-60" aria-hidden="true" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- thumbnail daftar ringkas
        <img
          src={src}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setGagalSrc(src)}
        />
      )}
    </span>
  );
}

function RingkasanIdentifikasiAduan({
  item,
  memuatDetail,
  labelPrioritas,
  empatKolom = false,
}: {
  item: ItemLaporanku;
  memuatDetail: boolean;
  labelPrioritas: string;
  empatKolom?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-semibold uppercase tracking-wider text-fg-muted">
            Identifikasi &amp; Ringkasan
          </span>
          {memuatDetail && (
            <span className="inline-flex items-center gap-1 text-[11px] text-fg-muted">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              Memuat detail...
            </span>
          )}
        </div>

        <p className="text-xs font-semibold text-brand">
          Jenis kerusakan:{" "}
          {rapikanJenisPetugas(item.jenisKerusakan) ?? item.kategori} · Kec.{" "}
          {item.kecamatan}
        </p>

        {item.ringkasan ? (
          <p className="text-[13.5px] leading-relaxed text-fg">{item.ringkasan}</p>
        ) : (
          <p className="text-[13.5px] italic text-fg-muted">Tanpa deskripsi pada laporan Anda.</p>
        )}

        {item.alasanTolak && (
          <p className="rounded-control bg-status-bahaya-bg/60 px-3 py-2 text-xs text-status-bahaya-fg">
            <strong>Catatan penolakan:</strong> {item.alasanTolak}
          </p>
        )}
      </div>

      <dl
        className={cn(
          "grid grid-cols-2 gap-x-5 gap-y-2.5 rounded-card bg-page text-xs",
          empatKolom ? "px-4 py-3 sm:grid-cols-4" : "px-3.5 py-3",
        )}
      >
        <div className="min-w-0">
          <dt className="text-[11.5px] text-fg-muted">OPD Penanggung Jawab</dt>
          <dd className={cn("mt-0.5 font-semibold", item.opdNama ? "text-fg" : "font-medium text-fg-muted")}>
            {item.opdNama ?? "Belum didisposisikan"}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11.5px] text-fg-muted">
            Prioritas &amp; Keparahan
          </dt>
          <dd className="mt-0.5 font-semibold text-fg tabular-nums">
            {labelPrioritas} · Skala {item.keparahan}/5
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11.5px] text-fg-muted">Masuk Sistem</dt>
          <dd className="mt-0.5 font-medium text-fg tabular-nums">
            {item.tanggalMasuk}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11.5px] text-fg-muted">Dukungan Warga</dt>
          <dd className="mt-0.5 font-semibold text-fg tabular-nums">
            {item.jumlahPelapor} pelapor (
            {item.peran === "utama" ? "Induk" : "Pendukung"})
          </dd>
        </div>
      </dl>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-fg-muted-strong">
            Skor Prioritas Penanganan
          </span>
          <span className="font-bold text-brand tabular-nums">
            {item.skorPrioritas} / 100
          </span>
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
          aria-hidden="true"
        >
          <motion.div
            key={item.id}
            className="h-full rounded-full bg-brand"
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, Math.max(8, item.skorPrioritas))}%` }}
            transition={{ duration: 0.7, delay: 0.1, ease: EASE_KELUAR }}
          />
        </div>
        {item.faktorSkor && (
          <RincianSkorPrioritas faktor={item.faktorSkor} skor={item.skorPrioritas} className="pt-1" />
        )}
      </div>
    </div>
  );
}

const BATAS_DAFTAR_RINGKAS = 5;

export function LaporankuClient({
  daftarLaporan,
  kueriAwal = "",
  gagalMuat = false,
  tabAwal = "semua",
  kodeAwal = "",
  waktuReferensiMs = 0,
}: {
  daftarLaporan: ItemLaporanku[];
  kueriAwal?: string;
  gagalMuat?: boolean;
  tabAwal?: "semua" | "siap_nilai";
  kodeAwal?: string;
  waktuReferensiMs?: number;
}) {
  const router = useRouter();
  const tingkatDari = useTingkatPrioritas();
  const [detailTambahanById, setDetailTambahanById] = React.useState<
    Record<string, ItemLaporanku>
  >({});
  const [inputCari, setInputCari] = React.useState(kueriAwal);
  const [kataKunci, setKataKunci] = React.useState(kueriAwal);
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [urutan, setUrutan] = React.useState<"terbaru" | "urgensi" | "pelapor">("terbaru");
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
  const [pendukungTerbuka, setPendukungTerbuka] =
    React.useState<ItemPendukungLaporanku | null>(null);
  const [fotoTerbuka, setFotoTerbuka] = React.useState<number | null>(null);
  const [daftarDiperluas, setDaftarDiperluas] = React.useState(false);
  const tutupFoto = React.useCallback(() => setFotoTerbuka(null), []);
  const perluRefreshRef = React.useRef(true);
  const daftarRef = React.useRef<HTMLDivElement>(null);
  const detailRef = React.useRef<HTMLDivElement>(null);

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
    const tersaring = daftarItem.filter((item) => {
      const cocokQ =
        !q ||
        item.aduanKode.toLowerCase().includes(q) ||
        item.kodeLaporan.toLowerCase().includes(q) ||
        !!item.jenisKerusakan?.toLowerCase().includes(q) ||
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

    if (urutan === "urgensi") {
      return [...tersaring].sort(
        (a, b) =>
          b.skorPrioritas - a.skorPrioritas ||
          Date.parse(b.dibuatPadaIso) - Date.parse(a.dibuatPadaIso),
      );
    }
    if (urutan === "pelapor") {
      return [...tersaring].sort(
        (a, b) =>
          b.jumlahPelapor - a.jumlahPelapor ||
          Date.parse(b.dibuatPadaIso) - Date.parse(a.dibuatPadaIso),
      );
    }
    return [...tersaring].sort(
      (a, b) => Date.parse(b.dibuatPadaIso) - Date.parse(a.dibuatPadaIso),
    );
  }, [daftarItem, kataKunci, statusFilter, chipCepat, urutan]);

  const itemAktif =
    laporanTersaring.find((i) => i.id === terpilihId) ??
    laporanTersaring[0] ??
    null;

  const daftarFotoLightbox = React.useMemo(() => {
    if (!itemAktif) return [];
    const daftar: Array<{ src: string; label: string }> = [];
    const sudah = new Set<string>();
    if (itemAktif.fotoSebelumUrl) {
      daftar.push({
        src: itemAktif.fotoSebelumUrl,
        label: "Sebelum · foto warga",
      });
      sudah.add(itemAktif.fotoSebelumUrl);
    }
    if (itemAktif.fotoSesudahUrl) {
      daftar.push({
        src: itemAktif.fotoSesudahUrl,
        label: "Sesudah · foto petugas",
      });
      sudah.add(itemAktif.fotoSesudahUrl);
    }
    for (const p of itemAktif.pendukungList) {
      if (p.fotoUrl && !sudah.has(p.fotoUrl)) {
        daftar.push({
          src: p.fotoUrl,
          label: p.fotoAsalKode ? `Foto aduan asal ${p.fotoAsalKode}` : `${p.label} · ${p.kode}`,
        });
        sudah.add(p.fotoUrl);
      }
    }
    return daftar;
  }, [itemAktif]);

  function bukaFotoUrl(url: string) {
    const idx = daftarFotoLightbox.findIndex((f) => f.src === url);
    if (idx >= 0) setFotoTerbuka(idx);
  }

  async function pilihLaporan(item: ItemLaporanku) {
    setPendukungTerbuka(null);
    setPilihanState({ topId: idPertama, id: item.id });
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      requestAnimationFrame(() =>
        detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    }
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
              className="inline-flex h-10 items-center gap-2 rounded-control border border-white/35 bg-white/[0.06] px-4 text-sm font-semibold text-white transition-[background-color,border-color,transform] duration-200 hover:border-white/60 hover:bg-white/15 active:scale-[0.97]"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>Semua Aduan</span>
            </Link>
            <Link
              href="/warga/lapor"
              className="group/lapor inline-flex h-10 items-center gap-2 rounded-control bg-oranye px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgb(234_88_12/0.7)] transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:bg-oranye-strong hover:shadow-[0_14px_28px_-12px_rgb(234_88_12/0.85)] active:translate-y-0 active:scale-[0.97]"
            >
              <span>Buat laporan</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover/lapor:translate-x-0.5" aria-hidden="true" />
            </Link>
        </div>
      </PitaKepala>
      <div className="wadah space-y-6 py-7 sm:py-9">

      {/* 4 kartu ringkasan: gaya sama dengan kartu KPI Tentang & Statistik */}
      <section
        aria-label="Ringkasan laporan saya"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {(
          [
            {
              judul: "Total Laporan Saya",
              nilai: ringkasanKpi.total,
              sub: `${ringkasanKpi.induk} laporan induk · ${ringkasanKpi.pendukung} dukungan`,
              Ikon: FileText,
            },
            {
              judul: "Menunggu & Disposisi",
              nilai: ringkasanKpi.menungguDisposisi,
              sub: "Pemeriksaan AI, admin, atau antrean OPD",
              Ikon: Hourglass,
            },
            {
              judul: "Dalam Pengerjaan",
              nilai: ringkasanKpi.pengerjaan,
              sub: "Ditangani petugas atau cek bukti perbaikan",
              Ikon: Wrench,
            },
            {
              judul: "Siap Dinilai / Tuntas",
              nilai: ringkasanKpi.selesaiTotal,
              sub: `${ringkasanKpi.siapNilai} menunggu penilaian · ${ringkasanKpi.tuntas} tuntas`,
              Ikon: CircleCheckBig,
            },
          ] as const
        ).map(({ judul, nilai, sub, Ikon }, i) => (
          <Muncul key={judul} segera tunda={0.1 + i * 0.07}>
            <article className="flex h-full flex-col justify-between gap-2.5 rounded-card border border-border bg-card p-5 shadow-2xs transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-brand/20 hover:shadow-card">
              <h2 className="flex items-center gap-2 text-[13px] font-medium text-fg-muted-strong">
                <Ikon className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
                {judul}
              </h2>
              <p className="text-[32px] font-bold leading-none tracking-tight text-brand tabular-nums sm:text-[34px]">
                <AngkaNaik nilai={nilai} />
              </p>
              <p className="truncate text-[12.5px] leading-snug text-fg-muted tabular-nums">{sub}</p>
            </article>
          </Muncul>
        ))}
      </section>

      {/* Toolbar Pencarian & Filter Sebaris ala Laporan Masuk Admin */}
      <Muncul segera tunda={0.36} className="relative z-20">
      <div className="flex flex-wrap items-center gap-2.5">
        <form
          onSubmit={handleCariSubmit}
          className="relative min-w-[220px] flex-1 sm:max-w-[320px]"
        >
          <label htmlFor="laporanku-cari" className="sr-only">
            Cari laporan saya
          </label>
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
            placeholder="Cari kode (ADH-...), kerusakan, alamat…"
            className="h-10 w-full rounded-control border border-border bg-card pl-9 pr-3 text-[13.5px] text-fg placeholder:text-fg-muted transition-colors hover:border-border-control focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
          />
        </form>

        <div
          role="group"
          aria-label="Saring laporan"
          className="flex flex-wrap gap-1.5"
        >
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
                  "relative h-10 cursor-pointer rounded-full border px-3.5 text-[13px] font-medium transition-[border-color,color,transform] duration-[var(--duration-cepat)] active:scale-[0.97] tabular-nums",
                  aktif
                    ? "border-brand bg-card text-fg-inverse"
                    : "border-border bg-card text-fg hover:border-brand hover:text-brand",
                )}
              >
                {aktif && (
                  <motion.span
                    layoutId="chip-aktif-laporanku"
                    className="absolute inset-[-1px] rounded-full bg-brand"
                    transition={{ type: "spring", stiffness: 520, damping: 40 }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative">{chip.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex w-full items-center gap-2.5 sm:ml-auto sm:w-auto">
          <div className="w-full sm:w-[205px]">
            <Select
              value={statusFilter}
              onValueChange={setStatusFilter}
              options={OPSI_FILTER_STATUS}
              placeholder="Semua Status"
            />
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
              className="shrink-0 cursor-pointer text-xs font-semibold text-brand hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>
      </Muncul>

      {/* Master-Detail Dua Kartu Seimbang ala Laporan Masuk Admin */}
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
                  <span>Buat laporan</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
        <Muncul segera tunda={0.44} className="grid grid-cols-1 items-start gap-4 [&>*]:min-w-0 lg:grid-cols-[minmax(320px,380px)_1fr] lg:gap-5">
          {/* Kartu Kiri: Daftar Laporan Saya (identik dengan Peta & Aduan) */}
          <div
            ref={daftarRef}
            className="flex scroll-mt-24 flex-col rounded-large border border-border bg-card shadow-card lg:sticky lg:top-[88px] lg:max-h-[calc(100dvh-112px)] lg:overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div>
                <h2 className="text-[15px] font-semibold text-fg">
                  Daftar laporan
                </h2>
                <p className="text-xs text-fg-muted tabular-nums">
                  {laporanTersaring.length} dari {daftarItem.length} laporan
                </p>
              </div>
              <MenuUrutan
                id="urutan-daftar-laporanku"
                nilai={urutan}
                onPilih={setUrutan}
                opsi={OPSI_URUTAN}
              />
            </div>

            <ul className="divide-y divide-border lg:overflow-y-auto lg:overscroll-contain">
              <AnimatePresence initial={true} mode="popLayout">
              {laporanTersaring.map((item, idx) => {
                const terpilih = itemAktif?.id === item.id;
                const selesai =
                  item.status === "selesai" ||
                  item.status === "selesai_terverifikasi" ||
                  item.status === "ditolak";
                const tingkat = tingkatDari(item.skorPrioritas);
                return (
                  <motion.li
                    key={item.id}
                    className={cn(
                      !daftarDiperluas &&
                        idx >= BATAS_DAFTAR_RINGKAS &&
                        "hidden lg:block",
                    )}
                    layout="position"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.45, delay: Math.min(idx, 8) * 0.045, ease: EASE_KELUAR }}
                  >
                    <button
                      type="button"
                      onClick={() => pilihLaporan(item)}
                      aria-pressed={terpilih}
                      className={cn(
                        "group relative flex w-full cursor-pointer gap-3 px-4 py-3 text-left transition-colors duration-200",
                        terpilih ? "bg-selection-bg" : "hover:bg-subtle/70",
                      )}
                    >
                      {terpilih && (
                        <motion.span
                          layoutId="penanda-laporanku"
                          className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-brand"
                          transition={{ type: "spring", stiffness: 480, damping: 38 }}
                          aria-hidden="true"
                        />
                      )}
                      <FotoMiniLaporanku src={item.fotoSebelumUrl ?? null} />

                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-semibold tabular-nums text-fg-muted">
                            {item.aduanId ? item.aduanKode : item.kodeLaporan}
                          </span>
                          {item.statusLaporan === "menunggu_ai" ? (
                            <Badge tone="menunggu" ikon={ScanSearch}>
                              Menunggu Cek AI
                            </Badge>
                          ) : laporanUlangAktif(item) ? (
                            <BadgeDilaporkanUlang />
                          ) : (
                            <StatusBadge status={item.status} />
                          )}
                        </span>

                        <JudulAduan
                          as="h2"
                          className="mt-1"
                          kategori={item.kategori}
                          jenis={item.jenisKerusakan}
                          laporanUlang={item.laporanUlang}
                          kelasJudul="text-[14.5px] transition-colors group-hover:text-brand"
                        />

                        <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[12.5px] text-fg-muted-strong">
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0 text-fg-muted"
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.alamat}</span>
                        </span>

                        {item.alasanTolak && (
                          <span className="mt-1 line-clamp-1 text-[12px] text-status-bahaya-fg">
                            Alasan ditolak: {item.alasanTolak}
                          </span>
                        )}

                        {/* Peran Anda + OPD (hanya bila sudah ditugaskan) */}
                        <span className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px] font-medium">
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-px",
                              item.peran === "utama"
                                ? "bg-brand/8 text-brand"
                                : "bg-subtle text-fg-muted-strong",
                            )}
                          >
                            {item.peran === "utama" ? "Pelapor pertama" : "Dukungan Anda"}
                          </span>
                          {item.opdSingkatan && (
                            <span className="rounded-full border border-border px-1.5 py-px text-fg-muted-strong" title={item.opdNama ?? undefined}>
                              {item.opdSingkatan}
                            </span>
                          )}
                        </span>

                        <span className="mt-1.5 flex items-center justify-between gap-2 text-[11.5px] tabular-nums text-fg-muted">
                          <span className="truncate">
                            {item.jumlahPelapor} pelapor ·{" "}
                            {waktuReferensiMs
                              ? umurLaporanPublik(
                                  item.dibuatPadaIso,
                                  waktuReferensiMs,
                                )
                              : item.tanggalMasuk.split(",")[0]}
                          </span>
                          {!selesai && item.aduanId && (
                            <span
                              className={cn(
                                "shrink-0",
                                tingkat === "kritis"
                                  ? "font-semibold text-prioritas-kritis-fg"
                                  : tingkat === "tinggi"
                                    ? "font-semibold text-prioritas-tinggi-fg"
                                    : "font-medium text-fg-muted-strong",
                              )}
                            >
                              {LABEL_PRIORITAS[tingkat]} · {item.skorPrioritas}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </motion.li>
                );
              })}
              </AnimatePresence>
            </ul>
            {laporanTersaring.length > BATAS_DAFTAR_RINGKAS && (
              <div className="border-t border-border p-2.5 lg:hidden">
                <button
                  type="button"
                  onClick={() => setDaftarDiperluas((v) => !v)}
                  className="flex h-10 w-full cursor-pointer items-center justify-center rounded-control text-[13px] font-semibold text-brand transition-colors hover:bg-subtle"
                >
                  {daftarDiperluas
                    ? "Ringkas daftar laporan"
                    : `Lihat semua laporan (${laporanTersaring.length})`}
                </button>
              </div>
            )}
          </div>

          {/* Kartu Kanan: Detail Laporan Terpilih */}
          {itemAktif && (
            <div
              ref={detailRef}
              className="scroll-mt-24 rounded-large border border-border bg-card p-5 shadow-card sm:p-6"
            >
              <AnimatePresence mode="wait" initial={false}>
              <motion.article
                key={itemAktif.id}
                className="flex flex-col gap-5"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: EASE_KELUAR }}
              >
                <div className="lg:hidden">
                  <button
                    type="button"
                    onClick={() =>
                      daftarRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-brand hover:underline"
                  >
                    ↑ Kembali ke daftar
                  </button>
                </div>
                {/* Header */}
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-brand tabular-nums">
                      {itemAktif.aduanId
                        ? `#${itemAktif.aduanKode} · ${itemAktif.kodeLaporan}`
                        : itemAktif.kodeLaporan}
                    </p>
                    <JudulAduan
                      as="h2"
                      className="mt-1"
                      kategori={itemAktif.kategori}
                      jenis={itemAktif.jenisKerusakan}
                      kelasJudul="text-[22px] tracking-tight"
                    />
                    <p className="mt-1 flex items-start gap-1.5 text-[13.5px] text-fg-muted-strong">
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>{itemAktif.alamat}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {itemAktif.statusLaporan === "menunggu_ai" ? (
                      <Badge tone="menunggu" ikon={ScanSearch}>
                        Menunggu Cek AI
                      </Badge>
                    ) : laporanUlangAktif(itemAktif) ? (
                      <BadgeDilaporkanUlang />
                    ) : (
                      <StatusBadge status={itemAktif.status} />
                    )}
                    {itemAktif.aduanId && (
                      <Link
                        href={`/warga/aduan/${encodeURIComponent(itemAktif.aduanId)}`}
                        className="group/tautan inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                      >
                        <span>Buka detail penuh</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/tautan:translate-x-0.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </header>

                {/* Blok Fokus: Sebelum–Sesudah berdampingan saat bukti tersedia, atau Foto + Ringkasan 2 kolom */}
                {itemAktif.fotoSesudahUrl ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <figure>
                        <button
                          type="button"
                          disabled={!itemAktif.fotoSebelumUrl}
                          onClick={() => setFotoTerbuka(0)}
                          aria-label="Perbesar foto sebelum perbaikan"
                          className={cn(
                            "group relative block aspect-[16/10] w-full overflow-hidden rounded-card border border-border bg-subtle",
                            itemAktif.fotoSebelumUrl
                              ? "cursor-zoom-in"
                              : "cursor-default",
                          )}
                        >
                          <span className="block h-full w-full transition-transform duration-200 group-hover:scale-[1.03] group-disabled:scale-100">
                            <FotoLaporanLaporanku
                              src={itemAktif.fotoSebelumUrl}
                              kategori={itemAktif.kategori}
                            />
                          </span>
                          <span className="absolute bottom-2.5 left-2.5 rounded-control bg-black/70 px-2 py-0.5 text-[11.5px] font-medium text-white">
                            Sebelum · foto warga
                          </span>
                        </button>
                      </figure>

                      <figure>
                        <button
                          type="button"
                          onClick={() =>
                            setFotoTerbuka(itemAktif.fotoSebelumUrl ? 1 : 0)
                          }
                          aria-label="Perbesar foto sesudah perbaikan"
                          className="group relative block aspect-[16/10] w-full cursor-zoom-in overflow-hidden rounded-card border border-border bg-subtle"
                        >
                          <span className="block h-full w-full transition-transform duration-200 group-hover:scale-[1.03]">
                            <FotoLaporanLaporanku
                              src={itemAktif.fotoSesudahUrl}
                              kategori={itemAktif.kategori}
                            />
                          </span>
                          <span className="absolute bottom-2.5 left-2.5 rounded-control bg-black/70 px-2 py-0.5 text-[11.5px] font-medium text-white">
                            Sesudah · foto petugas
                          </span>
                        </button>
                      </figure>
                    </div>

                    <RingkasanIdentifikasiAduan
                      item={itemAktif}
                      memuatDetail={memuatDetailId === itemAktif.id}
                      labelPrioritas={
                        LABEL_PRIORITAS[tingkatDari(itemAktif.skorPrioritas)]
                      }
                      empatKolom
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-12">
                    <button
                      type="button"
                      disabled={!itemAktif.fotoSebelumUrl}
                      onClick={() => setFotoTerbuka(0)}
                      aria-label="Perbesar foto laporan"
                      className={cn(
                        "group relative aspect-[4/3] w-full overflow-hidden rounded-card border border-border bg-subtle md:col-span-5",
                        itemAktif.fotoSebelumUrl
                          ? "cursor-zoom-in"
                          : "cursor-default",
                      )}
                    >
                      <span className="block h-full w-full transition-transform duration-500 ease-[var(--ease-out)] group-hover:scale-[1.04] group-disabled:scale-100">
                        <FotoLaporanLaporanku
                          src={itemAktif.fotoSebelumUrl}
                          kategori={itemAktif.kategori}
                        />
                      </span>
                      {itemAktif.fotoSebelumUrl && (
                        <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex translate-y-1 items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11.5px] font-medium text-white opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                          <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                          Perbesar
                        </span>
                      )}
                    </button>

                    <div className="md:col-span-7">
                      <RingkasanIdentifikasiAduan
                        item={itemAktif}
                        memuatDetail={memuatDetailId === itemAktif.id}
                        labelPrioritas={
                          LABEL_PRIORITAS[tingkatDari(itemAktif.skorPrioritas)]
                        }
                      />
                    </div>
                  </div>
                )}

                <LihatFoto
                  foto={daftarFotoLightbox}
                  indeks={fotoTerbuka}
                  onTutup={tutupFoto}
                  onPindah={setFotoTerbuka}
                />

                {/* Penilaian hasil perbaikan */}
                {itemAktif.aduanId &&
                  (itemAktif.status === "selesai" ||
                    itemAktif.status === "selesai_terverifikasi") && (
                    <section className="border-t border-border pt-5">
                      <PanelPenilaianPerbaikan
                        key={itemAktif.aduanId}
                        aduanId={itemAktif.aduanId}
                        onTerkirim={() => router.refresh()}
                      />
                    </section>
                  )}

                {/* Timeline Aduan */}
                <section className="space-y-3.5 border-t border-border pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[16px] font-semibold text-fg">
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
                </section>

                {/* Laporan Terkait & Pendukung (model kartu "laporan yang sama") */}
                {(itemAktif.jumlahPelapor > 1 ||
                  itemAktif.pendukungList.length > 1) && (
                  <section className="space-y-3 border-t border-border pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[16px] font-semibold text-fg tabular-nums">
                        Laporan Terkait &amp; Pendukung ({itemAktif.jumlahPelapor}{" "}
                        pelapor)
                      </h3>
                      <span className="text-xs font-medium text-fg-muted-strong">
                        {itemAktif.peran === "utama"
                          ? "Laporan Induk"
                          : "Laporan Pendukung"}
                      </span>
                    </div>

                    {itemAktif.pendukungList.length > 0 ? (
                      <div className="space-y-2.5">
                        {itemAktif.pendukungList.map((p, i) => (
                          <motion.button
                            key={p.kode}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4, delay: 0.12 + i * 0.06, ease: EASE_KELUAR }}
                            type="button"
                            onClick={() => setPendukungTerbuka(p)}
                            className="group flex w-full cursor-pointer items-center gap-3.5 rounded-card border border-border bg-page/60 p-3 text-left transition-colors hover:border-brand hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                          >
                            <div className="h-16 w-[88px] shrink-0 overflow-hidden rounded-control border border-border bg-subtle">
                              {p.fotoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={p.fotoUrl}
                                  alt={`Foto ${p.label}`}
                                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-fg-muted">
                                  <Camera className="h-5 w-5" aria-hidden="true" />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <span className="truncate text-[13.5px] font-bold text-fg group-hover:text-brand">
                                    {p.label}
                                  </span>
                                  {p.milikSaya && (
                                    <span className="shrink-0 text-[11px] font-semibold text-brand">
                                      (Laporan Anda)
                                    </span>
                                  )}
                                </div>
                                <span className="shrink-0 text-[11.5px] text-fg-muted tabular-nums">
                                  {p.waktu}
                                </span>
                              </div>

                              {p.deskripsi && (
                                <p className="line-clamp-2 text-xs leading-relaxed text-fg-muted-strong">
                                  {p.deskripsi}
                                </p>
                              )}

                              <p className="truncate text-[11px] text-fg-muted tabular-nums">
                                {p.kode}
                                {p.alamat ? ` · ${p.alamat}` : ""}
                              </p>
                            </div>

                            <ChevronRight
                              className="h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand"
                              aria-hidden="true"
                            />
                          </motion.button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[13px] leading-relaxed text-fg-muted-strong">
                        Aduan ini didukung oleh {itemAktif.jumlahPelapor} warga
                        dengan lokasi dan jenis kerusakan yang sama. Jumlah
                        pelapor turut meningkatkan prioritas penanganan.
                      </p>
                    )}
                  </section>
                )}
              </motion.article>
              </AnimatePresence>
            </div>
          )}
        </Muncul>
      )}
      {/* Modal Pratinjau Detail Laporan Terkait / Pendukung */}
      <ResponsiveDialog
        terbuka={pendukungTerbuka !== null}
        onTutup={() => setPendukungTerbuka(null)}
        judul={
          pendukungTerbuka
            ? pendukungTerbuka.milikSaya
              ? `${pendukungTerbuka.label} (Laporan Anda)`
              : pendukungTerbuka.label
            : ""
        }
        deskripsi={
          pendukungTerbuka
            ? `${pendukungTerbuka.kode} · ${pendukungTerbuka.waktu}`
            : undefined
        }
        ukuran="md"
      >
        {pendukungTerbuka && (
          <div className="space-y-4">
            {pendukungTerbuka.fotoUrl ? (
              <button
                type="button"
                onClick={() => {
                  const url = pendukungTerbuka.fotoUrl!;
                  setPendukungTerbuka(null);
                  bukaFotoUrl(url);
                }}
                aria-label={`Perbesar foto ${pendukungTerbuka.label}`}
                className="group block aspect-[16/10] w-full cursor-zoom-in overflow-hidden rounded-card border border-border bg-subtle"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pendukungTerbuka.fotoUrl}
                  alt={`Foto ${pendukungTerbuka.label}`}
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                />
              </button>
            ) : (
              <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 rounded-card border border-dashed border-border bg-page text-fg-muted">
                <Camera className="h-7 w-7" aria-hidden="true" />
                <span className="text-xs">Foto tidak tersedia</span>
              </div>
            )}
            {pendukungTerbuka.fotoAsalKode && pendukungTerbuka.fotoUrl && (
              <p className="-mt-2 text-xs text-fg-muted">
                Laporan ulang tanpa foto baru · foto dari aduan asal {pendukungTerbuka.fotoAsalKode}
              </p>
            )}

            <div className="space-y-1.5">
              <div className="text-[11.5px] font-semibold uppercase tracking-wider text-fg-muted">
                Keterangan Pelapor
              </div>
              {pendukungTerbuka.deskripsi ? (
                <p className="text-sm leading-relaxed text-fg">
                  {pendukungTerbuka.deskripsi}
                </p>
              ) : (
                <p className="text-sm italic text-fg-muted">
                  Tidak ada keterangan tambahan.
                </p>
              )}
            </div>

            <dl className="grid grid-cols-1 gap-x-5 gap-y-2.5 rounded-card bg-page px-4 py-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-[11.5px] text-fg-muted">Kode Laporan</dt>
                <dd className="mt-0.5 font-semibold text-fg tabular-nums">
                  {pendukungTerbuka.kode}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-fg-muted">Peran</dt>
                <dd className="mt-0.5 font-semibold text-fg">
                  {pendukungTerbuka.tag}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-fg-muted">Waktu Masuk</dt>
                <dd className="mt-0.5 font-medium text-fg tabular-nums">
                  {pendukungTerbuka.waktu}
                </dd>
              </div>
              {pendukungTerbuka.alamat && (
                <div>
                  <dt className="text-[11.5px] text-fg-muted">Alamat</dt>
                  <dd className="mt-0.5 font-medium text-fg">
                    {pendukungTerbuka.alamat}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        )}
      </ResponsiveDialog>
    </div>
    </div>
  );
}
