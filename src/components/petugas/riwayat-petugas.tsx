"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, History, Search } from "lucide-react";
import { Thumbnail } from "@/components/admin/thumbnail";
import { formatJenisKerusakan, navigasiBarisTabel } from "@/components/opd/halaman-opd";
import { EmptyState, Pagination, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { HasilRiwayat, ItemRiwayatPekerjaan } from "@/server/dal/riwayat-pekerjaan";
import type { InfoTampilanPetugas } from "@/server/dal/petugas-tampilan";
import { AppBarHp, formatTanggalPenuh, gabungAlamatKecamatan } from "./halaman-petugas";

function BadgeHasilRiwayat({ hasil }: { hasil: HasilRiwayat | null }) {
  if (hasil === "laporan_ulang") {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-status-bahaya-bg px-2.5 py-0.5 text-[12px] font-semibold text-status-bahaya-fg">
        Laporan ulang
      </span>
    );
  }
  if (hasil === "lolos_setelah_foto_ulang") {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-status-menunggu-bg px-2.5 py-0.5 text-[12px] font-semibold text-status-menunggu-fg">
        Lolos setelah foto ulang
      </span>
    );
  }
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-status-sukses-bg px-2.5 py-0.5 text-[12px] font-semibold text-status-sukses-fg">
      Lolos
    </span>
  );
}

function ringkasTanggapan(item: ItemRiwayatPekerjaan): string {
  const { beres, belumBeres, rataBintang } = item.tanggapan;
  if (item.laporanUlangHari !== null && beres === 0 && belumBeres === 0) {
    return item.laporanUlangHari === 0
      ? "Dilaporkan lagi di hari yang sama"
      : `Dilaporkan lagi ${item.laporanUlangHari} hari kemudian`;
  }
  if (beres === 0 && belumBeres === 0) return "Belum ada tanggapan";
  const bagian: string[] = [];
  if (beres > 0) bagian.push(`${beres} beres`);
  if (belumBeres > 0) bagian.push(`${belumBeres} belum`);
  if (rataBintang !== null && belumBeres === 0) {
    bagian.push(`★ ${rataBintang.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`);
  }
  return bagian.join(" · ");
}

