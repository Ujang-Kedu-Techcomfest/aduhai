"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ImagePlus,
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
import { siapkanFileFoto } from "@/components/warga/kompres-foto";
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

  // State formulir penilaian perbaikan ("beres" | "belum_beres")
  const [modeNilai, setModeNilai] = React.useState<"beres" | "belum_beres">("beres");
  const [bintang, setBintang] = React.useState<number>(4);
  const [hoverBintang, setHoverBintang] = React.useState<number>(0);
  const [aspekTerpilih, setAspekTerpilih] = React.useState<string[]>([
    "Cepat ditangani",
    "Hasil rapi & kuat",
  ]);
  const [komentar, setKomentar] = React.useState("");
  const [alasanBelumBeres, setAlasanBelumBeres] = React.useState("");
  const [fotoBelumBeres, setFotoBelumBeres] = React.useState<File | null>(null);
  const [sedangKirim, setSedangKirim] = React.useState(false);
  const [memuatDetailId, setMemuatDetailId] = React.useState<string | null>(null);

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
    setModeNilai("beres");
    setBintang(4);
    setHoverBintang(0);
    setAspekTerpilih(["Cepat ditangani", "Hasil rapi & kuat"]);
    setKomentar("");
    setAlasanBelumBeres("");
    setFotoBelumBeres(null);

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

  async function handlePilihFotoBelumBeres(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const siap = await siapkanFileFoto(file);
      setFotoBelumBeres(siap);
    } catch {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Berkas gambar tidak valid. Gunakan format JPEG, PNG, atau WebP.",
      });
    }
  }

  async function handleKirimBelumBeres() {
    if (!itemAktif) return;
    const alasan = alasanBelumBeres.trim();
    if (alasan.length < 5 || alasan.length > 500) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Tuliskan alasan belum beres minimal 5–500 karakter.",
      });
      return;
    }

    setSedangKirim(true);
    try {
      const fd = new FormData();
      fd.set("aduanId", itemAktif.aduanId);
      fd.set("nilai", "belum_beres");
      fd.set("alasan", alasan);
      if (fotoBelumBeres) fd.set("foto", fotoBelumBeres);

      const res = await kirimTanggapanAksi(fd);
      if (!res.ok) {
        tampilkanToast({ jenis: "gagal", pesan: res.pesan });
        return;
      }

      setDaftarItem((prev) =>
        prev.map((it) =>
          it.aduanId === itemAktif.aduanId
            ? {
                ...it,
                bolehMenilai: false,
                tanggapanSaya: {
                  nilai: "belum_beres",
                  bintang: null,
                  komentar: alasan,
                  dibuatPada: new Date(),
                },
                laporanUlang: res.laporanUlang
                  ? {
                      id: res.laporanUlang.aduanId,
                      kode: res.laporanUlang.kode,
                      status: "menunggu_verifikasi",
                    }
                  : it.laporanUlang,
              }
            : it,
        ),
      );
      setModeNilai("beres");
      setAlasanBelumBeres("");
      setFotoBelumBeres(null);
      tampilkanToast({
        jenis: "sukses",
        pesan: res.laporanUlang
          ? `Laporan ulang #${res.laporanUlang.kode} berhasil dikirim ke sistem.`
          : "Penilaian belum beres berhasil dikirim.",
      });
    } catch {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Terjadi gangguan jaringan saat mengirim laporan ulang.",
      });
    } finally {
      setSedangKirim(false);
    }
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
    (itemAktif.status === "selesai_terverifikasi" ||
      itemAktif.tanggapanSaya !== null);

  return (
    <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
      {/* Bar Pencarian Atas (selaras dengan Laporanku) */}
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
            placeholder="Cari dengan kode laporan (contoh: ADH-009210) atau alamat..."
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
            Verifikasi Perbaikan
          </h1>
          <p className="mt-1 text-sm sm:text-[16px] text-fg-muted-strong">
            Periksa foto sebelum dan sesudah, lalu beri penilaian. Jika belum beres, laporkan lagi agar ditangani ulang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-medium text-fg whitespace-nowrap">
              Filter Status:
            </span>
            <div className="w-56 sm:w-60">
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
            {/* Kolom Kiri: Daftar Aduan Selesai */}
            <div className="space-y-3.5 lg:col-span-5 lg:max-h-[1120px] lg:overflow-y-auto lg:pr-1">
              {itemTersaring.map((item) => {
                const terpilih = itemAktif?.aduanId === item.aduanId;
                return (
                  <button
                    key={item.aduanId}
                    type="button"
                    onClick={() => pilihItem(item.aduanId)}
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
                        #{item.kode}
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

            {/* Kolom Kanan: Detail Before-After & Penilaian Warga */}
            {itemAktif && (
              <div className="rounded-large border border-border bg-page p-5 sm:p-6 space-y-5 lg:col-span-7">
                {/* Header Aduan */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-fg-muted-strong tabular-nums">
                      #{itemAktif.kode}
                    </span>
                    <StatusBadge status={itemAktif.status} />
                  </div>

                  <h2 className="text-[20px] font-bold text-fg leading-snug">
                    {itemAktif.kategori}
                  </h2>
                  <p className="text-sm text-fg-muted-strong">
                    {itemAktif.alamat}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-sm text-fg">
                    <span className="font-medium">{itemAktif.opdNama}</span>
                    <span className="text-fg-muted">·</span>
                    <PrioritasBadge skor={itemAktif.skorPrioritas} awalan />
                  </div>

                  <div className="pt-1.5">
                    <span className="inline-flex items-center rounded-control bg-oranye px-4 py-2 text-sm font-semibold text-white shadow-xs tabular-nums">
                      Skor AI Before-After : {itemAktif.skorAi}%
                    </span>
                  </div>
                </div>

                {/* Perbandingan Foto Before vs After */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-card border border-border bg-card p-3.5 space-y-2.5">
                    <span className="inline-flex rounded-full bg-status-bahaya-bg px-3 py-0.5 text-xs font-semibold text-status-bahaya-fg">
                      Before
                    </span>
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

                  <div className="rounded-card border border-border bg-card p-3.5 space-y-2.5">
                    <span className="inline-flex rounded-full bg-status-sukses-bg px-3 py-0.5 text-xs font-semibold text-status-sukses-fg">
                      After
                    </span>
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

                {/* 3 Kartu Ringkasan Verifikasi AI */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-control border border-border bg-card px-3.5 py-3">
                    <div className="text-xs font-medium text-fg-muted-strong">
                      Keaslian Foto
                    </div>
                    <div className="mt-1 text-sm font-bold text-status-sukses-fg tabular-nums">
                      {itemAktif.keaslianFoto}
                    </div>
                  </div>
                  <div className="rounded-control border border-border bg-card px-3.5 py-3">
                    <div className="text-xs font-medium text-fg-muted-strong">
                      Deteksi Sisa Lubang
                    </div>
                    <div className="mt-1 text-sm font-bold text-status-sukses-fg">
                      {itemAktif.deteksiAi}
                    </div>
                  </div>
                  <div className="rounded-control border border-border bg-card px-3.5 py-3">
                    <div className="text-xs font-medium text-fg-muted-strong">
                      Laporan ulang
                    </div>
                    <div className="mt-1 text-sm font-bold text-status-sukses-fg tabular-nums">
                      {itemAktif.status === "selesai_terverifikasi"
                        ? "Ditutup (Tuntas)"
                        : itemAktif.sisaHari > 0
                          ? `Sisa ${itemAktif.sisaHari} hari`
                          : "Siap diverifikasi"}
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
                          <button
                            type="button"
                            onClick={() => setModeNilai("beres")}
                            aria-pressed={modeNilai === "beres"}
                            className={cn(
                              "flex cursor-pointer items-center gap-3 rounded-card border p-3.5 text-left transition-all",
                              modeNilai === "beres"
                                ? "border-2 border-brand bg-selection-bg"
                                : "border-border bg-card hover:bg-subtle",
                            )}
                          >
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
                          </button>

                          <button
                            type="button"
                            onClick={() => setModeNilai("belum_beres")}
                            aria-pressed={modeNilai === "belum_beres"}
                            className={cn(
                              "flex cursor-pointer items-center gap-3 rounded-card border p-3.5 text-left transition-all",
                              modeNilai === "belum_beres"
                                ? "border-2 border-status-bahaya-fg bg-status-bahaya-bg/35"
                                : "border-border bg-card hover:border-status-bahaya-fg hover:bg-status-bahaya-bg/25",
                            )}
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-status-bahaya-fg text-white">
                              <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <div className="text-sm font-bold text-status-bahaya-fg">
                                Belum beres
                              </div>
                              <div className="text-xs text-fg-muted-strong">
                                Buka laporan ulang ke sistem
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>

                      {modeNilai === "belum_beres" ? (
                        <div className="space-y-4 rounded-card border border-status-bahaya-fg/30 bg-status-bahaya-bg/15 p-4">
                          <div className="space-y-1.5">
                            <label
                              htmlFor="alasan-belum-beres"
                              className="text-xs sm:text-sm font-semibold text-fg"
                            >
                              Alasan perbaikan belum beres (5–500 karakter)
                            </label>
                            <Textarea
                              id="alasan-belum-beres"
                              value={alasanBelumBeres}
                              maxLength={500}
                              onChange={(e) => setAlasanBelumBeres(e.target.value)}
                              placeholder="Jelaskan bagian yang masih rusak atau belum sesuai..."
                              rows={3}
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-border bg-card px-3 py-2 text-xs font-semibold text-fg hover:bg-subtle">
                              <ImagePlus className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                              <span>
                                {fotoBelumBeres
                                  ? fotoBelumBeres.name
                                  : "Lampirkan foto bukti terbaru (opsional)"}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handlePilihFotoBelumBeres}
                                className="hidden"
                              />
                            </label>
                            {fotoBelumBeres && (
                              <button
                                type="button"
                                onClick={() => setFotoBelumBeres(null)}
                                className="cursor-pointer text-xs font-medium text-status-bahaya-fg hover:underline"
                              >
                                Hapus foto
                              </button>
                            )}
                          </div>

                          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-[11px] leading-relaxed text-fg-muted-strong">
                              Laporan ulang tertaut ke #{itemAktif.kode} dan tercatat di jejak audit OPD.
                            </p>
                            <button
                              type="button"
                              disabled={sedangKirim}
                              onClick={handleKirimBelumBeres}
                              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-control bg-status-bahaya-fg px-5 text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-90 disabled:opacity-60"
                            >
                              {sedangKirim ? "Mengirim..." : "Kirim Laporan Ulang"}
                            </button>
                          </div>
                        </div>
                      ) : (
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
                      )}
                  </>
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
