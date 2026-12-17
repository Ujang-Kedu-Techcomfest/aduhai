"use client";

import { ChipLaporanUlang } from "@/components/ui/badge-laporan-ulang";
import { MenuUrutan } from "@/components/ui/menu-urutan";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Download, Search, Wrench } from "lucide-react";
import { Thumbnail } from "@/components/admin/thumbnail";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import { cn } from "@/lib/cn";
import { getTampilanStatus } from "@/lib/status-tampilan";
import { EmptyState, Pagination, Select } from "@/components/ui";
import type { KelompokTugasAktif, TugasAktif } from "@/server/dal/opd-tugas";
import type { InfoTampilanAduan } from "@/server/dal/opd-tampilan";
import {
  BadgeStatusTugasOpd,
  HalamanOpd,
  KELAS_BARIS,
  KELAS_KARTU,
  KELAS_KEPALA_TABEL,
  KELAS_TABEL,
  KELAS_TD,
  KELAS_TOMBOL_SEKUNDER,
  KELAS_WADAH_TABEL,
  KepalaHalaman,
  KepalaKolom,
  KepalaUrut,
  PilPrioritasOpd,
  TeksSisaHari,
  gayaBarisMasuk,
  navigasiBarisTabel,
  useUrutan,
} from "./halaman-opd";

const TGL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

function kelompokDariStatus(s: TugasAktif["status"]): KelompokTugasAktif {
  if (s === "selesai" || s === "selesai_terverifikasi") return "selesai";
  if (s === "menunggu_cek_bukti" || s === "perlu_tinjau_bukti") return "menunggu_cek";
  return "dikerjakan";
}

/** 03 Tugas Aktif Operator OPD (Figma `Hi-fi / Operator / 03 Tugas Aktif`). */
/** Lama sejak waktu tertentu dalam hari, ringkas ("< 1 hari", "3 hari"). */
function lamaHari(waktu: string | Date): string {
  const hari = Math.floor((Date.now() - new Date(waktu).getTime()) / 86_400_000);
  return hari < 1 ? "< 1 hari" : `${hari} hari`;
}

