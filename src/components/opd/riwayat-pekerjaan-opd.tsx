"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, History, Search, Star } from "lucide-react";
import { PilihPeriode, dalamPeriode, type Periode } from "@/components/admin/pilih-periode";
import { cn } from "@/lib/cn";
import { Badge, EmptyState, Pagination, Select } from "@/components/ui";
import type { HasilRiwayat, ItemRiwayatPekerjaan } from "@/server/dal/riwayat-pekerjaan";
import type { InfoTampilanAduan } from "@/server/dal/opd-tampilan";
import {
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

function BadgeHasilVerifikasi({ hasil }: { hasil: HasilRiwayat | null }) {
  if (hasil === "laporan_ulang") return <Badge tone="bahaya">Laporan ulang</Badge>;
  if (hasil === "lolos_setelah_foto_ulang") return <Badge tone="menunggu">Lolos (setelah foto ulang)</Badge>;
  if (hasil === "lolos") return <Badge tone="sukses">Lolos</Badge>;
  return <Badge tone="sukses">Selesai</Badge>;
}

/** 10 Riwayat Pekerjaan Operator OPD (Figma `Hi-fi / Operator / 10 Riwayat Pekerjaan`). */
export function RiwayatPekerjaanOpd({
  semuaItem,
  infoAduan,
}: {
  semuaItem: ItemRiwayatPekerjaan[];
  infoAduan: Record<string, InfoTampilanAduan>;
}) {
  const router = useRouter();
  const [cari, setCari] = React.useState("");
  const [hasil, setHasil] = React.useState<string>("");
  const [periode, setPeriode] = React.useState<Periode>({ jenis: "preset", hari: 90 });
  const [perHalaman, setPerHalaman] = React.useState(10);
  const [halaman, setHalaman] = React.useState(1);

  const q = cari.trim().toLowerCase();
  const tersaring = React.useMemo(
    () =>
      semuaItem
        .filter((r) => dalamPeriode(r.selesaiPada, periode))
        .filter((r) => !hasil || r.hasil === hasil)
        .filter((r) => {
          if (!q) return true;
          const info = infoAduan[r.aduanId];
          return [r.kode, r.kategoriNama, info?.jenisKerusakan, r.alamat, r.petugasNama]
            .some((v) => v?.toLowerCase().includes(q));
        }),
    [semuaItem, periode, hasil, q, infoAduan],
  );

  const { urut, ubah: ubahUrut, terurut, nomor } = useUrutan(
    tersaring,
    { kolom: "selesai", arah: "turun" },
    {
      kode: (r) => r.kode,
      aduan: (r) => infoAduan[r.aduanId]?.jenisKerusakan ?? r.kategoriNama,
      selesai: (r) => new Date(r.selesaiPada).getTime(),
      pengerjaan: (r) => r.pengerjaanHari ?? 9999,
      petugas: (r) => r.petugasNama ?? "zzz",
    },
    ["selesai"],
    semuaItem,
  );

  const totalHal = Math.max(1, Math.ceil(terurut.length / perHalaman));
  const halAman = Math.min(halaman, totalHal);
  const mulaiIdx = (halAman - 1) * perHalaman;

  function unduhCsv() {
    const sel = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const baris = [
      ["No. aduan", "Aduan", "Alamat", "Selesai pada", "Pengerjaan (hari)", "Hasil verifikasi", "Beres", "Belum beres", "Rata bintang", "Diambil oleh"],
      ...terurut.map((r) => [
        r.kode,
        infoAduan[r.aduanId]?.jenisKerusakan ?? r.kategoriNama,
        r.alamat ?? "",
        TGL.format(new Date(r.selesaiPada)),
        r.pengerjaanHari ?? "",
        r.hasil ?? "selesai",
        r.tanggapan.beres,
        r.tanggapan.belumBeres,
        r.tanggapan.rataBintang ?? "",
        r.petugasNama ?? "",
      ]),
    ];
    const blob = new Blob(["\uFEFF" + baris.map((b) => b.map(sel).join(",")).join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url;
    el.download = `riwayat-pekerjaan-opd-${new Date().toISOString().slice(0, 10)}.csv`;
    el.click();
    URL.revokeObjectURL(url);
  }

  return (
    <HalamanOpd>
      <KepalaHalaman
        judul="Riwayat Pekerjaan"
        deskripsi="Aduan yang sudah selesai dikerjakan OPD Anda beserta hasil verifikasi dan tanggapan warga."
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

      {/* Toolbar pencarian, hasil verifikasi, periode, dan jumlah baris */}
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
            className="h-10 w-full rounded-control border border-border bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-border-control focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </label>

        <Select
          className="!w-[208px] [&>button]:h-10"
          value={hasil}
          placeholder="Hasil: Semua"
          onValueChange={(v) => {
            setHasil(v);
            setHalaman(1);
          }}
          options={[
            { value: "", label: "Hasil: Semua" },
            { value: "lolos", label: "Lolos pertama" },
            { value: "lolos_setelah_foto_ulang", label: "Lolos (setelah foto ulang)" },
            { value: "laporan_ulang", label: "Laporan ulang" },
          ]}
        />

        <PilihPeriode
          nilai={periode}
          onUbah={(p) => {
            setPeriode(p);
            setHalaman(1);
          }}
        />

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

      {/* Tabel riwayat */}
      <section className={KELAS_KARTU}>
        {terurut.length === 0 ? (
          <EmptyState
            ikon={<History className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
            judul="Belum ada riwayat pekerjaan"
            deskripsi="Aduan yang telah selesai diverifikasi akan tercatat di daftar ini beserta penilaian warga."
          />
        ) : (
          <>
            {/* HP: daftar kartu. */}
            <ul className="divide-y divide-border md:hidden">
              {terurut.slice(mulaiIdx, mulaiIdx + perHalaman).map((r, i) => {
                const info = infoAduan[r.aduanId];
                const judul = info?.jenisKerusakan ?? r.kategoriNama;
                const totalTg = r.tanggapan.beres + r.tanggapan.belumBeres;
                return (
                  <li key={r.aduanId} style={gayaBarisMasuk(i)} className="animate-[aduhai-muncul_320ms_var(--ease-out)_both]">
                    <Link href={`/opd/tugas/${r.aduanId}?dari=riwayat`} className="block px-4 py-3.5 transition-colors active:bg-subtle">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[14.5px] font-semibold leading-snug text-fg">{judul}</p>
                        <BadgeHasilVerifikasi hasil={r.hasil} />
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[12.5px] text-fg-muted">
                        {r.kode} · {r.alamat ?? "–"}
                      </p>
                      <p className="mt-1.5 text-[12.5px] text-fg-muted-strong">
                        Selesai {TGL.format(new Date(r.selesaiPada))}
                        {r.pengerjaanHari !== null ? ` · ${r.pengerjaanHari.toLocaleString("id-ID")} hari` : ""}
                        {r.petugasNama ? ` · ${r.petugasNama}` : ""}
                        {totalTg > 0 ? ` · ${r.tanggapan.beres} beres` : ""}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className={cn(KELAS_WADAH_TABEL, "hidden md:block")}>
              <table className={KELAS_TABEL}>
                <thead className={KELAS_KEPALA_TABEL}>
                  <tr>
                    <KepalaUrut label="No." kolom="no" urut={urut} onUrut={ubahUrut} className="w-14 pl-5" />
                    <KepalaUrut label="No. aduan" kolom="kode" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Aduan & lokasi" kolom="aduan" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Selesai" kolom="selesai" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Pengerjaan" kolom="pengerjaan" urut={urut} onUrut={ubahUrut} />
                    <KepalaKolom>Hasil verifikasi</KepalaKolom>
                    <KepalaKolom>Tanggapan warga</KepalaKolom>
                    <KepalaUrut label="Diambil oleh" kolom="petugas" urut={urut} onUrut={ubahUrut} className="pr-5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {terurut.slice(mulaiIdx, mulaiIdx + perHalaman).map((r, i) => {
                    const info = infoAduan[r.aduanId];
                    const judul = info?.jenisKerusakan ?? r.kategoriNama;
                    const totalTg = r.tanggapan.beres + r.tanggapan.belumBeres;
                    return (
                      <tr
                        key={r.aduanId}
                        style={gayaBarisMasuk(i)}
                        onClick={(e) => navigasiBarisTabel(e, () => router.push(`/opd/tugas/${r.aduanId}?dari=riwayat`))}
                        className={cn(KELAS_BARIS, "cursor-pointer")}
                      >
                        <td className={cn(KELAS_TD, "pl-5 tabular-nums text-fg-muted")}>{nomor(r)}</td>
                        <td className={cn(KELAS_TD, "whitespace-nowrap font-medium tabular-nums text-fg")}>
                          <Link href={`/opd/tugas/${r.aduanId}?dari=riwayat`} className="hover:text-brand hover:underline">
                            {r.kode}
                          </Link>
                        </td>
                        <td className={KELAS_TD}>
                          <p className="font-semibold text-fg">{judul}</p>
                          <p className="mt-0.5 line-clamp-1 text-[12px] text-fg-muted">{r.alamat ?? "–"}</p>
                        </td>
                        <td className={cn(KELAS_TD, "whitespace-nowrap tabular-nums text-fg-muted-strong")}>
                          {TGL.format(new Date(r.selesaiPada))}
                        </td>
                        <td className={cn(KELAS_TD, "whitespace-nowrap tabular-nums text-fg-muted-strong")}>
                          {r.pengerjaanHari === null ? "–" : `${r.pengerjaanHari.toLocaleString("id-ID")} hari`}
                        </td>
                        <td className={KELAS_TD}>
                          <BadgeHasilVerifikasi hasil={r.hasil} />
                        </td>
                        <td className={cn(KELAS_TD, "text-fg-muted-strong")}>
                          {r.laporanUlangHari !== null && totalTg === 0 ? (
                            <span>Dilaporkan lagi {r.laporanUlangHari} hari kemudian</span>
                          ) : totalTg === 0 ? (
                            <span className="text-fg-muted">Belum ada tanggapan</span>
                          ) : (
                            <span className="inline-flex flex-wrap items-center gap-1.5">
                              <span>{r.tanggapan.beres} beres</span>
                              {r.tanggapan.belumBeres > 0 && <span>· {r.tanggapan.belumBeres} belum</span>}
                              {r.tanggapan.rataBintang !== null && (
                                <span className="inline-flex items-center gap-0.5 font-medium text-fg">
                                  · <Star className="h-3.5 w-3.5 fill-fg text-fg" aria-hidden="true" />
                                  {r.tanggapan.rataBintang.toLocaleString("id-ID")}
                                </span>
                              )}
                            </span>
                          )}
                        </td>
                        <td className={cn(KELAS_TD, "pr-5 text-fg-muted-strong")}>{r.petugasNama ?? "–"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              halaman={halAman}
              totalHalaman={totalHal}
              mulai={mulaiIdx + 1}
              selesai={Math.min(mulaiIdx + perHalaman, terurut.length)}
              totalItem={terurut.length}
              onPindah={setHalaman}
            />
          </>
        )}
      </section>
    </HalamanOpd>
  );
}
