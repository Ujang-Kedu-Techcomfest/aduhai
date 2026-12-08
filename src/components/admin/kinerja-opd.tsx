"use client";

import * as React from "react";
import Link from "next/link";
import {
  Clock,
  Download,
  Lock,
  MessageSquareWarning,
  ShieldCheck,
  TriangleAlert,
  TrendingUp,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { KELAS_BARIS, KELAS_HALAMAN_ADMIN, KELAS_KEPALA_TABEL, KELAS_TABEL, KepalaUrut, gayaBarisMasuk, KELAS_WADAH_TABEL } from "./halaman-admin";
import { useKlikBaris } from "./klik-baris";
import { EmptyState, LencanaOpd, Select, type ArahSort } from "@/components/ui";
import type { BarisKinerjaAdmin, KinerjaAdmin } from "@/server/dal/kinerja-opd";

type OpdRingkas = { id: string; nama: string; singkatan: string };
type KolomSort =
  | "peringkat"
  | "nama"
  | "ditangani"
  | "rataRespons"
  | "persenLolos"
  | "laporanUlang"
  | "kepuasan"
  | "lewatBatas";
type Baris = BarisKinerjaAdmin;

const ANGKA_1 = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const BULAN = new Intl.DateTimeFormat("id-ID", {
  month: "short",
  timeZone: "UTC",
});
/** Warna garis tren: OPD terbaik → navy, terburuk → terracotta putus-putus (DESIGN.md §4.5). */
const WARNA_GARIS = [
  "#0F2C59",
  "#3F64A6",
  "#7C93B8",
  "#94A3B8",
  "#64748B",
  "#A3B1C6",
];
const WARNA_TERBURUK = "#D2694F";

function kelasLolos(persen: number) {
  if (persen >= 85) return "bg-kinerja-tinggi-bg text-kinerja-tinggi-fg";
  if (persen >= 75) return "bg-kinerja-sedang-bg text-kinerja-sedang-fg";
  return "bg-kinerja-rendah-bg text-kinerja-rendah-fg";
}

const LABEL_PERIODE = { 1: "Bulan ini", 3: "3 bulan terakhir", 6: "6 bulan terakhir", 12: "12 bulan terakhir" } as const;

const hari = (n: number | null) =>
  n === null ? "–" : `${ANGKA_1.format(n)} hari`;

export function KinerjaOpd({ data }: { data: KinerjaAdmin }) {
  const klikBaris = useKlikBaris();
  const router = useRouter();
  const periode = data.periode;
  const [sort, setSort] = React.useState<{
    kolom: KolomSort;
    arah: Exclude<ArahSort, null>;
  }>({
    kolom: "peringkat",
    arah: "asc",
  });
  const [opdTren, setOpdTren] = React.useState("");

  const kpi = data.kpi;
  const opd = React.useMemo<OpdRingkas[]>(
    () => data.baris.map((b) => ({ id: b.opdId, nama: b.nama, singkatan: b.singkatan })),
    [data.baris],
  );
  const adaData = data.baris.some((b) => b.ditangani > 0);

  const baris = React.useMemo<Baris[]>(() => {
    const kali = sort.arah === "asc" ? 1 : -1;
    return [...data.baris].sort((a, b) => {
      if (sort.kolom === "nama") return kali * a.nama.localeCompare(b.nama, "id");
      const x = a[sort.kolom];
      const y = b[sort.kolom];
      // Nilai kosong selalu di bawah apa pun arahnya.
      if (x === null) return y === null ? 0 : 1;
      if (y === null) return -1;
      return kali * (x - y) || a.nama.localeCompare(b.nama, "id");
    });
  }, [data.baris, sort]);

  const ubahSort = (kolom: KolomSort) =>
    setSort((s) =>
      s.kolom === kolom
        ? { kolom, arah: s.arah === "asc" ? "desc" : "asc" }
        : { kolom, arah: kolom === "nama" || kolom === "peringkat" ? "asc" : "desc" },
    );

  const laporanUlang = data.laporanUlang.slice(0, 6);
  const labelPeriode = LABEL_PERIODE[periode];

  return (
    <div className={KELAS_HALAMAN_ADMIN}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-fg">
            Kinerja OPD
          </h1>
          <p className="mt-1.5 text-[15px] text-fg-muted-strong">
            Pantau kecepatan dan kualitas perbaikan setiap Organisasi Perangkat
            Daerah (OPD).
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-subtle px-2.5 py-1 text-[12.5px] text-fg-muted-strong">
            <Lock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Dihitung otomatis dari riwayat aduan · tidak dapat diubah manual
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 print:hidden">
          <div className="w-52">
            <Select
              value={String(periode)}
              onValueChange={(v) => router.push(`/admin/kinerja?periode=${v}`)}
              options={([1, 3, 6, 12] as const).map((n) => ({ value: String(n), label: `Periode: ${LABEL_PERIODE[n]}` }))}
            />
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-[14px] font-medium text-fg transition-colors hover:bg-subtle active:scale-[0.97]"
          >
            <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Unduh Laporan PDF
          </button>
        </div>
        <p className="hidden text-[13px] text-fg-muted print:block">
          Periode: {labelPeriode}
        </p>
      </header>

      <section
        aria-label="Ringkasan kinerja"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KartuKpi
          ikon={Clock}
          warna="bg-status-info-bg text-status-info-fg"
          label="Rata-rata waktu respons"
          nilai={hari(kpi.rataRespons)}
          ket="Dari disposisi sampai mulai dikerjakan"
        />
        <KartuKpi
          ikon={ShieldCheck}
          warna="bg-status-sukses-bg text-status-sukses-fg"
          label="Lolos verifikasi pertama"
          nilai={kpi.persenLolos === null ? "–" : `${kpi.persenLolos}%`}
          ket="Bukti pertama langsung lolos cek"
        />
        <KartuKpi
          ikon={MessageSquareWarning}
          warna="bg-status-bahaya-bg text-status-bahaya-fg"
          label="Laporan ulang"
          nilai={`${kpi.laporanUlang} laporan`}
          ket="Warga melapor lagi setelah Selesai"
        />
        <KartuKpi
          ikon={TriangleAlert}
          warna="bg-status-bahaya-bg text-status-bahaya-fg"
          label="Melewati batas waktu"
          nilai={`${kpi.lewatBatas} aduan`}
          ket="Target sudah lewat dan belum selesai"
        />
      </section>

      <section
        aria-label="Peringkat OPD"
        className="overflow-hidden rounded-card border border-border bg-card"
      >
        {!adaData ? (
          <EmptyState
            ikon={
              <TrendingUp
                className="h-6 w-6"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            }
            judul="Belum ada aduan yang didisposisikan"
            deskripsi={`Tidak ada aduan yang didisposisikan ke OPD pada periode ${labelPeriode.toLowerCase()}.`}
          />
        ) : (
          <div>
            <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
              <thead className={KELAS_KEPALA_TABEL}>
                <tr>
                  <KepalaSort kolom="peringkat" sort={sort} onSort={ubahSort}>
                    Peringkat
                  </KepalaSort>
                  <KepalaSort kolom="nama" sort={sort} onSort={ubahSort}>
                    OPD
                  </KepalaSort>
                  <KepalaSort kolom="ditangani" sort={sort} onSort={ubahSort}>
                    Aduan ditangani
                  </KepalaSort>
                  <KepalaSort kolom="rataRespons" sort={sort} onSort={ubahSort}>
                    Rata-rata respons
                  </KepalaSort>
                  <KepalaSort kolom="persenLolos" sort={sort} onSort={ubahSort}>
                    Lolos verifikasi
                  </KepalaSort>
                  <KepalaSort
                    kolom="laporanUlang"
                    sort={sort}
                    onSort={ubahSort}
                  >
                    Laporan ulang
                  </KepalaSort>
                  <KepalaSort kolom="kepuasan" sort={sort} onSort={ubahSort}>
                    Kepuasan warga
                  </KepalaSort>
                  <KepalaSort kolom="lewatBatas" sort={sort} onSort={ubahSort}>
                    Lewat batas waktu
                  </KepalaSort>
                  <th
                    scope="col"
                    className="px-4 py-3 font-semibold print:hidden"
                  >
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {baris.map((b, i) => (
                  <tr
                    key={b.opdId}
                    {...klikBaris(`/admin/aduan?opd=${b.opdId}`)}
                    className={cn(KELAS_BARIS, "cursor-pointer")}
                    style={gayaBarisMasuk(i)}
                  >
                    <td className="px-3 py-3 tabular-nums text-fg-muted-strong">
                      {b.peringkat ?? <span className="text-fg-muted" title="Belum cukup data">–</span>}
                    </td>
                    <td className="px-3 py-3">
                      <span className="flex items-center gap-3">
                        <LencanaOpd singkatan={b.singkatan} />
                        <span className="whitespace-nowrap font-medium text-fg">
                          {b.nama}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-3 tabular-nums">{b.ditangani}</td>
                    <td className="px-3 py-3 tabular-nums">
                      {hari(b.rataRespons)}
                    </td>
                    <td className="px-3 py-3">
                      {b.persenLolos === null ? (
                        <span className="text-fg-muted">–</span>
                      ) : (
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-0.5 text-[12.5px] font-semibold tabular-nums",
                            kelasLolos(b.persenLolos),
                          )}
                        >
                          {b.persenLolos}%
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {b.laporanUlang}
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {b.kepuasan === null ? (
                        <span className="text-fg-muted">–</span>
                      ) : (
                        <span>
                          <span className="text-accent-gold" aria-hidden="true">
                            ★
                          </span>{" "}
                          {ANGKA_1.format(b.kepuasan)}
                        </span>
                      )}
                    </td>
                    <td
                      className={cn(
                        "px-3 py-3 tabular-nums",
                        b.lewatBatas > 0 &&
                          "font-semibold text-status-bahaya-fg",
                      )}
                    >
                      {b.lewatBatas}
                    </td>
                    <td className="px-3 py-3 print:hidden">
                      <Link
                        href={`/admin/aduan?opd=${b.opdId}`}
                        className="inline-block rounded-control px-2 py-1 font-semibold text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.96]"
                        aria-label={`Lihat aduan ${b.nama}`}
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.3fr_1fr]">
        <section className="rounded-card border border-border bg-card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-fg">
              Tren waktu respons per OPD (6 bulan)
            </h2>
            <div className="w-48 print:hidden">
              <Select
                value={opdTren}
                onValueChange={setOpdTren}
                placeholder="Semua OPD"
                options={[
                  { value: "", label: "Semua OPD" },
                  ...opd.map((o) => ({ value: o.id, label: o.nama })),
                ]}
              />
            </div>
          </div>
          <GrafikTren tren={data.tren} opd={opd} hanya={opdTren} />
        </section>

        <section className="rounded-card border border-border bg-card p-5">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-fg">
              Laporan ulang
            </h2>
            <span className="text-[12.5px] text-fg-muted">
              Warga melapor lagi setelah Selesai
            </span>
          </div>
          {laporanUlang.length === 0 ? (
            <p className="py-10 text-center text-[14px] text-fg-muted">
              Tidak ada laporan ulang pada periode ini.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {laporanUlang.map((f) => {
                const jeda = f.hariSetelahSelesai;
                return (
                  <li key={f.aduanId}>
                    <Link
                      href={`/admin/aduan/${f.aduanId}`}
                      className="-mx-2 flex items-center gap-3 rounded-control px-2 py-3 transition-colors hover:bg-subtle"
                    >
                      <LencanaOpd singkatan={f.opd.singkatan} ukuran="sm" />
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold text-fg">
                          {f.kategoriNama}
                          {f.alamat ? ` · ${f.alamat}` : ""}
                        </span>
                        <span className="block truncate text-[12.5px] text-fg-muted">
                          {f.opd.nama} · {f.kode}
                          {jeda !== null
                            ? ` · dilaporkan lagi ${jeda} hari setelah selesai`
                            : " · dilaporkan lagi"}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function KartuKpi({
  ikon: Ikon,
  warna,
  label,
  nilai,
  ket,
}: {
  ikon: React.ComponentType<{
    className?: string;
    strokeWidth?: number;
    "aria-hidden"?: boolean;
  }>;
  warna: string;
  label: string;
  nilai: string;
  ket: string;
}) {
  return (
    <div className="rounded-card border border-border bg-card p-5">
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "inline-flex h-8 w-8 items-center justify-center rounded-control",
            warna,
          )}
        >
          <Ikon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
        </span>
        <span className="text-[13.5px] text-fg-muted-strong">{label}</span>
      </div>
      <p className="mt-3 text-[28px] font-bold leading-tight tracking-tight text-fg tabular-nums">
        {nilai}
      </p>
      <p className="mt-1.5 text-[12.5px] text-fg-muted">{ket}</p>
    </div>
  );
}

function KepalaSort({
  kolom,
  sort,
  onSort,
  children,
}: {
  kolom: KolomSort;
  sort: { kolom: KolomSort; arah: "asc" | "desc" };
  onSort: (k: KolomSort) => void;
  children: React.ReactNode;
}) {
  return <KepalaUrut label={children} kolom={kolom} urut={{ kolom: sort.kolom, arah: sort.arah === "asc" ? "naik" : "turun" }} onUrut={onSort} />;
}

/** Grafik garis SVG sederhana: rata-rata hari respons per bulan per OPD. */
function GrafikTren({
  tren,
  opd,
  hanya,
}: {
  tren: KinerjaAdmin["tren"];
  opd: OpdRingkas[];
  hanya: string;
}) {
  const bulan = tren.bulan;

  const seri = React.useMemo(() => {
    const peta = new Map(tren.perOpd.map((t) => [t.opdId, t.titik]));
    const ada = opd
      .filter((o) => (!hanya || o.id === hanya) && peta.get(o.id)?.some((v) => v !== null))
      .map((o) => {
        const nilai = peta.get(o.id)!;
        const terisi = nilai.filter((v): v is number => v !== null);
        return {
          opd: o,
          nilai,
          rata: terisi.reduce((s, v) => s + v, 0) / terisi.length,
        };
      })
      .sort((a, b) => a.rata - b.rata);
    return ada.map((s, i) => ({
      ...s,
      warna:
        ada.length > 1 && i === ada.length - 1
          ? WARNA_TERBURUK
          : WARNA_GARIS[i % WARNA_GARIS.length],
      putus: ada.length > 1 && i === ada.length - 1,
    }));
  }, [opd, tren, hanya]);

  if (seri.length === 0) {
    return (
      <p className="py-16 text-center text-[14px] text-fg-muted">
        Belum ada data waktu respons 6 bulan terakhir.
      </p>
    );
  }

  const maks = Math.max(
    1,
    Math.ceil(
      Math.max(
        ...seri.flatMap((s) => s.nilai.filter((v): v is number => v !== null)),
      ),
    ),
  );
  const L = 600;
  const T = 220;
  const kiri = 36;
  const bawah = 24;
  const x = (i: number) => kiri + (i * (L - kiri - 8)) / (bulan.length - 1);
  const y = (v: number) => 8 + (1 - v / maks) * (T - bawah - 8);
  const garisBantu = Array.from(
    { length: Math.min(maks, 4) + 1 },
    (_, i) => (maks * i) / Math.min(maks, 4),
  );

  return (
    <figure>
      {/* Di HP grafik tidak diperkecil sampai tak terbaca: lebar minimum + geser horizontal. */}
      <div className="overflow-x-auto overscroll-x-contain">
      <svg
        viewBox={`0 0 ${L} ${T}`}
        className="h-auto w-full min-w-[540px]"
        role="img"
        aria-label="Grafik tren waktu respons per OPD"
      >
        {garisBantu.map((v) => (
          <g key={v}>
            <line
              x1={kiri}
              x2={L - 8}
              y1={y(v)}
              y2={y(v)}
              className="stroke-border"
              strokeWidth={1}
            />
            <text
              x={kiri - 8}
              y={y(v) + 4}
              textAnchor="end"
              className="fill-fg-muted text-[10px]"
            >
              {ANGKA_1.format(v).replace(",0", "")} h
            </text>
          </g>
        ))}
        {bulan.map((b, i) => (
          <text
            key={b}
            x={x(i)}
            y={T - 6}
            textAnchor="middle"
            className="fill-fg-muted text-[10px]"
          >
            {BULAN.format(new Date(`${b}-01T00:00:00Z`))}
          </text>
        ))}
        {seri.map((s) => {
          // Putus garis di bulan tanpa data agar tidak mengarang nilai.
          const segmen: string[] = [];
          let jalur = "";
          s.nilai.forEach((v, i) => {
            if (v === null) {
              if (jalur) segmen.push(jalur);
              jalur = "";
            } else jalur += `${jalur ? "L" : "M"}${x(i)},${y(v)}`;
          });
          if (jalur) segmen.push(jalur);
          return (
            <g key={s.opd.id}>
              {segmen.map((d) => (
                <path
                  key={d}
                  d={d}
                  fill="none"
                  stroke={s.warna}
                  strokeWidth={2}
                  strokeDasharray={s.putus ? "6 4" : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {s.nilai.map((v, i) =>
                v === null ? null : (
                  <circle key={i} cx={x(i)} cy={y(v)} r={2.5} fill={s.warna}>
                    <title>{`${s.opd.singkatan} · ${BULAN.format(new Date(`${bulan[i]}-01T00:00:00Z`))}: ${ANGKA_1.format(v)} hari`}</title>
                  </circle>
                ),
              )}
            </g>
          );
        })}
      </svg>
      </div>
      <figcaption className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-fg-muted-strong">
        {seri.map((s) => (
          <span key={s.opd.id} className="inline-flex items-center gap-1.5">
            <svg width="16" height="4" aria-hidden="true">
              <line
                x1="0"
                x2="16"
                y1="2"
                y2="2"
                stroke={s.warna}
                strokeWidth="2.5"
                strokeDasharray={s.putus ? "4 3" : undefined}
              />
            </svg>
            {s.opd.singkatan}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