export function TugasAktifOpd({
  semuaTugas,
  infoAduan,
  namaOpd,
  tabAwal,
}: {
  semuaTugas: TugasAktif[];
  infoAduan: Record<string, InfoTampilanAduan>;
  namaOpd: string;
  tabAwal: KelompokTugasAktif | "semua";
}) {
  const tingkatDari = useTingkatPrioritas();
  const router = useRouter();
  const [tab, setTab] = React.useState<KelompokTugasAktif | "semua">(tabAwal);
  const [cari, setCari] = React.useState("");
  const [perHalaman, setPerHalaman] = React.useState(10);
  const [halaman, setHalaman] = React.useState(1);
  const [filterPetugas, setFilterPetugas] = React.useState("");
  const [filterKecamatan, setFilterKecamatan] = React.useState("");

  const hitung = React.useMemo(() => {
    const c: Record<KelompokTugasAktif, number> = { dikerjakan: 0, menunggu_cek: 0, selesai: 0 };
    for (const t of semuaTugas) c[kelompokDariStatus(t.status)] += 1;
    return c;
  }, [semuaTugas]);

  const dataTab = React.useMemo(
    () => (tab === "semua" ? semuaTugas : semuaTugas.filter((t) => kelompokDariStatus(t.status) === tab)),
    [semuaTugas, tab],
  );

  const petugasAda = React.useMemo(
    () => [...new Set(dataTab.map((t) => t.petugasNama).filter((v): v is string => !!v))].sort(),
    [dataTab],
  );
  const kecamatanAda = React.useMemo(
    () => [...new Set(dataTab.map((t) => infoAduan[t.id]?.kecamatanNama).filter((v): v is string => !!v))].sort(),
    [dataTab, infoAduan],
  );

  const q = cari.trim().toLowerCase();
  const tersaring = React.useMemo(
    () =>
      dataTab.filter((t) => {
        if (filterPetugas && (t.petugasNama ?? "") !== filterPetugas) return false;
        if (filterKecamatan && infoAduan[t.id]?.kecamatanNama !== filterKecamatan) return false;
        if (!q) return true;
        const info = infoAduan[t.id];
        return [t.kode, t.kategoriNama, info?.jenisKerusakan, t.alamat, t.petugasNama, info?.kecamatanNama]
          .some((v) => v?.toLowerCase().includes(q));
      }),
    [dataTab, q, infoAduan, filterPetugas, filterKecamatan],
  );

  const { urut, ubah: ubahUrut, atur: aturUrut, terurut } = useUrutan(
    tersaring,
    { kolom: "terbaru", arah: "turun" },
    {
      terbaru: (t) => new Date(t.dibuatPada).getTime(),
      kode: (t) => t.kode,
      aduan: (t) => infoAduan[t.id]?.jenisKerusakan ?? t.kategoriNama,
      skor: (t) => t.skorPrioritas,
      status: (t) => getTampilanStatus(t.status).label,
      petugas: (t) => t.petugasNama ?? "zzz",
      berjalan: (t) => infoAduan[t.id]?.mulaiDikerjakanPada ?? "9999",
      target: (t) => t.targetSelesai ?? "9999-12-31",
      sisa: (t) => t.sisaHari ?? 9999,
    },
    ["skor", "terbaru"],
    dataTab,
  );

  const totalHal = Math.max(1, Math.ceil(terurut.length / perHalaman));
  const halAman = Math.min(halaman, totalHal);
  const mulai = (halAman - 1) * perHalaman;

  function unduhCsv() {
    const sel = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const baris = [
      ["No. aduan", "Jenis / Kategori", "Alamat", "Petugas", "Skor prioritas", "Tingkat", "Status", "Target selesai", "Sisa hari"],
      ...terurut.map((t) => [
        t.kode,
        infoAduan[t.id]?.jenisKerusakan ?? t.kategoriNama,
        t.alamat ?? "",
        t.petugasNama ?? "",
        t.skorPrioritas,
        tingkatDari(t.skorPrioritas),
        getTampilanStatus(t.status).label,
        t.targetSelesai ?? "",
        t.sisaHari ?? "",
      ]),
    ];
    const blob = new Blob(["\uFEFF" + baris.map((b) => b.map(sel).join(",")).join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url;
    el.download = `tugas-${tab}-${new Date().toISOString().slice(0, 10)}.csv`;
    el.click();
    URL.revokeObjectURL(url);
  }

  const tabs: Array<{ id: KelompokTugasAktif | "semua"; label: string }> = [
    { id: "semua", label: `Semua (${semuaTugas.length})` },
    { id: "dikerjakan", label: `Dikerjakan (${hitung.dikerjakan})` },
    { id: "menunggu_cek", label: `Menunggu hasil cek (${hitung.menunggu_cek})` },
    { id: "selesai", label: `Selesai (${hitung.selesai})` },
  ];

  return (
    <HalamanOpd>
      <KepalaHalaman
        judul="Tugas Aktif"
        deskripsi={`Aduan yang sedang dikerjakan petugas lapangan ${namaOpd}.`}
        aksi={
          <button
            type="button"
            disabled={terurut.length === 0}
            onClick={unduhCsv}
            className={cn(KELAS_TOMBOL_SEKUNDER, "disabled:cursor-not-allowed disabled:opacity-50")}
          >
            <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Unduh CSV
          </button>
        }
      />

      {/* Toolbar: Cari + Pil status tepat di kanan search + Tampilkan N baris */}
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative w-full sm:w-[220px]">
          <span className="sr-only">Cari nomor aduan atau alamat</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
            strokeWidth={2}
            aria-hidden="true"
          />
          <input
            value={cari}
            onChange={(e) => {
              setCari(e.target.value);
              setHalaman(1);
            }}
            placeholder="Cari aduan atau alamat…"
            className="h-10 w-full rounded-control border border-border bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-border-control focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </label>

        <div role="group" aria-label="Saring kelompok tugas" className="flex flex-wrap items-center gap-2">
          {tabs.map((item) => {
            const aktif = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={aktif}
                onClick={() => {
                  setTab(item.id);
                  setHalaman(1);
                }}
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center rounded-full border px-3.5 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-[var(--duration-cepat)] active:scale-[0.97]",
                  aktif
                    ? "border-brand bg-brand font-semibold text-fg-inverse"
                    : "border-border bg-card text-fg hover:border-border-control hover:bg-subtle",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <Select
          className="!w-[calc(50%-5px)] sm:!w-[168px] [&>button]:h-10"
          value={filterPetugas}
          placeholder="Petugas: Semua"
          onValueChange={(v) => {
            setFilterPetugas(v);
            setHalaman(1);
          }}
          options={[{ value: "", label: "Petugas: Semua" }, ...petugasAda.map((p) => ({ value: p, label: p }))]}
        />
        <Select
          className="!w-[calc(50%-5px)] sm:!w-[168px] [&>button]:h-10"
          value={filterKecamatan}
          placeholder="Kecamatan: Semua"
          onValueChange={(v) => {
            setFilterKecamatan(v);
            setHalaman(1);
          }}
          options={[{ value: "", label: "Kecamatan: Semua" }, ...kecamatanAda.map((k) => ({ value: k, label: k }))]}
        />

        <MenuUrutan
          ukuran="sedang"
          className="w-full sm:ml-auto sm:w-auto"
          nilai={urut.kolom === "skor" ? "skor" : urut.kolom === "sisa" ? "sisa" : "terbaru"}
          onPilih={(v) => {
            aturUrut(v === "skor" ? { kolom: "skor", arah: "turun" } : v === "sisa" ? { kolom: "sisa", arah: "naik" } : { kolom: "terbaru", arah: "turun" });
            setHalaman(1);
          }}
          opsi={[
            { value: "terbaru", label: "Waktu terbaru", panjang: "Waktu terbaru" },
            { value: "skor", label: "Skor prioritas", panjang: "Skor prioritas tertinggi" },
            { value: "sisa", label: "Batas waktu", panjang: "Batas waktu terdekat" },
          ]}
        />

        <div className="flex items-center gap-2 text-[13px] text-fg-muted">
          Tampilkan
          <Select
            className="!w-[76px] [&>button]:h-10"
            value={String(perHalaman)}
            onValueChange={(v) => {
              setPerHalaman(Number(v));
              setHalaman(1);
            }}
            options={[
              { value: "10", label: "10" },
              { value: "25", label: "25" },
              { value: "50", label: "50" },
            ]}
          />
          baris
        </div>
      </div>

      {/* Tabel tugas aktif */}
      <section className={KELAS_KARTU}>
        {terurut.length === 0 ? (
          <EmptyState
            ikon={<Wrench className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
            judul="Belum ada tugas di daftar ini"
            deskripsi={
              q
                ? "Tidak ada tugas yang cocok dengan pencarian Anda."
                : tab === "dikerjakan"
                  ? "Belum ada tugas yang sedang dikerjakan petugas lapangan saat ini."
                  : tab === "menunggu_cek"
                    ? "Belum ada foto bukti dari petugas yang sedang menunggu pemeriksaan."
                    : "Belum ada aduan yang selesai ditangani."
            }
          />
        ) : (
          <>
            {/* HP: daftar kartu, semua info penting terlihat tanpa geser ke samping. */}
            <ul className="divide-y divide-border md:hidden">
              {terurut.slice(mulai, mulai + perHalaman).map((t, i) => {
                const info = infoAduan[t.id];
                const judul = info?.jenisKerusakan ?? t.kategoriNama;
                return (
                  <li key={t.id} style={gayaBarisMasuk(i)} className="animate-[aduhai-muncul_320ms_var(--ease-out)_both]">
                    <Link href={`/opd/tugas/${t.id}`} className="group flex items-start gap-3 px-4 py-3.5 transition-colors active:bg-subtle">
                      <Thumbnail url={info?.fotoUrl ?? null} ukuran="sedang" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[14.5px] font-semibold leading-snug text-fg">{judul}</p>
                          {info?.laporanUlang && <ChipLaporanUlang className="mt-1" />}
                          <span className="shrink-0 text-[12px] tabular-nums text-fg-muted">{t.kode}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-[12.5px] text-fg-muted">
                          {t.alamat ?? "Lokasi belum terisi"}
                          {t.petugasNama ? ` · ${t.petugasNama}` : ""}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12.5px]">
                          <PilPrioritasOpd skor={t.skorPrioritas} />
                          <BadgeStatusTugasOpd status={t.status} mulaiDikerjakanPada={info?.mulaiDikerjakanPada} jenisUlang={info?.jenisUlang} />
                          <TeksSisaHari sisaHari={t.sisaHari} status={t.status} />
                        </div>
                      </div>
                      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className={cn(KELAS_WADAH_TABEL, "hidden md:block")}>
              <table className={KELAS_TABEL}>
                <thead className={KELAS_KEPALA_TABEL}>
                  <tr>
                    <KepalaUrut label="Aduan & lokasi" kolom="aduan" urut={urut} onUrut={ubahUrut} className="pl-5" />
                    <KepalaUrut label="Petugas" kolom="petugas" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Skor prioritas" kolom="skor" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Status" kolom="status" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Berjalan" kolom="berjalan" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Target" kolom="target" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Sisa" kolom="sisa" urut={urut} onUrut={ubahUrut} />
                    <KepalaKolom className="pr-5">Aksi</KepalaKolom>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {terurut.slice(mulai, mulai + perHalaman).map((t, i) => {
                    const info = infoAduan[t.id];
                    const judul = info?.jenisKerusakan ?? t.kategoriNama;
                    return (
                      <tr
                        key={t.id}
                        style={gayaBarisMasuk(i)}
                        onClick={(e) => navigasiBarisTabel(e, () => router.push(`/opd/tugas/${t.id}`))}
                        className={cn(KELAS_BARIS, "cursor-pointer")}
                      >
                        <td className={cn(KELAS_TD, "pl-5")}>
                          <div className="flex items-center gap-3">
                            <Thumbnail url={info?.fotoUrl ?? null} ukuran="sedang" />
                            <div className="min-w-0">
                              <p className="flex flex-wrap items-center gap-x-1.5 font-semibold text-fg">
                                {judul}
                                {info?.laporanUlang && <ChipLaporanUlang />}
                              </p>
                              <p className="text-[12px] font-medium tabular-nums text-fg-muted">{t.kode}
                              </p>
                              <p className="mt-0.5 line-clamp-1 max-w-[300px] text-[12px] text-fg-muted">
                                {[t.alamat ?? "Lokasi belum terisi", info?.kecamatanNama ? `Kec. ${info.kecamatanNama}` : null]
                                  .filter(Boolean)
                                  .join(", ")}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className={cn(KELAS_TD, "max-w-[170px]")}>
                          {t.petugasNama ? (
                            <span className="line-clamp-2 text-fg-muted-strong">{t.petugasNama}</span>
                          ) : (
                            <span className="text-fg-muted">Belum ada</span>
                          )}
                        </td>
                        <td className={KELAS_TD}>
                          <PilPrioritasOpd skor={t.skorPrioritas} />
                        </td>
                        <td className={KELAS_TD}>
                          <BadgeStatusTugasOpd
                            status={t.status}
                            mulaiDikerjakanPada={info?.mulaiDikerjakanPada}
                            jenisUlang={info?.jenisUlang}
                          />
                        </td>
                        <td className={cn(KELAS_TD, "whitespace-nowrap")}>
                          {info?.mulaiDikerjakanPada ? (
                            <>
                              <p className="text-fg-muted-strong">{lamaHari(info.mulaiDikerjakanPada)}</p>
                              <p className="text-[12px] text-fg-muted">sejak mulai</p>
                            </>
                          ) : (
                            <>
                              <p className="text-fg-muted">Belum mulai</p>
                              <p className="text-[12px] text-fg-muted">lapor {lamaHari(t.dibuatPada)} lalu</p>
                            </>
                          )}
                        </td>
                        <td className={cn(KELAS_TD, "whitespace-nowrap tabular-nums text-fg-muted-strong")}>
                          {t.targetSelesai ? TGL.format(new Date(`${t.targetSelesai}T00:00:00+07:00`)) : "–"}
                        </td>
                        <td className={cn(KELAS_TD, "whitespace-nowrap")}>
                          <TeksSisaHari sisaHari={t.sisaHari} status={t.status} />
                        </td>
                        <td className={cn(KELAS_TD, "pr-5")}>
                          <Link
                            href={`/opd/tugas/${t.id}`}
                            className="inline-flex h-8 items-center rounded-control border border-border bg-card px-3 text-[13px] font-medium text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.97]"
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
            <Pagination
              halaman={halAman}
              totalHalaman={totalHal}
              mulai={mulai + 1}
              selesai={Math.min(mulai + perHalaman, terurut.length)}
              totalItem={terurut.length}
              onPindah={setHalaman}
            />
          </>
        )}
      </section>
    </HalamanOpd>
  );
}
