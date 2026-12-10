"use client";

import * as React from "react";
import { PitaKepala } from "@/components/publik/header-halaman";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
} from "lucide-react";
import {
  Button,
  EmptyState,
  PrioritasBadge,
  Select,
  StatusBadge,
  Textarea,
  useToast,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import type { ItemVerifikasiUi } from "@/components/warga/verifikasi-helper";
import { kirimTanggapanAksi, muatDetailVerifikasiAksi } from "./actions";

const OPSI_FILTER_STATUS = [
  { value: "semua", label: "Semua" },
  { value: "selesai", label: "Selesai (Perlu Dinilai)" },
  { value: "selesai_terverifikasi", label: "Selesai Terverifikasi" },
];

const LABEL_BINTANG: Record<number, string> = {
  1: "Tidak Puas",
  2: "Kurang Puas",
  3: "Cukup",
  4: "Puas",
  5: "Sangat Puas",
};

const ASPEK_BAGUS = [
  "Cepat ditangani",
  "Hasil rapi & kuat",
  "Lokasi bersih",
  "Info status jelas",
];

const ASPEK_KURANG = [
  "Terlalu lama",
  "Hasil kurang rapi",
  "Sisa material berserakan",
  "Tidak ada kabar",
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function VerifikasiClient({
  daftarAwal,
  kodeAwal = "",
}: {
  daftarAwal: ItemVerifikasiUi[];
  kodeAwal?: string;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [daftarItem, setDaftarItem] =
    React.useState<ItemVerifikasiUi[]>(daftarAwal);
  const [inputCari, setInputCari] = React.useState("");
  const [kataKunci, setKataKunci] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [terpilihId, setTerpilihId] = React.useState<string>(() => {
    const q = kodeAwal.trim().toLowerCase();
    if (q) {
      const cocok = daftarAwal.find((d) => d.kode.toLowerCase() === q);
      if (cocok) return cocok.aduanId;
    }
    return daftarAwal[0]?.aduanId ?? "";
  });

  // State formulir penilaian perbaikan ("Sudah beres")
  const [bintang, setBintang] = React.useState<number>(4);
  const [hoverBintang, setHoverBintang] = React.useState<number>(0);
  const [aspekTerpilih, setAspekTerpilih] = React.useState<string[]>([
    "Cepat ditangani",
    "Hasil rapi & kuat",
  ]);
  const [komentar, setKomentar] = React.useState("");
  const [sedangKirim, setSedangKirim] = React.useState(false);
  const [memuatDetailId, setMemuatDetailId] = React.useState<string | null>(null);

  const ringkasanVerifikasi = React.useMemo(() => {
    let menunggu = 0;
    let tuntas = 0;
    let ulang = 0;
    let totalSkorAi = 0;
    for (const it of daftarItem) {
      const sudahSelesai =
        !it.bolehMenilai ||
        it.status === "selesai_terverifikasi" ||
        it.tanggapanSaya !== null;
      if (!sudahSelesai) menunggu += 1;
      if (
        it.status === "selesai_terverifikasi" ||
        it.tanggapanSaya?.nilai === "beres"
      ) {
        tuntas += 1;
      }
      if (it.tanggapanSaya?.nilai === "belum_beres" || it.laporanUlang) {
        ulang += 1;
      }
      totalSkorAi += it.skorAi;
    }
    const rataSkorAi =
      daftarItem.length > 0 ? Math.round(totalSkorAi / daftarItem.length) : 0;
    return {
      total: daftarItem.length,
      menunggu,
      tuntas,
      ulang,
      rataSkorAi,
    };
  }, [daftarItem]);

  const itemTersaring = React.useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    return daftarItem.filter((item) => {
      const cocokQ =
        !q ||
        item.kode.toLowerCase().includes(q) ||
        item.jenisKerusakan.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q) ||
        item.alamat.toLowerCase().includes(q);
      const cocokStatus =
        statusFilter === "semua" || item.status === statusFilter;
      return cocokQ && cocokStatus;
    });
  }, [daftarItem, kataKunci, statusFilter]);

  const itemAktif =
    itemTersaring.find((i) => i.aduanId === terpilihId) ??
    itemTersaring[0] ??
    null;

  async function pilihItem(id: string) {
    setTerpilihId(id);
    setBintang(4);
    setHoverBintang(0);
    setAspekTerpilih(["Cepat ditangani", "Hasil rapi & kuat"]);
    setKomentar("");

    const target = daftarItem.find((it) => it.aduanId === id);
    if (target && !target.detailDimuat && UUID_REGEX.test(id)) {
      setMemuatDetailId(id);
      try {
        const detail = await muatDetailVerifikasiAksi(id);
        if (detail) {
          setDaftarItem((prev) =>
            prev.map((it) => (it.aduanId === id ? detail : it)),
          );
        }
      } catch {
        // Biarkan data ringkas tetap tampil bila detail foto gagal dimuat.
      } finally {
        setMemuatDetailId((cur) => (cur === id ? null : cur));
      }
    }
  }

  function handleCariSubmit(e: React.FormEvent) {
    e.preventDefault();
    setKataKunci(inputCari);
  }

  function handleUbahBintang(nilaiBaru: number) {
    const sebelumnyaPositif = bintang >= 4;
    const sekarangPositif = nilaiBaru >= 4;
    setBintang(nilaiBaru);
    if (sebelumnyaPositif !== sekarangPositif) {
      setAspekTerpilih([]);
    }
  }

  function toggleAspek(label: string) {
    setAspekTerpilih((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label],
    );
  }

  function handlePilihBelumBeres() {
    if (!itemAktif) return;
    router.push(`/warga/lapor?step=3&ulang=${encodeURIComponent(itemAktif.aduanId)}`);
  }

  async function handleKirimPenilaian() {
    if (!itemAktif) return;

    const catatanGabungan = [
      aspekTerpilih.length > 0 ? aspekTerpilih.join(", ") : "",
      komentar.trim(),
    ]
      .filter(Boolean)
      .join(" — ")
      .slice(0, 200);

    setSedangKirim(true);

    // Jika item berasal dari DB (UUID asli), kirim via server action
    if (!itemAktif.isContoh && UUID_REGEX.test(itemAktif.aduanId)) {
      try {
        const fd = new FormData();
        fd.set("aduanId", itemAktif.aduanId);
        fd.set("nilai", "beres");
        fd.set("bintang", String(bintang));
        if (catatanGabungan) fd.set("komentar", catatanGabungan);

        const res = await kirimTanggapanAksi(fd);
        if (!res.ok) {
          tampilkanToast({ jenis: "gagal", pesan: res.pesan });
          setSedangKirim(false);
          return;
        }

        setDaftarItem((prev) =>
          prev.map((it) =>
            it.aduanId === itemAktif.aduanId
              ? {
                  ...it,
                  status:
                    res.status === "selesai_terverifikasi"
                      ? "selesai_terverifikasi"
                      : it.status,
                  bolehMenilai: false,
                  tanggapanSaya: {
                    nilai: "beres",
                    bintang,
                    komentar: catatanGabungan || null,
                    dibuatPada: new Date(),
                  },
                }
              : it,
          ),
        );
        tampilkanToast({
          jenis: "sukses",
          pesan: "Penilaian perbaikan berhasil dikirim. Terima kasih!",
        });
      } catch {
        tampilkanToast({
          jenis: "gagal",
          pesan: "Terjadi gangguan jaringan saat mengirim penilaian.",
        });
      } finally {
        setSedangKirim(false);
      }
      return;
    }

    // Mode pratinjau UI/UX (data contoh)
    setDaftarItem((prev) =>
      prev.map((it) =>
        it.aduanId === itemAktif.aduanId
          ? {
              ...it,
              status: "selesai_terverifikasi",
              bolehMenilai: false,
              tanggapanSaya: {
                nilai: "beres",
                bintang,
                komentar: catatanGabungan || null,
                dibuatPada: new Date(),
              },
            }
          : it,
      ),
    );
    setSedangKirim(false);
    tampilkanToast({
      jenis: "sukses",
      pesan: "Penilaian kepuasan Anda berhasil dikirim!",
    });
  }

  const bintangTampil = hoverBintang > 0 ? hoverBintang : bintang;
  const opsiAspekAktif = bintang >= 4 ? ASPEK_BAGUS : ASPEK_KURANG;
  const hanyaBaca =
    itemAktif !== null &&
    (!itemAktif.bolehMenilai ||
      itemAktif.status === "selesai_terverifikasi" ||
      itemAktif.tanggapanSaya !== null);

  return (
    <div className="text-fg">
      {/* Header Halaman Verifikasi */}
      <PitaKepala>
        <div className="max-w-2xl space-y-2">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">Penilaian warga</p>
          <h1 className="text-balance text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px]">
            Verifikasi Perbaikan
          </h1>
          <p className="text-[15px] leading-relaxed sm:text-[16px] text-white/75">
            Bandingkan foto sebelum dan sesudah pengerjaan dinas, lalu konfirmasi
            apakah perbaikan di lapangan benar-benar sudah beres.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            href="/warga/laporanku"
            className="inline-flex h-10 items-center gap-1.5 rounded-control border border-white/35 bg-white/[0.06] px-4 text-sm font-semibold text-white transition-colors hover:border-white/60 hover:bg-white/15"
          >
            <span>Laporanku</span>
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

      {/* 4 Kartu Ringkasan KPI Biru Navy (tanpa titik di pojok kanan atas) */}
      <section
        aria-label="Ringkasan verifikasi perbaikan"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Menunggu Penilaian Anda
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanVerifikasi.menunggu}
          </p>
          <p className="truncate text-xs text-white/75">
            Batas tanggapan 14 hari sejak selesai
          </p>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Sudah Diverifikasi Tuntas
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanVerifikasi.tuntas}
          </p>
          <p className="truncate text-xs text-white/75">
            Dikonfirmasi beres atau melewati 14 hari
          </p>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Tiket Laporan Ulang
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanVerifikasi.ulang}
          </p>
          <p className="truncate text-xs text-white/75">
            Aduan yang dibuka ulang karena belum beres
          </p>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Rata-rata Kecocokan AI
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanVerifikasi.rataSkorAi}%
          </p>
          <p className="truncate text-xs text-white/75">
            Skor kesesuaian bukti Before–After
          </p>
        </article>
      </section>

      {/* Panel Pencarian & Filter Terpadu */}
      <form
        onSubmit={handleCariSubmit}
        className="rounded-large border border-border bg-card p-4 sm:p-5 shadow-card"
      >
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <label htmlFor="verifikasi-cari" className="sr-only">
              Cari aduan selesai untuk diverifikasi
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                aria-hidden="true"
              />
              <input
                id="verifikasi-cari"
                type="search"
                value={inputCari}
                onChange={(e) => {
                  setInputCari(e.target.value);
                  setKataKunci(e.target.value);
                }}
                placeholder="Cari kode aduan (contoh: ADH-000018), kategori, atau alamat..."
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
              Cari
            </button>
          </div>
        </div>
      </form>

      {/* Panel Master-Detail */}
      {itemTersaring.length === 0 ? (
        <div className="rounded-large border border-border bg-card p-6 sm:p-10 shadow-card">
          <EmptyState
            ikon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
            judul={
              daftarItem.length === 0
                ? "Belum Ada Perbaikan untuk Diverifikasi"
                : "Tidak Ada Aduan yang Cocok"
            }
            deskripsi={
              daftarItem.length === 0
                ? "Laporan Anda yang sudah selesai dikerjakan dinas akan muncul di sini agar Anda dapat memverifikasi bukti perbaikannya."
                : "Tidak ditemukan aduan dengan kode atau filter status tersebut."
            }
            aksi={
              daftarItem.length === 0 ? (
                <Link
                  href="/warga/laporanku"
                  className="inline-flex h-10 items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover"
                >
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Pantau di Laporanku</span>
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
            {/* Kolom Kiri: Daftar Aduan Selesai + Ringkasan Panduan */}
            <div className="space-y-4 lg:col-span-5">
              <div className="flex items-center justify-between px-1 text-xs font-medium text-fg-muted-strong">
                <span className="tabular-nums">
                  {itemTersaring.length} dari {daftarItem.length} aduan selesai
                </span>
                <span>Klik untuk bandingkan foto</span>
              </div>

              <div className="space-y-3 lg:max-h-[820px] lg:overflow-y-auto lg:pr-1">
                {itemTersaring.map((item) => {
                  const terpilih = itemAktif?.aduanId === item.aduanId;
                  return (
                    <button
                      key={item.aduanId}
                      type="button"
                      onClick={() => pilihItem(item.aduanId)}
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
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.fotoSesudahUrl || item.fotoSebelumUrl}
                            alt={`Pratinjau ${item.kode}`}
                            className="h-full w-full object-cover"
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-fg-muted-strong tabular-nums">
                              #{item.kode}
                            </span>
                            <StatusBadge status={item.status} />
                          </div>

                          <div>
                            <h2 className="text-[15.5px] font-bold text-fg line-clamp-1">
                              {item.kategori}
                            </h2>
                            <p className="text-xs font-medium text-brand/90 line-clamp-1">
                              {item.jenisKerusakan}
                            </p>
                          </div>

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
                        <span className="font-semibold text-brand tabular-nums">
                          AI {item.skorAi}% · {item.jumlahPelapor} Pelapor
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Panduan Ringkas di Kolom Kiri agar area bawah tetap informatif */}
              <div className="rounded-card border border-border bg-page/65 p-4 space-y-2.5 text-xs">
                <h3 className="font-bold text-fg">
                  Ketentuan Verifikasi Perbaikan (14 Hari)
                </h3>
                <ul className="space-y-1.5 leading-relaxed text-fg-muted-strong">
                  <li>
                    • Bandingkan foto kondisi awal (<strong>Before</strong>) dan
                    bukti perbaikan petugas (<strong>After</strong>).
                  </li>
                  <li>
                    • Pilih <strong>Sudah beres</strong> untuk memberi bintang
                    kepuasan, atau <strong>Belum beres</strong> agar tiket
                    laporan ulang otomatis terbuka ke dinas.
                  </li>
                </ul>
              </div>
            </div>

            {/* Kolom Kanan: Detail Before-After & Penilaian Warga */}
            {itemAktif && (
              <div className="rounded-large border border-border bg-page/75 p-4 sm:p-5 space-y-5 lg:col-span-7">
                {/* Header Aduan dalam Card Putih Terisi Penuh */}
                <div className="rounded-card border border-border bg-card p-5 space-y-3.5 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-subtle px-2.5 py-0.5 text-xs font-semibold text-brand tabular-nums">
                      #{itemAktif.kode} · {itemAktif.jenisKerusakan}
                    </span>
                    <StatusBadge status={itemAktif.status} />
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
                      <dt className="text-fg-muted">OPD Pelaksana</dt>
                      <dd className="mt-1 font-semibold text-fg">
                        {itemAktif.opdNama}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-muted">Prioritas</dt>
                      <dd className="mt-1">
                        <PrioritasBadge skor={itemAktif.skorPrioritas} awalan />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-muted">Keparahan &amp; Pelapor</dt>
                      <dd className="mt-1 font-semibold text-fg tabular-nums">
                        Skala {itemAktif.keparahan}/5 · {itemAktif.jumlahPelapor}{" "}
                        warga
                      </dd>
                    </div>
                    <div>
                      <dt className="text-fg-muted">Kecocokan AI Before–After</dt>
                      <dd className="mt-1 flex items-center gap-2.5">
                        <span className="font-bold text-brand tabular-nums">
                          {itemAktif.skorAi}%
                        </span>
                        <div
                          className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{
                              width: `${Math.min(100, Math.max(8, itemAktif.skorAi))}%`,
                            }}
                          />
                        </div>
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Perbandingan Foto Before vs After */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col justify-between gap-2.5 rounded-card border border-border bg-card p-3.5 shadow-2xs">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex rounded-full bg-status-bahaya-bg px-3 py-0.5 text-xs font-semibold text-status-bahaya-fg">
                          Before
                        </span>
                        <span className="text-[11px] font-medium text-fg-muted">
                          Laporan awal warga
                        </span>
                      </div>
                      <div className="aspect-[16/10] w-full overflow-hidden rounded-control border border-border bg-subtle">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={itemAktif.fotoSebelumUrl}
                          alt={`Foto sebelum perbaikan ${itemAktif.kode}`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <p className="text-xs sm:text-[13px] leading-relaxed text-fg">
                        {itemAktif.deskripsiSebelum}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between gap-2.5 rounded-card border border-border bg-card p-3.5 shadow-2xs">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex rounded-full bg-status-sukses-bg px-3 py-0.5 text-xs font-semibold text-status-sukses-fg">
                          After
                        </span>
                        <span className="text-[11px] font-medium text-fg-muted tabular-nums">
                          Jarak foto ≤ {itemAktif.jarakM} m
                        </span>
                      </div>
                      <div className="aspect-[16/10] w-full overflow-hidden rounded-control border border-border bg-subtle">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={itemAktif.fotoSesudahUrl}
                          alt={`Foto sesudah perbaikan ${itemAktif.kode}`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <p className="text-xs sm:text-[13px] leading-relaxed text-fg">
                        {itemAktif.deskripsiSesudah}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3 Kartu Ringkasan Verifikasi AI */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-card border border-border bg-card px-4 py-3.5 shadow-2xs">
                    <div className="text-xs font-medium text-fg-muted-strong">
                      Keaslian Foto
                    </div>
                    <div className="mt-1 text-sm font-bold text-status-sukses-fg tabular-nums">
                      {itemAktif.keaslianFoto}
                    </div>
                    <div className="mt-0.5 text-[11px] text-fg-muted">
                      Validasi GPS &amp; kamera lokasi
                    </div>
                  </div>
                  <div className="rounded-card border border-border bg-card px-4 py-3.5 shadow-2xs">
                    <div className="text-xs font-medium text-fg-muted-strong">
                      Deteksi Kondisi Akhir
                    </div>
                    <div className="mt-1 text-sm font-bold text-status-sukses-fg">
                      {itemAktif.deteksiAi}
                    </div>
                    <div className="mt-0.5 text-[11px] text-fg-muted">
                      Pemindaian visual Before–After
                    </div>
                  </div>
                  <div className="rounded-card border border-border bg-card px-4 py-3.5 shadow-2xs">
                    <div className="text-xs font-medium text-fg-muted-strong">
                      Status Verifikasi
                    </div>
                    <div className="mt-1 text-sm font-bold text-status-sukses-fg tabular-nums">
                      {itemAktif.status === "selesai_terverifikasi"
                        ? "Ditutup (Tuntas)"
                        : itemAktif.sisaHari > 0
                          ? `Sisa ${itemAktif.sisaHari} hari`
                          : "Siap diverifikasi"}
                    </div>
                    <div className="mt-0.5 text-[11px] text-fg-muted">
                      Masa tanggapan warga 14 hari
                    </div>
                  </div>
                </div>

                {/* Bagian Nilai Hasil Perbaikan (Read-only bila Selesai Terverifikasi atau sudah dinilai) */}
                <div className="rounded-card border border-border bg-card p-4 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-fg">
                          {hanyaBaca
                            ? "Status Verifikasi Perbaikan"
                            : "Nilai hasil perbaikan"}
                        </h3>
                        {itemAktif.status === "selesai_terverifikasi" ? (
                          <span className="rounded-full bg-status-sukses-bg px-3 py-1 text-xs font-semibold text-status-sukses-fg">
                            Selesai Terverifikasi
                          </span>
                        ) : itemAktif.tanggapanSaya ? (
                          <span className="rounded-full bg-status-sukses-bg px-3 py-1 text-xs font-semibold text-status-sukses-fg">
                            Sudah Dinilai
                          </span>
                        ) : itemAktif.sisaHari > 0 ? (
                          <span className="rounded-full bg-status-peringatan-bg px-3 py-1 text-xs font-semibold text-status-peringatan-fg tabular-nums">
                            Sisa {itemAktif.sisaHari} hari untuk menilai
                          </span>
                        ) : (
                          <span className="rounded-full bg-status-peringatan-bg px-3 py-1 text-xs font-semibold text-status-peringatan-fg">
                            Menunggu Verifikasi Warga
                          </span>
                        )}
                      </div>

                      {/* Tampilan Read-Only bila sudah selesai terverifikasi, sudah dinilai, atau tidak bisa menilai */}
                      {hanyaBaca ? (
                        <div className="space-y-3 rounded-control border border-border bg-page p-4">
                          {itemAktif.tanggapanSaya ? (
                            itemAktif.tanggapanSaya.nilai === "beres" ? (
                              <>
                                <div className="flex items-center gap-2 text-sm font-bold text-status-sukses-fg">
                                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                  <span>Perbaikan dinyatakan sudah beres</span>
                                </div>
                                {itemAktif.tanggapanSaya.bintang && (
                                  <div className="flex items-center gap-1.5">
                                    {[1, 2, 3, 4, 5].map((n) => (
                                      <Star
                                        key={n}
                                        className={cn(
                                          "h-4 w-4",
                                          n <=
                                            (itemAktif.tanggapanSaya?.bintang ??
                                              0)
                                            ? "fill-[#F59E0B] text-[#F59E0B]"
                                            : "text-slate-300",
                                        )}
                                        aria-hidden="true"
                                      />
                                    ))}
                                    <span className="ml-1 text-xs font-semibold text-fg-muted-strong">
                                      {itemAktif.tanggapanSaya.bintang} dari 5 ·{" "}
                                      {
                                        LABEL_BINTANG[
                                          itemAktif.tanggapanSaya.bintang
                                        ]
                                      }
                                    </span>
                                  </div>
                                )}
                                {itemAktif.tanggapanSaya.komentar && (
                                  <p className="text-xs sm:text-sm text-fg">
                                    &ldquo;{itemAktif.tanggapanSaya.komentar}&rdquo;
                                  </p>
                                )}
                                <p className="text-xs text-fg-muted-strong">
                                  Verifikasi untuk aduan ini sudah selesai dan
                                  tidak dapat diubah kembali.
                                </p>
                              </>
                            ) : (
                              <>
                                <div className="flex items-center gap-2 text-sm font-bold text-status-bahaya-fg">
                                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                                  <span>
                                    Tiket Laporan Ulang Dibuka
                                    {itemAktif.laporanUlang
                                      ? ` · #${itemAktif.laporanUlang.kode}`
                                      : ""}
                                  </span>
                                </div>
                                {itemAktif.tanggapanSaya.komentar && (
                                  <p className="text-xs sm:text-sm text-fg">
                                    Catatan: {itemAktif.tanggapanSaya.komentar}
                                  </p>
                                )}
                                <Link
                                  href="/warga/laporanku"
                                  className="inline-flex text-xs font-semibold text-brand hover:underline"
                                >
                                  Pantau tiket baru di Laporanku →
                                </Link>
                              </>
                            )
                          ) : (
                            <>
                              <div className="flex items-center gap-2 text-sm font-bold text-status-sukses-fg">
                                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>
                                  {itemAktif.status === "selesai_terverifikasi"
                                    ? "Perbaikan telah selesai terverifikasi"
                                    : "Masa verifikasi perbaikan telah berakhir"}
                                </span>
                              </div>
                              <p className="text-xs sm:text-[13px] leading-relaxed text-fg-muted-strong">
                                {itemAktif.status === "selesai_terverifikasi"
                                  ? `Aduan #${itemAktif.kode} sudah berstatus Selesai Terverifikasi oleh ${itemAktif.opdSingkatan} dan warga, sehingga halaman ini bersifat hanya-baca dan penilaian atau laporan ulang tidak lagi tersedia.`
                                  : `Batas waktu verifikasi perbaikan untuk aduan #${itemAktif.kode} telah berakhir sehingga tidak dapat lagi dinilai atau diubah.`}
                              </p>
                            </>
                          )}
                        </div>
                      ) : (
                    <>
                      {/* 1. Apakah kerusakannya sudah beres? */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-semibold text-fg">
                            1. Apakah kerusakannya sudah beres?
                          </span>
                          {memuatDetailId === itemAktif.aduanId && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-fg-muted">
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                              Memuat foto bukti...
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="flex items-center gap-3 rounded-card border-2 border-brand bg-selection-bg p-3.5 text-left">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                              <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                            </span>
                            <div>
                              <div className="text-sm font-bold text-brand">
                                Sudah beres
                              </div>
                              <div className="text-xs text-fg-muted-strong">
                                Beri nilai hasil perbaikan
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handlePilihBelumBeres}
                            className="flex cursor-pointer items-center gap-3 rounded-card border border-border bg-card p-3.5 text-left transition-all hover:border-status-bahaya-fg hover:bg-status-bahaya-bg/25"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-status-bahaya-fg text-white">
                              <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <div className="text-sm font-bold text-status-bahaya-fg">
                                Belum beres
                              </div>
                              <div className="text-xs text-fg-muted-strong">
                                Buka tiket laporan ulang (Step 3)
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>

                    <>

                      {/* 2. Seberapa puas dengan hasil perbaikannya? */}
                      <div className="space-y-2">
                        <div className="text-xs sm:text-sm font-semibold text-fg">
                          2. Seberapa puas dengan hasil perbaikannya?
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <div
                            className="flex items-center gap-1"
                            onMouseLeave={() => setHoverBintang(0)}
                          >
                            {[1, 2, 3, 4, 5].map((n) => {
                              const aktif = n <= bintangTampil;
                              return (
                                <button
                                  key={n}
                                  type="button"
                                  onMouseEnter={() => setHoverBintang(n)}
                                  onClick={() => handleUbahBintang(n)}
                                  aria-label={`Beri ${n} bintang`}
                                  className="cursor-pointer rounded p-0.5 transition-transform hover:scale-110"
                                >
                                  <Star
                                    className={cn(
                                      "h-7 w-7 transition-colors",
                                      aktif
                                        ? "fill-[#F59E0B] text-[#F59E0B]"
                                        : "text-slate-300",
                                    )}
                                    aria-hidden="true"
                                  />
                                </button>
                              );
                            })}
                          </div>
                          <span className="text-xs sm:text-sm font-semibold text-fg-muted-strong tabular-nums">
                            {bintang} dari 5 · {LABEL_BINTANG[bintang]}
                          </span>
                        </div>
                      </div>

                      {/* 3. Yang sudah bagus / perlu diperbaiki */}
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          <span className="text-xs sm:text-sm font-semibold text-fg">
                            {bintang >= 4
                              ? "3. Yang sudah bagus"
                              : "3. Yang perlu diperbaiki"}
                          </span>
                          <span className="text-xs text-fg-muted">
                            (opsional, boleh lebih dari satu)
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {opsiAspekAktif.map((label) => {
                            const dipilih = aspekTerpilih.includes(label);
                            return (
                              <button
                                key={label}
                                type="button"
                                onClick={() => toggleAspek(label)}
                                aria-pressed={dipilih}
                                className={cn(
                                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                                  dipilih
                                    ? "border-brand bg-brand text-white"
                                    : "border-border bg-card text-fg hover:bg-subtle",
                                )}
                              >
                                {dipilih && (
                                  <Check
                                    className="h-3.5 w-3.5"
                                    strokeWidth={2.5}
                                    aria-hidden="true"
                                  />
                                )}
                                <span>{label}</span>
                              </button>
                            );
                          })}
                        </div>

                        <p className="text-[11px] leading-relaxed text-fg-muted">
                          Jika memberi 1–3 bintang, pilihannya berganti: Terlalu
                          lama · Hasil kurang rapi · Sisa material berserakan ·
                          Tidak ada kabar.
                        </p>
                      </div>

                      {/* Komentar opsional */}
                      <div className="relative">
                        <Textarea
                          value={komentar}
                          maxLength={200}
                          onChange={(e) => setKomentar(e.target.value)}
                          placeholder="Tulis catatan untuk dinas (opsional)"
                          rows={3}
                          className="pb-6"
                        />
                        <span className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-fg-muted tabular-nums">
                          {komentar.length}/200
                        </span>
                      </div>

                      {/* Bar Kirim Penilaian */}
                      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-[11px] leading-relaxed text-fg-muted-strong sm:max-w-md">
                          Nilai Anda dihitung ke kinerja {itemAktif.opdNama} dan
                          petugas yang mengerjakan. Komentar hanya dilihat admin
                          dan dinas.
                        </p>
                        <button
                          type="button"
                          disabled={sedangKirim}
                          onClick={handleKirimPenilaian}
                          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-control bg-brand px-5 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover disabled:opacity-60"
                        >
                          {sedangKirim ? "Mengirim..." : "Kirim penilaian"}
                        </button>
                      </div>
                    </>
                  </>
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
