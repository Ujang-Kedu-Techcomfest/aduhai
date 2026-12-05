"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Search, Wrench } from "lucide-react";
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
export function TugasAktifOpd({
  semuaTugas,
  infoAduan,
  namaOpd,
  tabAwal,
}: {
  semuaTugas: TugasAktif[];
  infoAduan: Record<string, InfoTampilanAduan>;
  namaOpd: string;
  tabAwal: KelompokTugasAktif;
}) {
  const tingkatDari = useTingkatPrioritas();
  const router = useRouter();
  const [tab, setTab] = React.useState<KelompokTugasAktif>(tabAwal);
  const [cari, setCari] = React.useState("");
  const [perHalaman, setPerHalaman] = React.useState(10);
  const [halaman, setHalaman] = React.useState(1);

  const hitung = React.useMemo(() => {
    const c: Record<KelompokTugasAktif, number> = { dikerjakan: 0, menunggu_cek: 0, selesai: 0 };
    for (const t of semuaTugas) c[kelompokDariStatus(t.status)] += 1;
    return c;
  }, [semuaTugas]);

  const dataTab = React.useMemo(
    () => semuaTugas.filter((t) => kelompokDariStatus(t.status) === tab),
    [semuaTugas, tab],
  );

  const q = cari.trim().toLowerCase();
  const tersaring = React.useMemo(
    () =>
      dataTab.filter((t) => {
        if (!q) return true;
        const info = infoAduan[t.id];
        return [t.kode, t.kategoriNama, info?.jenisKerusakan, t.alamat, t.petugasNama, info?.kecamatanNama]
          .some((v) => v?.toLowerCase().includes(q));
      }),
    [dataTab, q, infoAduan],
  );

  const { urut, ubah: ubahUrut, terurut, nomor } = useUrutan(
    tersaring,
    { kolom: "skor", arah: "turun" },
    {
      kode: (t) => t.kode,
      aduan: (t) => infoAduan[t.id]?.jenisKerusakan ?? t.kategoriNama,
      skor: (t) => t.skorPrioritas,
      status: (t) => getTampilanStatus(t.status).label,
      target: (t) => t.targetSelesai ?? "9999-12-31",
      sisa: (t) => t.sisaHari ?? 9999,
    },
    ["skor"],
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

  const tabs: Array<{ id: KelompokTugasAktif; label: string }> = [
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
        <label className="relative w-full sm:w-[272px]">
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
            placeholder="Cari nomor aduan atau alamat…"
            className="h-10 w-full rounded-control border border-border-control bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-fg-muted focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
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

        <div className="ml-auto flex items-center gap-2 text-[13px] text-fg-muted">
          <span>Tampilkan</span>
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
          <span>baris</span>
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
            <div className={KELAS_WADAH_TABEL}>
              <table className={KELAS_TABEL}>
                <thead className={KELAS_KEPALA_TABEL}>
                  <tr>
                    <KepalaUrut label="No." kolom="no" urut={urut} onUrut={ubahUrut} className="w-14 pl-5" />
                    <KepalaUrut label="No. aduan" kolom="kode" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Aduan & lokasi" kolom="aduan" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Skor prioritas" kolom="skor" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Status" kolom="status" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Target" kolom="target" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Sisa waktu" kolom="sisa" urut={urut} onUrut={ubahUrut} />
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
                        <td className={cn(KELAS_TD, "pl-5 tabular-nums text-fg-muted")}>{nomor(t)}</td>
                        <td className={cn(KELAS_TD, "whitespace-nowrap font-medium tabular-nums text-fg")}>{t.kode}</td>
                        <td className={KELAS_TD}>
                          <p className="font-semibold text-fg">{judul}</p>
                          <p className="mt-0.5 line-clamp-1 text-[12px] text-fg-muted">
                            {t.alamat ?? "Lokasi belum terisi"}
                            {t.petugasNama ? ` · petugas ${t.petugasNama}` : ""}
                          </p>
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
                        <td className={cn(KELAS_TD, "whitespace-nowrap tabular-nums text-fg-muted-strong")}>
                          {t.targetSelesai ? TGL.format(new Date(`${t.targetSelesai}T00:00:00+07:00`)) : "–"}
                        </td>
                        <td className={cn(KELAS_TD, "whitespace-nowrap")}>
                          <TeksSisaHari sisaHari={t.sisaHari} status={t.status} />
                        </td>
                        <td className={cn(KELAS_TD, "pr-5")}>
                          <Link
                            href={`/opd/tugas/${t.id}`}
                            className="inline-flex h-8 items-center rounded-control border border-border-control bg-card px-3 text-[13px] font-medium text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.97]"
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
