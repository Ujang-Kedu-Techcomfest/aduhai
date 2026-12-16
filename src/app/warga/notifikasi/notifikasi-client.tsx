"use client";

import * as React from "react";
import { PitaKepala } from "@/components/publik/header-halaman";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  Bell,
  Camera,
  ClipboardList,
} from "lucide-react";
import { EmptyState, useToast } from "@/components/ui";
import { IKON_STATUS } from "@/components/ui/ikon-status";
import { cn } from "@/lib/cn";
import { useNotifikasiRealtime } from "@/lib/notifikasi-realtime";
import type { NotifWargaItem } from "@/server/dal/notifikasi-warga";
import {
  formatRelatifWarga,
  kelompokWaktuWarga,
} from "@/components/warga/notifikasi-helper";
import { tandaiSemuaDibacaWargaAksi } from "./actions";

type KelompokFilter = "verifikasi" | "penanganan" | "lain";
type FilterNotifikasi = "semua" | KelompokFilter;
type NadaIkon = "menunggu" | "hijau" | "dikerjakan" | "info" | "merah" | "abu";

const NADA_KELAS: Record<NadaIkon, string> = {
  menunggu: "bg-status-menunggu-bg text-status-menunggu-fg",
  hijau: "bg-status-sukses-bg text-status-sukses-fg",
  dikerjakan: "bg-status-dikerjakan-bg text-status-dikerjakan-fg",
  info: "bg-status-info-bg text-status-info-fg",
  merah: "bg-status-bahaya-bg text-status-bahaya-fg",
  abu: "bg-subtle text-fg-muted-strong",
};

function kelompokDariJenis(jenis: string): KelompokFilter {
  if (
    jenis === "aduan_selesai" ||
    jenis === "selesai_terverifikasi" ||
    jenis === "masa_penilaian"
  ) {
    return "verifikasi";
  }
  if (jenis === "aduan_dikerjakan" || jenis === "laporan_diteruskan") {
    return "penanganan";
  }
  return "lain";
}

function visualDariJenis(jenis: string): {
  ikon: React.ElementType;
  nada: NadaIkon;
} {
  switch (jenis) {
    case "laporan_diterima":
    case "masa_penilaian":
      return { ikon: IKON_STATUS.menunggu_verifikasi, nada: "menunggu" };
    case "aduan_selesai":
    case "akun_dipulihkan":
      return { ikon: IKON_STATUS.selesai, nada: "hijau" };
    case "selesai_terverifikasi":
      return { ikon: IKON_STATUS.selesai_terverifikasi, nada: "hijau" };
    case "aduan_dikerjakan":
      return { ikon: IKON_STATUS.dikerjakan, nada: "dikerjakan" };
    case "laporan_diteruskan":
    case "laporan_digabung":
      return { ikon: IKON_STATUS.didisposisikan, nada: "info" };
    case "laporan_ditolak":
    case "akun_ditangguhkan":
      return { ikon: IKON_STATUS.ditolak, nada: "merah" };
    default:
      return { ikon: Bell, nada: "abu" };
  }
}