export function RiwayatPetugasClient({
  item,
  total,
  halaman,
  ukuran,
  cariAwal,
  hasilAwal,
  bulanAwal,
  dariTanggal,
  sampaiTanggal,
  infoAduan,
}: {
  item: ItemRiwayatPekerjaan[];
  total: number;
  halaman: number;
  ukuran: number;
  cariAwal: string;
  hasilAwal: string;
  bulanAwal: string;
  dariTanggal?: string;
  sampaiTanggal?: string;
  infoAduan: Record<string, InfoTampilanPetugas>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [cari, setCari] = React.useState(cariAwal);
  const [, startTransition] = React.useTransition();

  function perbaruiParam(ubah: Record<string, string | null>) {
    const p = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(ubah)) {
      if (!v) p.delete(k);
      else p.set(k, v);
    }
    const qs = p.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  // Pencarian debounced agar mulus saat diketik
  React.useEffect(() => {
    if (cari === cariAwal) return;
    const t = window.setTimeout(() => {
      perbaruiParam({ cari: cari.trim() || null, halaman: null });
    }, 320);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cari, cariAwal]);

  const totalHalaman = Math.max(1, Math.ceil(total / ukuran));

  const urlCsv = React.useMemo(() => {
    const p = new URLSearchParams();
    if (cariAwal.trim()) p.set("cari", cariAwal.trim());
    if (hasilAwal) p.set("hasil", hasilAwal);
    if (dariTanggal) p.set("dari", dariTanggal);
    if (sampaiTanggal) p.set("sampai", sampaiTanggal);
    const qs = p.toString();
    return qs ? `/api/unduh/riwayat?${qs}` : "/api/unduh/riwayat";
  }, [cariAwal, hasilAwal, dariTanggal, sampaiTanggal]);

  return (
    <div>
      {/* App Bar HP sesuai M17 (dibuka dari Lainnya / Beranda) */}
      <AppBarHp judul="Riwayat Pekerjaan" kembaliHref="/petugas/lainnya" />

      <div className="space-y-4 px-4 pt-4 lg:space-y-5 lg:px-0 lg:pt-0">
        {/* Judul Desktop (D06) */}
        <div className="hidden lg:block">
          <h1 className="text-[28px] font-bold tracking-tight text-fg">Riwayat Pekerjaan</h1>
          <p className="mt-1 text-[14px] text-fg-muted">
            Aduan yang sudah Anda selesaikan beserta hasil verifikasi dan tanggapan warga.
          </p>
        </div>

        {/* Toolbar pencarian & filter */}
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-2.5 lg:flex-row lg:flex-wrap lg:items-center lg:gap-3">
            <div className="relative w-full lg:w-64 xl:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                type="search"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari nomor aduan atau alamat…"
                aria-label="Cari nomor aduan atau alamat"
                className="h-11 w-full rounded-full border border-border-control bg-card pl-10 pr-4 text-[16px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 lg:h-10 lg:rounded-control lg:text-[14px]"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="w-44">
                <Select
                  aria-label="Filter hasil verifikasi"
                  value={hasilAwal}
                  onChange={(e) => perbaruiParam({ hasil: e.target.value || null, halaman: null })}
                >
                  <option value="">Hasil: Semua</option>
                  <option value="lolos">Lolos pertama</option>
                  <option value="lolos_setelah_foto_ulang">Lolos setelah foto ulang</option>
                  <option value="laporan_ulang">Ada laporan ulang</option>
                </Select>
              </div>

              <div className="w-40">
                <Select
                  aria-label="Periode waktu selesai"
                  value={bulanAwal}
                  onChange={(e) => perbaruiParam({ bulan: e.target.value, halaman: null })}
                >
                  <option value="3">3 bulan terakhir</option>
                  <option value="1">1 bulan terakhir</option>
                  <option value="6">6 bulan terakhir</option>
                  <option value="semua">Semua waktu</option>
                </Select>
              </div>
            </div>
          </div>

          <div className="hidden items-center gap-3 lg:flex">
            <div className="flex items-center gap-2 text-[13px] text-fg-muted">
              <span>Tampilkan</span>
              <div className="w-[74px]">
                <Select
                  aria-label="Jumlah baris per halaman"
                  value={String(ukuran)}
                  onChange={(e) => perbaruiParam({ ukuran: e.target.value, halaman: null })}
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                </Select>
              </div>
              <span>baris</span>
            </div>

            <a
              href={urlCsv}
              className={cn(
                "inline-flex h-10 items-center gap-1.5 rounded-control border border-border bg-card px-3.5 text-[13px] font-semibold text-fg transition-colors hover:border-border-control hover:bg-subtle",
                total === 0 && "pointer-events-none opacity-50",
              )}
            >
              <Download className="h-4 w-4 text-fg-muted" strokeWidth={2} aria-hidden="true" />
              CSV
            </a>
          </div>
        </div>

        {/* Ringkasan + CSV di HP sesuai M17 */}
        <div className="flex items-center justify-between lg:hidden">
          <p className="text-[13px] font-semibold text-fg-muted-strong">{total} pekerjaan selesai</p>
          <a
            href={urlCsv}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-control px-2 text-[13px] font-semibold text-brand hover:bg-subtle",
              total === 0 && "pointer-events-none opacity-45",
            )}
          >
            <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            CSV
          </a>
        </div>

        {/* ═══════════════════ DAFTAR KARTU HP (M17) ═══════════════════ */}
        <div className="overflow-hidden rounded-card border border-border bg-card shadow-card lg:hidden">
          {item.length === 0 ? (
            <div className="p-6">
              <EmptyState
                ikon={<History className="h-6 w-6" strokeWidth={1.8} />}
                judul="Belum ada riwayat pekerjaan"
                deskripsi="Pekerjaan Anda yang buktinya telah lolos verifikasi akan tercatat otomatis di sini."
              />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {item.map((r) => {
                const info = infoAduan[r.aduanId];
                const judul = formatJenisKerusakan(info?.jenisKerusakan, r.kategoriNama);
                const durasi =
                  r.pengerjaanHari === null
                    ? null
                    : `${r.pengerjaanHari.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} hari`;

                return (
                  <li key={r.aduanId}>
                    <Link
                      href={`/petugas/aduan/${r.aduanId}?dari=riwayat`}
                      className="flex items-start gap-3 p-4 transition-colors hover:bg-subtle/70"
                    >
                      <Thumbnail url={info?.fotoUrl ?? null} ukuran="sedang" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-bold text-fg">{judul}</p>
                        <p className="mt-0.5 truncate text-[12px] text-fg-muted">
                          {r.kode}, selesai {formatTanggalPenuh(r.selesaiPada)}
                          {durasi ? `, ${durasi}` : ""}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <BadgeHasilRiwayat hasil={r.hasil} />
                          <span className="text-[12.5px] font-semibold text-fg-muted-strong">
                            {ringkasTanggapan(r)}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          {total > ukuran && (
            <div className="border-t border-border px-4 py-3">
              <Pagination
                halaman={halaman}
                totalHalaman={totalHalaman}
                mulai={total === 0 ? 0 : (halaman - 1) * ukuran + 1}
                selesai={Math.min(halaman * ukuran, total)}
                totalItem={total}
                onPindah={(h: number) => perbaruiParam({ halaman: String(h) })}
              />
            </div>
          )}
        </div>

        {/* ═══════════════════ TABEL DESKTOP (D06) ═══════════════════ */}
        <div className="hidden overflow-hidden rounded-card border border-border bg-card shadow-card lg:block">
          {item.length === 0 ? (
            <div className="p-10">
              <EmptyState
                ikon={<History className="h-6 w-6" strokeWidth={1.8} />}
                judul="Belum ada riwayat pekerjaan"
                deskripsi="Ubah filter periode atau hasil verifikasi untuk mencari pekerjaan terdahulu."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border bg-subtle/60 text-[12px] font-semibold text-fg-muted">
                    <th className="px-5 py-3">No. aduan</th>
                    <th className="px-4 py-3">Aduan &amp; lokasi</th>
                    <th className="px-4 py-3">Selesai</th>
                    <th className="px-4 py-3">Pengerjaan</th>
                    <th className="px-4 py-3">Hasil verifikasi</th>
                    <th className="px-4 py-3">Tanggapan warga</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {item.map((r) => {
                    const info = infoAduan[r.aduanId];
                    const judul = formatJenisKerusakan(info?.jenisKerusakan, r.kategoriNama);
                    const lokasi = gabungAlamatKecamatan(r.alamat, info?.kecamatanNama);
                    const href = `/petugas/aduan/${r.aduanId}?dari=riwayat`;

                    return (
                      <tr
                        key={r.aduanId}
                        onClick={(e) => navigasiBarisTabel(e, () => router.push(href))}
                        className="cursor-pointer transition-colors hover:bg-subtle/60"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-medium text-fg tabular-nums">{r.kode}</td>
                        <td className="max-w-xs px-4 py-3.5">
                          <p className="truncate font-semibold text-fg">{judul}</p>
                          <p className="mt-0.5 truncate text-[12px] text-fg-muted">{lokasi || "—"}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-fg-muted-strong tabular-nums">
                          {formatTanggalPenuh(r.selesaiPada)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-fg-muted-strong tabular-nums">
                          {r.pengerjaanHari === null
                            ? "—"
                            : `${r.pengerjaanHari.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} hari`}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <BadgeHasilRiwayat hasil={r.hasil} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-fg-muted-strong">{ringkasTanggapan(r)}</td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <Link
                            href={href}
                            className="inline-flex h-8 items-center justify-center rounded-control border border-border bg-card px-3 text-[12.5px] font-semibold text-fg transition-colors hover:border-border-control hover:bg-subtle"
                          >
                            Lihat detail
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {total > 0 && (
            <div className="border-t border-border px-5 py-3.5">
              <Pagination
                halaman={halaman}
                totalHalaman={totalHalaman}
                mulai={total === 0 ? 0 : (halaman - 1) * ukuran + 1}
                selesai={Math.min(halaman * ukuran, total)}
                totalItem={total}
                onPindah={(h: number) => perbaruiParam({ halaman: String(h) })}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
