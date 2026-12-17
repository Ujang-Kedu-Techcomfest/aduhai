"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpDown, Camera, ChevronRight, Download, Search, Wrench, X } from "lucide-react";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import { Thumbnail } from "@/components/admin/thumbnail";
import { formatJenisKerusakan, navigasiBarisTabel } from "@/components/opd/halaman-opd";
import { EmptyState, Pagination, ResponsiveDialog, Select, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { getTampilanStatus } from "@/lib/status-tampilan";
import type { TabTugas, TugasPetugas } from "@/server/dal/petugas";
import type { InfoTampilanPetugas } from "@/server/dal/petugas-tampilan";
import {
  BadgeStatusPetugas,
  HeaderUtamaHp,
  PilPrioritasPetugas,
  TeksSisaHariPetugas,
  formatTanggalPenuh,
  gabungAlamatKecamatan,
} from "./halaman-petugas";
import { JudulAduan } from "@/components/publik/judul-aduan";

type EventInstallPwa = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type KolomUrut = "kode" | "skor" | "target" | "sisa";

const KUNCI_BANNER_PWA = "aduhai_pwa_petugas_tutup";

function unduhCsvTugas(baris: string[][], namaFile: string) {
  const esc = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const isi = "\uFEFF" + baris.map((r) => r.map(esc).join(",")).join("\r\n");
  const blob = new Blob([isi], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = namaFile;
  a.click();
  URL.revokeObjectURL(url);
}

export function DaftarTugasPetugasClient({
  perTab,
  infoAduan,
  tabAwal,
}: {
  perTab: Record<TabTugas, TugasPetugas[]>;
  infoAduan: Record<string, InfoTampilanPetugas>;
  tabAwal: TabTugas;
}) {
  const tingkatDari = useTingkatPrioritas();
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [tab, setTab] = React.useState<TabTugas>(tabAwal);
  const [cari, setCari] = React.useState("");
  const [ukuran, setUkuran] = React.useState(10);
  const [halaman, setHalaman] = React.useState(1);
  const [urut, setUrut] = React.useState<{ kolom: KolomUrut; naik: boolean }>({ kolom: "skor", naik: false });

  // Banner PWA "Pasang ADUHAI di HP" sesuai Figma M02
  const [eventInstall, setEventInstall] = React.useState<EventInstallPwa | null>(null);
  const [ditutupSesiIni, setDitutupSesiIni] = React.useState(false);
  const [bukaPanduanPwa, setBukaPanduanPwa] = React.useState(false);

  const sudahDisembunyikanLokal = React.useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return (
          window.matchMedia("(display-mode: standalone)").matches ||
          window.localStorage.getItem(KUNCI_BANNER_PWA) === "1"
        );
      } catch {
        return false;
      }
    },
    () => false,
  );
  const sembunyiBanner = ditutupSesiIni || sudahDisembunyikanLokal;

  React.useEffect(() => {
    function tangkap(e: Event) {
      e.preventDefault();
      setEventInstall(e as EventInstallPwa);
    }
    window.addEventListener("beforeinstallprompt", tangkap);
    return () => window.removeEventListener("beforeinstallprompt", tangkap);
  }, []);

  async function pasangPwa() {
    if (eventInstall) {
      await eventInstall.prompt();
      const pilihan = await eventInstall.userChoice;
      if (pilihan.outcome === "accepted") {
        tampilkanToast({ jenis: "sukses", pesan: "ADUHAI berhasil dipasang di layar utama HP Anda." });
        setDitutupSesiIni(true);
      }
      setEventInstall(null);
      return;
    }
    setBukaPanduanPwa(true);
  }

  function tutupBannerPwa() {
    setDitutupSesiIni(true);
    try {
      window.localStorage.setItem(KUNCI_BANNER_PWA, "1");
    } catch {
      // Abaikan bila localStorage diblokir.
    }
  }

  const q = cari.trim().toLowerCase();
  const tersaring = React.useMemo(() => {
    const sumber = perTab[tab] ?? [];
    const cocok = !q
      ? sumber
      : sumber.filter((t) => {
          const info = infoAduan[t.id];
          return [t.kode, t.kategoriNama, info?.jenisKerusakan, t.alamat, info?.kecamatanNama]
            .some((v) => v?.toLowerCase().includes(q));
        });

    const salin = [...cocok];
    salin.sort((a, b) => {
      let hasil = 0;
      if (urut.kolom === "kode") hasil = a.kode.localeCompare(b.kode);
      else if (urut.kolom === "skor") hasil = a.skorPrioritas - b.skorPrioritas;
      else if (urut.kolom === "target") hasil = (a.targetSelesai ?? "9999").localeCompare(b.targetSelesai ?? "9999");
      else if (urut.kolom === "sisa") hasil = (a.sisaHari ?? 9999) - (b.sisaHari ?? 9999);
      return urut.naik ? hasil : -hasil;
    });
    return salin;
  }, [perTab, tab, q, infoAduan, urut]);

  const totalHalaman = Math.max(1, Math.ceil(tersaring.length / ukuran));
  const halAman = Math.min(halaman, totalHalaman);
  const halamanData = tersaring.slice((halAman - 1) * ukuran, halAman * ukuran);

  function gantiTab(baru: TabTugas) {
    setTab(baru);
    setHalaman(1);
  }

  function gantiUrut(kolom: KolomUrut) {
    setUrut((lama) =>
      lama.kolom === kolom ? { kolom, naik: !lama.naik } : { kolom, naik: kolom !== "skor" },
    );
  }

  function eksporCsv() {
    const header = [
      "No. Aduan",
      "Jenis / Kategori",
      "Alamat",
      "Kecamatan",
      "Skor Prioritas",
      "Tingkat Prioritas",
      "Status",
      "Target Selesai",
      "Sisa Hari",
    ];
    const isi = tersaring.map((t) => {
      const info = infoAduan[t.id];
      return [
        t.kode,
        formatJenisKerusakan(info?.jenisKerusakan, t.kategoriNama),
        t.alamat ?? "",
        info?.kecamatanNama ?? "",
        String(t.skorPrioritas),
        tingkatDari(t.skorPrioritas),
        getTampilanStatus(t.status).label,
        t.targetSelesai ?? "",
        t.sisaHari === null ? "" : String(t.sisaHari),
      ];
    });
    unduhCsvTugas([header, ...isi], `tugas-petugas-${tab}.csv`);
  }

  const judulHp =
    tab === "aktif" ? "Tugas Aktif" : tab === "menunggu_cek" ? "Menunggu Hasil Cek" : "Tugas Selesai";

  return (
    <div>
      <HeaderUtamaHp judul={judulHp} />

      <div className="space-y-4 px-4 pt-4 lg:space-y-5 lg:px-0 lg:pt-0">
        {/* Judul Desktop (D02 Tugas Saya) */}
        <div className="hidden lg:block">
          <h1 className="text-[28px] font-bold tracking-tight text-fg">Tugas Saya</h1>
          <p className="mt-1 text-[14px] text-fg-muted">
            Aduan yang ditugaskan kepada Anda, diurutkan dari skor prioritas tertinggi.
          </p>
        </div>

        {/* Banner PWA di HP sesuai Figma M02 */}
        {!sembunyiBanner && (
          <div className="flex items-center justify-between gap-3 rounded-card bg-brand px-3.5 py-3 text-fg-inverse shadow-xs lg:hidden">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-white/12">
                <Download className="h-4 w-4 text-fg-inverse" strokeWidth={2} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold leading-snug">Pasang ADUHAI di HP</p>
                <p className="truncate text-[11.5px] text-sidebar-dark-icon">Lebih cepat dibuka, tanpa unduh</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={pasangPwa}
                className="cursor-pointer rounded-control px-2.5 py-1.5 text-[13px] font-bold text-badge-champagne-bg hover:bg-white/10"
              >
                Pasang
              </button>
              <button
                type="button"
                onClick={tutupBannerPwa}
                aria-label="Tutup ajakan pasang"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-sidebar-dark-icon hover:bg-white/10 hover:text-fg-inverse"
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Toolbar pencarian + tab filter + ukuran baris (desktop) */}
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
            <div className="relative w-full lg:w-64 xl:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                type="search"
                value={cari}
                onChange={(e) => {
                  setCari(e.target.value);
                  setHalaman(1);
                }}
                placeholder="Cari nomor aduan atau alamat…"
                aria-label="Cari nomor aduan atau alamat"
                className="h-11 w-full rounded-full border border-border bg-card pl-10 pr-4 text-[16px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 lg:h-10 lg:rounded-control lg:text-[14px]"
              />
            </div>

            {/* Pil filter (label HP mengikuti M02, label Desktop mengikuti D02) */}
            <div
              className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="tablist"
              aria-label="Kelompok tugas"
            >
              {(
                [
                  {
                    id: "aktif" as const,
                    labelHp: `Dikerjakan ${perTab.aktif.length}`,
                    labelDesktop: `Aktif (${perTab.aktif.length})`,
                  },
                  {
                    id: "menunggu_cek" as const,
                    labelHp: `Hasil cek ${perTab.menunggu_cek.length}`,
                    labelDesktop: `Menunggu hasil cek (${perTab.menunggu_cek.length})`,
                  },
                  {
                    id: "selesai" as const,
                    labelHp: `Selesai ${perTab.selesai.length}`,
                    labelDesktop: `Selesai (${perTab.selesai.length})`,
                  },
                ] as const
              ).map((item) => {
                const aktif = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={aktif}
                    onClick={() => gantiTab(item.id)}
                    className={cn(
                      "inline-flex h-10 shrink-0 cursor-pointer items-center rounded-full px-3.5 text-[13px] font-semibold transition-colors",
                      aktif
                        ? "bg-brand text-fg-inverse"
                        : "border border-border bg-card text-fg-muted-strong hover:border-border-control hover:bg-subtle",
                    )}
                  >
                    <span className="lg:hidden">{item.labelHp}</span>
                    <span className="hidden lg:inline">{item.labelDesktop}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kontrol kanan Desktop */}
          <div className="hidden items-center gap-3 lg:flex">
            <div className="flex items-center gap-2 text-[13px] text-fg-muted">
              <span>Tampilkan</span>
              <div className="w-[74px]">
                <Select
                  aria-label="Jumlah baris per halaman"
                  value={String(ukuran)}
                  onChange={(e) => {
                    setUkuran(Number(e.target.value));
                    setHalaman(1);
                  }}
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                </Select>
              </div>
              <span>baris</span>
            </div>
            <button
              type="button"
              onClick={eksporCsv}
              disabled={tersaring.length === 0}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-3.5 text-[13px] font-semibold text-fg transition-colors hover:border-border-control hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-fg-muted" strokeWidth={2} aria-hidden="true" />
              CSV
            </button>
          </div>
        </div>

        {/* Ringkasan & tombol CSV di HP sesuai M02 */}
        <div className="flex items-center justify-between lg:hidden">
          <p className="text-[13px] font-medium text-fg-muted-strong">
            {tersaring.length} tugas, urut skor prioritas
          </p>
          <button
            type="button"
            onClick={eksporCsv}
            disabled={tersaring.length === 0}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control px-2 text-[13px] font-semibold text-brand hover:bg-subtle disabled:opacity-45"
          >
            <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            CSV
          </button>
        </div>

        {/* ═══════════════════ DAFTAR KARTU HP (< lg, M02) ═══════════════════ */}
        <div className="overflow-hidden rounded-card border border-border bg-card shadow-card lg:hidden">
          {halamanData.length === 0 ? (
            <div className="p-6">
              <EmptyState
                ikon={<Wrench className="h-6 w-6" strokeWidth={1.8} />}
                judul={q ? "Tidak ada tugas yang cocok" : "Belum ada tugas di tab ini"}
                deskripsi={
                  q
                    ? "Coba kata kunci nomor aduan atau nama jalan yang berbeda."
                    : "Tugas yang ditugaskan oleh operator OPD Anda akan muncul di sini."
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {halamanData.map((t) => {
                const info = infoAduan[t.id];
                const bisaFoto = (tab === "aktif") && t.label !== "baru_diterima";
                return (
                  <li key={t.id} className="flex items-center gap-3 p-4">
                    <Link
                      href={`/petugas/aduan/${t.id}?dari=tugas`}
                      className="flex min-w-0 flex-1 items-start gap-3"
                    >
                      <Thumbnail url={info?.fotoUrl ?? null} ukuran="sedang" />
                      <div className="min-w-0 flex-1">
                        <JudulAduan as="p" kategori={t.kategoriNama} jenis={info?.jenisKerusakan} laporanUlang={info?.laporanUlang} kelasJudul="text-[15px]" />
                        <div className="mt-1">
                          <PilPrioritasPetugas skor={t.skorPrioritas} />
                        </div>
                        <p className="mt-1 truncate text-[12px] text-fg-muted">
                          {t.kode}
                          {t.alamat ? ` · ${t.alamat}` : ""}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <BadgeStatusPetugas status={t.status} label={t.label} />
                          <TeksSisaHariPetugas
                            sisaHari={t.sisaHari}
                            targetSelesai={t.targetSelesai}
                            tampilkanTarget
                          />
                        </div>
                      </div>
                    </Link>

                    {bisaFoto ? (
                      <Link
                        href={`/petugas/bukti/${t.id}`}
                        aria-label={`Ambil foto bukti ${t.kode}`}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-border bg-card text-brand transition-colors hover:bg-subtle active:scale-95"
                      >
                        <Camera className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                      </Link>
                    ) : (
                      <Link
                        href={`/petugas/aduan/${t.id}?dari=tugas`}
                        aria-label={`Lihat detail ${t.kode}`}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-fg-muted hover:bg-subtle"
                      >
                        <ChevronRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {tersaring.length > ukuran && (
            <div className="border-t border-border px-4 py-3">
              <Pagination
                halaman={halAman}
                totalHalaman={totalHalaman}
                mulai={tersaring.length === 0 ? 0 : (halAman - 1) * ukuran + 1}
                selesai={Math.min(halAman * ukuran, tersaring.length)}
                totalItem={tersaring.length}
                onPindah={setHalaman}
              />
            </div>
          )}
        </div>

        {/* ═══════════════════ TABEL DESKTOP (>= lg, D02) ═══════════════════ */}
        <div className="hidden overflow-hidden rounded-card border border-border bg-card shadow-card lg:block">
          {halamanData.length === 0 ? (
            <div className="p-10">
              <EmptyState
                ikon={<Wrench className="h-6 w-6" strokeWidth={1.8} />}
                judul={q ? "Tidak ada tugas yang cocok" : "Belum ada tugas di kategori ini"}
                deskripsi={
                  q
                    ? "Ubah kata kunci pencarian atau pilih tab status lainnya."
                    : "Aduan yang ditugaskan kepada Anda akan tampil terurut dari skor prioritas tertinggi."
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border bg-subtle/60 text-[12px] font-semibold text-fg-muted">
                    <th className="px-5 py-3">
                      <TombolUrut label="No. aduan" kolom="kode" aktif={urut} onKlik={gantiUrut} />
                    </th>
                    <th className="px-4 py-3">Aduan &amp; lokasi</th>
                    <th className="px-4 py-3">
                      <TombolUrut label="Skor prioritas" kolom="skor" aktif={urut} onKlik={gantiUrut} />
                    </th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">
                      <TombolUrut label="Target" kolom="target" aktif={urut} onKlik={gantiUrut} />
                    </th>
                    <th className="px-4 py-3">
                      <TombolUrut label="Sisa waktu" kolom="sisa" aktif={urut} onKlik={gantiUrut} />
                    </th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {halamanData.map((t) => {
                    const info = infoAduan[t.id];
                    const lokasi = gabungAlamatKecamatan(t.alamat, info?.kecamatanNama);
                    const href = `/petugas/aduan/${t.id}?dari=tugas`;
                    return (
                      <tr
                        key={t.id}
                        onClick={(e) => navigasiBarisTabel(e, () => router.push(href))}
                        className="cursor-pointer transition-colors hover:bg-subtle/60"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-medium text-fg tabular-nums">{t.kode}</td>
                        <td className="max-w-xs px-4 py-3.5">
                          <JudulAduan as="p" kategori={t.kategoriNama} jenis={info?.jenisKerusakan} laporanUlang={info?.laporanUlang} kelasJudul="text-[14px] font-semibold" />
                          <p className="mt-0.5 truncate text-[12px] text-fg-muted">{lokasi || "Lokasi terpin di peta"}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <PilPrioritasPetugas skor={t.skorPrioritas} ringkas />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <BadgeStatusPetugas status={t.status} label={t.label} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-fg-muted-strong tabular-nums">
                          {formatTanggalPenuh(t.targetSelesai)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <TeksSisaHariPetugas sisaHari={t.sisaHari} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <Link
                            href={href}
                            className="inline-flex h-8 items-center justify-center rounded-control border border-border bg-card px-3 text-[12.5px] font-semibold text-fg transition-colors hover:border-border-control hover:bg-subtle"
                          >
                            Detail
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {tersaring.length > 0 && (
            <div className="border-t border-border px-5 py-3.5">
              <Pagination
                halaman={halAman}
                totalHalaman={totalHalaman}
                mulai={tersaring.length === 0 ? 0 : (halAman - 1) * ukuran + 1}
                selesai={Math.min(halAman * ukuran, tersaring.length)}
                totalItem={tersaring.length}
                onPindah={setHalaman}
              />
            </div>
          )}
        </div>
      </div>

      {/* Dialog panduan tambah ke layar utama bila browser tidak memicu prompt otomatis (mis. Safari iOS) */}
      <ResponsiveDialog
        terbuka={bukaPanduanPwa}
        onTutup={() => setBukaPanduanPwa(false)}
        judul="Pasang ADUHAI di Layar Utama"
        deskripsi="Buka tugas lapangan dan kamera bukti langsung satu ketukan seperti aplikasi."
      >
        <div className="space-y-3 text-[13.5px] text-fg-muted-strong">
          <div className="rounded-control border border-border bg-subtle/60 p-3.5">
            <p className="font-semibold text-fg">Android (Chrome)</p>
            <p className="mt-1 text-[13px] text-fg-muted">
              Ketuk ikon menu tiga titik di kanan atas browser, lalu pilih <strong>Tambahkan ke layar utama</strong>{" "}
              atau <strong>Instal aplikasi</strong>.
            </p>
          </div>
          <div className="rounded-control border border-border bg-subtle/60 p-3.5">
            <p className="font-semibold text-fg">iPhone (Safari)</p>
            <p className="mt-1 text-[13px] text-fg-muted">
              Ketuk tombol <strong>Bagikan</strong> di bilah bawah Safari, lalu pilih{" "}
              <strong>Tambahkan ke Layar Utama</strong>.
            </p>
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setBukaPanduanPwa(false)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-control bg-brand px-4 text-[14px] font-semibold text-fg-inverse"
            >
              Mengerti
            </button>
          </div>
        </div>
      </ResponsiveDialog>
    </div>
  );
}

function TombolUrut({
  label,
  kolom,
  aktif,
  onKlik,
}: {
  label: string;
  kolom: KolomUrut;
  aktif: { kolom: KolomUrut; naik: boolean };
  onKlik: (k: KolomUrut) => void;
}) {
  const sedangAktif = aktif.kolom === kolom;
  return (
    <button
      type="button"
      onClick={() => onKlik(kolom)}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1 font-semibold transition-colors hover:text-fg",
        sedangAktif ? "text-fg" : "text-fg-muted",
      )}
    >
      <span>{label}</span>
      {sedangAktif ? (
        aktif.naik ? (
          <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
        ) : (
          <ArrowDown className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
        )
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 opacity-60" strokeWidth={2} aria-hidden="true" />
      )}
    </button>
  );
}