export function NotifikasiWargaClient({
  userId,
  daftarAwal,
  kodePerluDinilai = [],
  kodeSudahDinilai = [],
  sekarang,
}: {
  userId: string;
  daftarAwal: NotifWargaItem[];
  kodePerluDinilai?: string[];
  kodeSudahDinilai?: string[];
  sekarang: number;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [filter, setFilter] = React.useState<FilterNotifikasi>("semua");

  // Preferensi saluran notifikasi warga (selaras dengan ringkasan admin & docs/arsitektur.md)
  const [prefSaluran, setPrefSaluran] = React.useState({
    whatsapp: true,
    email: true,
  });

  const setPerluDinilai = React.useMemo(
    () => new Set(kodePerluDinilai.map((k) => k.toUpperCase())),
    [kodePerluDinilai],
  );
  const setSudahDinilai = React.useMemo(
    () => new Set(kodeSudahDinilai.map((k) => k.toUpperCase())),
    [kodeSudahDinilai],
  );

  // Sinkronisasi realtime notifikasi baru/perubahan saat halaman sedang dibuka
  useNotifikasiRealtime({
    userId,
    onBaru: () => router.refresh(),
    onBerubah: () => router.refresh(),
  });

  // Segarkan otomatis setiap kembali ke halaman ini dari Activity cache Next.js (mis. setelah menilai di Laporanku)
  const perluRefreshRef = React.useRef(false);
  React.useEffect(() => {
    if (perluRefreshRef.current) {
      perluRefreshRef.current = false;
      router.refresh();
    }
    return () => {
      perluRefreshRef.current = true;
    };
  }, [router]);

  // Tandai seluruh notifikasi belum dibaca secara otomatis ketika halaman dibuka
  const idBelumDibaca = React.useMemo(
    () =>
      daftarAwal
        .filter((i) => !i.dibaca)
        .map((i) => i.id)
        .sort()
        .join(","),
    [daftarAwal],
  );
  const terakhirDitandaiRef = React.useRef("");
  React.useEffect(() => {
    if (!idBelumDibaca || terakhirDitandaiRef.current === idBelumDibaca) return;
    terakhirDitandaiRef.current = idBelumDibaca;
    tandaiSemuaDibacaWargaAksi()
      .then(() => {
        router.refresh();
      })
      .catch(() => {
        if (terakhirDitandaiRef.current === idBelumDibaca) {
          terakhirDitandaiRef.current = "";
        }
      });
  }, [idBelumDibaca, router]);

  const cocokFilter = (item: NotifWargaItem, f: FilterNotifikasi) => {
    if (f === "semua") return true;
    return kelompokDariJenis(item.jenis) === f;
  };

  const hitung = (f: FilterNotifikasi) =>
    daftarAwal.filter((i) => cocokFilter(i, f)).length;
  const tampil = daftarAwal.filter((i) => cocokFilter(i, filter));

  const grup = (["Hari ini", "Kemarin", "Sebelumnya"] as const)
    .map((g) => ({
      g,
      isi: tampil.filter((i) => kelompokWaktuWarga(i.waktu, sekarang) === g),
    }))
    .filter((x) => x.isi.length > 0);

  const jumlahPerluVerifikasi = kodePerluDinilai.length;
  const jumlahPenanganan = daftarAwal.filter(
    (i) => kelompokDariJenis(i.jenis) === "penanganan",
  ).length;

  const FILTER: { v: FilterNotifikasi; label: string }[] = [
    { v: "semua", label: "Semua" },
    { v: "verifikasi", label: "Verifikasi" },
    { v: "penanganan", label: "Penanganan OPD" },
    { v: "lain", label: "Status lain" },
  ];

  function handleToggleSaluran(kunci: "whatsapp" | "email", label: string) {
    const next = !prefSaluran[kunci];
    setPrefSaluran((prev) => ({ ...prev, [kunci]: next }));
    tampilkanToast({
      jenis: "sukses",
      pesan: `${label} ${next ? "diaktifkan" : "dinonaktifkan"}.`,
    });
  }

  return (
    <div className="text-fg">
      {/* Header Halaman Notifikasi dalam Card */}
      <PitaKepala>
        <div className="max-w-2xl space-y-2">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">Kotak masuk</p>
          <h1 className="text-balance text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px]">
            Notifikasi
          </h1>
          <p className="text-[15px] leading-relaxed sm:text-[16px] text-white/75">
            Pembaruan status laporan, disposisi ke dinas, dan pengingat
            verifikasi perbaikan Anda.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            href="/warga/laporanku"
            className="inline-flex h-10 items-center gap-2 rounded-control bg-oranye px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgb(234_88_12/0.7)] transition-colors hover:bg-oranye-strong"
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            <span>Laporanku</span>
          </Link>
        </div>
      </PitaKepala>
      <div className="wadah space-y-6 py-7 sm:py-9">

      {/* Filter Pill Bar (seragam dengan Notifikasi Admin) */}
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Filter notifikasi warga"
      >
        {FILTER.map((f) => {
          const n = hitung(f.v);
          const aktif = filter === f.v;
          return (
            <button
              key={f.v}
              type="button"
              aria-pressed={aktif}
              onClick={() => setFilter(f.v)}
              className={cn(
                "relative h-9 cursor-pointer rounded-full border px-4 text-[13px] font-medium transition-colors duration-[var(--duration-cepat)] active:scale-[0.97]",
                aktif
                  ? "border-brand text-white"
                  : "border-border bg-card text-fg hover:bg-subtle",
              )}
            >
              {aktif && (
                <motion.span
                  layoutId="pil-notifikasi-warga"
                  className="absolute inset-0 rounded-full bg-brand"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  aria-hidden="true"
                />
              )}
              <span className="relative">
                {f.label}
                {f.v !== "semua" && n > 0 ? ` (${n})` : ""}
              </span>
            </button>
          );
        })}
      </div>

      {/* Konten Utama 2 Kolom (selaras dengan NotifikasiAdmin) */}
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        {/* Daftar Notifikasi */}
        <section
          aria-label="Daftar notifikasi warga"
          className="overflow-hidden rounded-large border border-border bg-card shadow-card"
        >
          {grup.length === 0 ? (
            <div className="p-6 sm:p-10">
              <EmptyState
                ikon={<Bell className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
                judul="Tidak ada notifikasi"
                deskripsi={
                  filter === "semua"
                    ? "Semua beres. Pembaruan status laporan dan permintaan verifikasi perbaikan akan muncul di sini."
                    : "Tidak ada notifikasi pada kategori filter ini."
                }
              />
            </div>
          ) : (
            grup.map(({ g, isi }) => (
              <div key={g}>
                <h2 className="border-b border-border px-5 pb-2.5 pt-4 text-[11.5px] font-semibold uppercase tracking-wide text-fg-muted">
                  {g}
                </h2>
                <ul className="divide-y divide-border">
                  {isi.map((item, idx) => {
                    const visual = visualDariJenis(item.jenis);
                    const Ikon = visual.ikon;
                    const kode = item.kodeAduan?.toUpperCase() ?? null;
                    const adalahNotifNilai =
                      item.jenis === "aduan_selesai" ||
                      item.jenis === "masa_penilaian";
                    const masihPerluNilai =
                      adalahNotifNilai &&
                      Boolean(kode && setPerluDinilai.has(kode));
                    const sudahDitanggapi =
                      adalahNotifNilai &&
                      !masihPerluNilai &&
                      Boolean(kode && setSudahDinilai.has(kode));
                    const isiTampil = sudahDitanggapi
                      ? "Perbaikan pada aduan ini sudah Anda nilai."
                      : item.isi;

                    return (
                      <li
                        key={item.id}
                        className="flex gap-3 px-5 py-4 transition-colors hover:bg-subtle/40"
                        style={{
                          animationDelay: `${Math.min(idx, 10) * 25}ms`,
                        }}
                      >
                        <span
                          className={cn(
                            "grid h-9 w-9 shrink-0 place-items-center rounded-control",
                            NADA_KELAS[visual.nada],
                          )}
                        >
                          <Ikon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-[14px] font-medium leading-snug text-fg">
                              {item.judul}
                            </p>
                            <span className="shrink-0 text-[12px] tabular-nums text-fg-muted">
                              {formatRelatifWarga(item.waktu, sekarang)}
                            </span>
                          </div>

                          {isiTampil && (
                            <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">
                              {isiTampil}
                            </p>
                          )}

                          {(masihPerluNilai || kode || item.tautan) && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              {masihPerluNilai ? (
                                <Link
                                  href={
                                    kode
                                      ? `/warga/laporanku?tab=nilai&kode=${encodeURIComponent(kode)}`
                                      : (item.tautan ?? "/warga/laporanku?tab=nilai")
                                  }
                                  className="inline-flex h-8 items-center rounded-control bg-brand px-3 text-xs font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
                                >
                                  Nilai Perbaikan
                                </Link>
                              ) : (
                                (kode || item.tautan) && (
                                  <Link
                                    href={
                                      kode && adalahNotifNilai
                                        ? `/warga/aduan/${encodeURIComponent(kode)}`
                                        : (item.tautan ??
                                          `/warga/aduan/${encodeURIComponent(kode!)}`)
                                    }
                                    className="inline-flex h-8 items-center rounded-control border border-border bg-card px-3 text-xs font-semibold text-fg transition-colors hover:bg-subtle"
                                  >
                                    Buka Detail
                                  </Link>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </section>

        {/* Sidebar Kanan: Ringkasan & Preferensi Saluran */}
        <aside className="space-y-4">
          <div className="overflow-hidden rounded-large border border-border bg-card shadow-card">
            <header className="border-b border-border px-5 py-3.5">
              <h2 className="text-[15px] font-bold text-fg">
                Ringkasan Tindak Lanjut
              </h2>
            </header>
            <div className="space-y-2.5 p-5 text-sm">
              <Link
                href="/warga/laporanku?tab=nilai"
                className="flex items-center justify-between rounded-control border border-border bg-page px-3.5 py-2.5 transition-colors hover:border-brand/40"
              >
                <span className="text-xs font-medium text-fg-muted-strong">
                  Menunggu Verifikasi Anda
                </span>
                <span className="text-sm font-bold text-fg tabular-nums">
                  {jumlahPerluVerifikasi}
                </span>
              </Link>
              <Link
                href="/warga/laporanku"
                className="flex items-center justify-between rounded-control border border-border bg-page px-3.5 py-2.5 transition-colors hover:border-brand/40"
              >
                <span className="text-xs font-medium text-fg-muted-strong">
                  Sedang Ditangani OPD
                </span>
                <span className="text-sm font-bold text-fg tabular-nums">
                  {jumlahPenanganan}
                </span>
              </Link>
              <Link
                href="/warga/lapor"
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-control bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-hover"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Buat Laporan Baru</span>
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-large border border-border bg-card shadow-card">
            <header className="border-b border-border px-5 py-3.5">
              <h2 className="text-[15px] font-bold text-fg">Kirim juga ke</h2>
            </header>
            <div className="space-y-3.5 p-5">
              <ul className="space-y-3">
                <li className="flex items-center justify-between gap-3 text-[13.5px] text-fg">
                  <span>Notifikasi dalam aplikasi</span>
                  <span className="text-xs font-medium text-fg-muted">
                    Selalu aktif
                  </span>
                </li>
                {(
                  [
                    ["whatsapp", "WhatsApp"],
                    ["email", "Email terdaftar"],
                  ] as const
                ).map(([kunci, label]) => (
                  <li
                    key={kunci}
                    className="flex items-center justify-between gap-3 text-[13.5px] text-fg"
                  >
                    <span>{label}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={prefSaluran[kunci]}
                      aria-label={label}
                      onClick={() => handleToggleSaluran(kunci, label)}
                      className={cn(
                        "relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-[var(--duration-cepat)]",
                        prefSaluran[kunci] ? "bg-brand" : "bg-border-control",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] duration-200",
                          prefSaluran[kunci] ? "left-[22px]" : "left-0.5",
                        )}
                      />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="border-t border-border pt-3 text-xs leading-relaxed text-fg-muted">
                Notifikasi otomatis dikirim saat laporan diteruskan ke OPD,
                mulai dikerjakan petugas, ditolak, atau selesai diperbaiki
                (batas penilaian 14 hari).
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
    </div>
  );
}
