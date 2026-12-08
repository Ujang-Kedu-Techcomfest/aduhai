"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  ShieldCheck,
  Star,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { AvatarInisial, Badge, Select } from "@/components/ui";
import type {
  KinerjaOpd,
  KinerjaPetugas,
  PeriodeBulan,
} from "@/server/dal/kinerja";
import { TARGET_LOLOS_PERTAMA } from "@/domain/kinerja-target";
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
  KepalaUrut,
  gayaBarisMasuk,
  useUrutan,
} from "./halaman-opd";

const NAMA_BULAN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function labelBulanPendek(ym: string): string {
  const m = Number(ym.split("-")[1]);
  return NAMA_BULAN[(m - 1 + 12) % 12] ?? ym;
}

/** 09 Kinerja OPD untuk Operator OPD (Figma `Hi-fi / Operator / 09 Kinerja OPD`). */
export function KinerjaSayaOpd({
  data,
  periode,
  totalOpd,
}: {
  data: KinerjaOpd;
  periode: PeriodeBulan;
  totalOpd: number;
}) {
  const router = useRouter();
  const r = data.ringkasan;
  const daftarPetugas: KinerjaPetugas[] = data.perPetugas ?? [];

  const {
    urut,
    ubah: ubahUrut,
    terurut,
    nomor,
  } = useUrutan(
    daftarPetugas,
    { kolom: "selesai", arah: "turun" },
    {
      nama: (p) => p.nama,
      selesai: (p) => p.selesai,
      lolos: (p) => p.lolosPertama ?? -1,
      pengerjaan: (p) => p.pengerjaanHari ?? 9999,
      kepuasan: (p) => p.kepuasan ?? -1,
      ulang: (p) => p.laporanUlang,
    },
    ["selesai", "lolos", "kepuasan", "ulang"],
    daftarPetugas,
  );

  return (
    <HalamanOpd>
      <KepalaHalaman
        judul="Kinerja OPD"
        deskripsi="Dihitung otomatis dari riwayat aduan dan tidak dapat diubah manual."
        aksi={
          <>
            <div className="flex items-center gap-1.5">
              <Calendar
                className="hidden h-4 w-4 text-fg-muted sm:block"
                strokeWidth={2}
                aria-hidden="true"
              />
              <Select
                className="!w-[216px] [&>button]:h-10"
                value={String(periode)}
                onValueChange={(v) => router.push(`/opd/kinerja?periode=${v}`)}
                options={[
                  { value: "1", label: "Periode: Bulan ini" },
                  { value: "3", label: "Periode: 3 bulan terakhir" },
                  { value: "6", label: "Periode: 6 bulan terakhir" },
                  { value: "12", label: "Periode: 12 bulan terakhir" },
                ]}
              />
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className={KELAS_TOMBOL_SEKUNDER}
            >
              <Download
                className="h-4 w-4"
                strokeWidth={2}
                aria-hidden="true"
              />
              Unduh PDF
            </button>

            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className={KELAS_TOMBOL_SEKUNDER}
            >
              <ExternalLink
                className="h-4 w-4"
                strokeWidth={2}
                aria-hidden="true"
              />
              Lihat di papan publik
            </Link>
          </>
        }
      />

      {/* 5 Kartu KPI Kinerja */}
      <section
        aria-label="Indikator kinerja OPD"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <article className={cn(KELAS_KARTU, "p-4")}>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-control bg-status-info-bg text-status-info-fg">
              <Award
                className="h-[18px] w-[18px]"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
            <span className="text-[13px] font-medium text-fg-muted-strong">
              Peringkat OPD
            </span>
          </div>
          <p
            className={cn(
              "mt-3 font-bold leading-tight tracking-tight tabular-nums text-fg",
              data.peringkat === null ? "text-[20px]" : "text-[28px]",
            )}
          >
            {data.peringkat !== null
              ? `${data.peringkat} dari ${Math.max(totalOpd, data.peringkat)}`
              : "Belum diperingkat"}
          </p>
          <p className="mt-1.5 text-[12px] text-fg-muted">
            {r.cukupData
              ? "Di papan transparansi publik"
              : "Minimal 3 aduan selesai"}
          </p>
        </article>

        <article className={cn(KELAS_KARTU, "p-4")}>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-control bg-status-sukses-bg text-status-sukses-fg">
              <ShieldCheck
                className="h-[18px] w-[18px]"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
            <span className="text-[13px] font-medium text-fg-muted-strong">
              Lolos verifikasi pertama
            </span>
          </div>
          <p className="mt-3 text-[28px] font-bold leading-tight tracking-tight tabular-nums text-fg">
            {r.lolosPertama === null ? "–" : `${r.lolosPertama}%`}
          </p>
          <p className="mt-1.5 text-[12px] text-fg-muted">
            Target {TARGET_LOLOS_PERTAMA}%
          </p>
        </article>

        <article className={cn(KELAS_KARTU, "p-4")}>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-control bg-status-dikerjakan-bg text-status-dikerjakan-fg">
              <Clock
                className="h-[18px] w-[18px]"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
            <span className="text-[13px] font-medium text-fg-muted-strong">
              Rata-rata respons
            </span>
          </div>
          <p className="mt-3 text-[28px] font-bold leading-tight tracking-tight tabular-nums text-fg">
            {r.responsHari === null
              ? "–"
              : r.responsHari < 1
                ? "< 1 hari"
                : `${r.responsHari.toLocaleString("id-ID")} hari`}
          </p>
          <p className="mt-1.5 text-[12px] text-fg-muted">
            Disposisi sampai diterima
          </p>
        </article>

        <article className={cn(KELAS_KARTU, "p-4")}>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-control bg-status-menunggu-bg text-status-menunggu-fg">
              <Star
                className="h-[18px] w-[18px]"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
            <span className="text-[13px] font-medium text-fg-muted-strong">
              Kepuasan warga
            </span>
          </div>
          <p className="mt-3 inline-flex items-center gap-1.5 text-[28px] font-bold leading-tight tracking-tight tabular-nums text-fg">
            {r.kepuasan === null ? (
              "–"
            ) : (
              <>
                <Star className="h-5 w-5 fill-fg text-fg" aria-hidden="true" />
                {r.kepuasan.toLocaleString("id-ID")}
              </>
            )}
          </p>
          <p className="mt-1.5 text-[12px] text-fg-muted">
            Dari {r.jumlahTanggapan} tanggapan
          </p>
        </article>

        <article className={cn(KELAS_KARTU, "p-4")}>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-control bg-status-bahaya-bg text-status-bahaya-fg">
              <AlertTriangle
                className="h-[18px] w-[18px]"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
            <span className="text-[13px] font-medium text-fg-muted-strong">
              Laporan ulang
            </span>
          </div>
          <p
            className={cn(
              "mt-3 text-[28px] font-bold leading-tight tracking-tight tabular-nums",
              r.laporanUlang > 0 ? "text-kinerja-rendah-fg" : "text-fg",
            )}
          >
            {r.laporanUlang} laporan
          </p>
          <p className="mt-1.5 text-[12px] text-fg-muted">
            Warga melapor lagi setelah Selesai
          </p>
        </article>
      </section>

      {/* Grafik tren % lolos + kartu Laporan ulang */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-stretch">
        <section
          className={cn(
            KELAS_KARTU,
            "flex min-w-0 flex-1 flex-col justify-between p-5",
          )}
        >
          <h2 className="text-[16px] font-semibold text-fg">
            Tren % lolos verifikasi pertama
          </h2>

          {data.trenLolos.every((t) => t.lolosPertama === null) ? (
            <div className="mt-4 flex min-h-[220px] flex-col items-center justify-center rounded-control border border-dashed border-border px-6 text-center">
              <p className="text-[14px] font-medium text-fg">
                Belum ada bukti yang diperiksa
              </p>
              <p className="mt-1 max-w-[340px] text-[13px] text-fg-muted">
                Grafik terisi setelah petugas mengirim foto bukti dan sistem
                menilainya. Target lolos pertama {TARGET_LOLOS_PERTAMA}%.
              </p>
            </div>
          ) : (
            <div className="relative mt-6 pt-4">
              {/* Garis acuan target 75% */}
              <div
                aria-hidden="true"
                style={{
                  bottom: `${(TARGET_LOLOS_PERTAMA / 100) * 180 + 28}px`,
                }}
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-kinerja-rendah-bar/70"
              />

              <div className="grid grid-cols-6 items-end gap-3 sm:gap-5">
                {data.trenLolos.map((t, idx) => {
                  const nilai = t.lolosPertama;
                  const tinggiPx =
                    nilai === null
                      ? 10
                      : Math.max(18, Math.round((nilai / 100) * 180));
                  const bulanTerakhir = idx === data.trenLolos.length - 1;
                  return (
                    <div key={t.bulan} className="flex flex-col items-center">
                      <span className="mb-2 text-[12px] font-semibold tabular-nums text-fg-muted-strong">
                        {nilai === null ? "–" : `${nilai}%`}
                      </span>
                      <div className="flex h-[180px] w-full max-w-[46px] items-end justify-center">
                        <span
                          style={{
                            height: `${tinggiPx}px`,
                            animationDelay: `${idx * 70}ms`,
                          }}
                          className={cn(
                            "block w-full origin-bottom animate-[aduhai-tumbuh_700ms_var(--ease-out)_both] rounded-t-[6px] transition-[height] duration-500",
                            nilai === null
                              ? "bg-subtle"
                              : bulanTerakhir
                                ? "bg-brand"
                                : "bg-kinerja-tinggi-bar/90",
                          )}
                        />
                      </div>
                      <span className="mt-2.5 text-[12px] text-fg-muted">
                        {labelBulanPendek(t.bulan)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center gap-2 text-[12px] text-fg-muted">
            <span
              className="inline-block h-0.5 w-4 bg-kinerja-rendah-bar"
              aria-hidden="true"
            />
            <span>Target {TARGET_LOLOS_PERTAMA}%</span>
          </div>
        </section>

        <section
          className={cn(KELAS_KARTU, "w-full shrink-0 p-5 lg:w-[356px]")}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-fg">
              Laporan ulang (belum beres)
            </h2>
            {data.laporanUlang.length > 0 && (
              <Badge tone="bahaya">Perlu evaluasi</Badge>
            )}
          </div>

          {data.laporanUlang.length === 0 ? (
            <p className="mt-4 text-[13.5px] leading-relaxed text-fg-muted">
              Tidak ada laporan ulang pada periode ini. Pertahankan kualitas
              material dan kerapian pengerjaan di lapangan.
            </p>
          ) : (
            <div className="mt-4 space-y-3.5">
              <ul className="divide-y divide-border">
                {data.laporanUlang.slice(0, 4).map((u) => (
                  <li key={u.kode} className="py-2.5 first:pt-0 last:pb-0">
                    <Link href="/opd/tugas-aktif" className="group block">
                      <p className="text-[14px] font-semibold text-fg group-hover:text-brand">
                        {u.kategoriNama}
                        {u.alamat ? `, ${u.alamat}` : ""}
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-fg-muted">
                        {u.kode}
                        {u.hariSetelahSelesai !== null
                          ? ` · dilaporkan lagi ${u.hariSetelahSelesai} hari setelah selesai`
                          : ""}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="rounded-control bg-subtle px-3.5 py-2.5 text-[12.5px] leading-relaxed text-fg-muted-strong">
                Lokasi ini memengaruhi skor kinerja. Pastikan perbaikan memakai
                material yang sesuai standar teknis.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Tabel kinerja per petugas */}
      <section className={KELAS_KARTU}>
        <header className="border-b border-border px-5 py-4">
          <h2 className="text-[16px] font-semibold text-fg">
            Kinerja per petugas
          </h2>
        </header>

        {terurut.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13.5px] text-fg-muted">
            Belum ada data penyelesaian petugas pada periode ini.
          </p>
        ) : (
          <div className={KELAS_WADAH_TABEL}>
            <table className={KELAS_TABEL}>
              <thead className={KELAS_KEPALA_TABEL}>
                <tr>
                  <KepalaUrut
                    label="No."
                    kolom="no"
                    urut={urut}
                    onUrut={ubahUrut}
                    className="w-14 pl-5"
                  />
                  <KepalaUrut
                    label="Petugas"
                    kolom="nama"
                    urut={urut}
                    onUrut={ubahUrut}
                  />
                  <KepalaUrut
                    label="Selesai"
                    kolom="selesai"
                    urut={urut}
                    onUrut={ubahUrut}
                  />
                  <KepalaUrut
                    label="Lolos pertama"
                    kolom="lolos"
                    urut={urut}
                    onUrut={ubahUrut}
                  />
                  <KepalaUrut
                    label="Rata-rata pengerjaan"
                    kolom="pengerjaan"
                    urut={urut}
                    onUrut={ubahUrut}
                  />
                  <KepalaUrut
                    label="Kepuasan"
                    kolom="kepuasan"
                    urut={urut}
                    onUrut={ubahUrut}
                  />
                  <KepalaUrut
                    label="Laporan ulang"
                    kolom="ulang"
                    urut={urut}
                    onUrut={ubahUrut}
                    className="pr-5"
                  />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {terurut.map((p, i) => (
                  <tr
                    key={p.petugasId}
                    style={gayaBarisMasuk(i)}
                    className={KELAS_BARIS}
                  >
                    <td
                      className={cn(
                        KELAS_TD,
                        "pl-5 tabular-nums text-fg-muted",
                      )}
                    >
                      {nomor(p)}
                    </td>
                    <td className={KELAS_TD}>
                      <span className="flex items-center gap-3">
                        <AvatarInisial nama={p.nama} ukuran="sm" />
                        <span className="font-semibold text-fg">{p.nama}</span>
                      </span>
                    </td>
                    <td
                      className={cn(
                        KELAS_TD,
                        "font-medium tabular-nums text-fg",
                      )}
                    >
                      {p.selesai}
                    </td>
                    <td className={cn(KELAS_TD, "tabular-nums text-fg")}>
                      {p.lolosPertama === null ? "–" : `${p.lolosPertama}%`}
                    </td>
                    <td
                      className={cn(
                        KELAS_TD,
                        "tabular-nums text-fg-muted-strong",
                      )}
                    >
                      {p.pengerjaanHari === null
                        ? "–"
                        : `${p.pengerjaanHari.toLocaleString("id-ID")} hari`}
                    </td>
                    <td className={cn(KELAS_TD, "tabular-nums text-fg")}>
                      {p.kepuasan === null ? (
                        "–"
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Star
                            className="h-3.5 w-3.5 fill-fg text-fg"
                            aria-hidden="true"
                          />
                          {p.kepuasan.toLocaleString("id-ID")}
                        </span>
                      )}
                    </td>
                    <td
                      className={cn(
                        KELAS_TD,
                        "pr-5 font-medium tabular-nums",
                        p.laporanUlang > 0
                          ? "text-kinerja-rendah-fg"
                          : "text-fg-muted-strong",
                      )}
                    >
                      {p.laporanUlang}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </HalamanOpd>
  );
}
