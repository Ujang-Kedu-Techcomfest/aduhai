import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, MapPin, Search } from "lucide-react";
import {
  getBerandaPublik,
  listPeringkatWilayah,
  type BerandaPublik,
  type PeringkatWilayah,
} from "@/server/dal/statistik";
import { Skeleton } from "@/components/ui";
import { AjakanMasuk, DaftarAduanTerbaru, HeroBeranda, PemeriksaanBukti } from "@/components/warga";

function formatResponsBeranda(jam: number | null): string {
  if (jam === null) return "—";
  if (jam < 24) return `${jam.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam`;
  return `${(jam / 24).toLocaleString("id-ID", { maximumFractionDigits: 1 })} hari`;
}

async function BagianDataBerandaPublik() {
  let beranda: BerandaPublik | null = null;
  let wilayah: PeringkatWilayah[] = [];
  let gagalMuat = false;

  try {
    const [b, w] = await Promise.all([
      getBerandaPublik({ terbaru: 6 }),
      listPeringkatWilayah({ limit: 4 }),
    ]);
    beranda = b;
    wilayah = w;
  } catch (e) {
    console.error("Gagal memuat ringkasan beranda publik", e);
    gagalMuat = true;
  }

  const ringkasan = [
    {
      label: "Aduan Tuntas",
      nilai: beranda ? beranda.tuntas.toLocaleString("id-ID") : "—",
      ket: "Selesai & terverifikasi",
    },
    {
      label: "Selesai Terverifikasi",
      nilai:
        beranda && beranda.persenTerverifikasi !== null
          ? `${beranda.persenTerverifikasi.toLocaleString("id-ID")}%`
          : "—",
      ket: "Dari aduan pernah selesai",
    },
    {
      label: "Rata-rata Respons",
      nilai: beranda ? formatResponsBeranda(beranda.responsJam) : "—",
      ket: "Disposisi ke penerimaan dinas",
    },
    {
      label: "Klaster Titik Rawan",
      nilai: beranda ? beranda.titikRawan.toLocaleString("id-ID") : "—",
      ket: "≥ 3 aduan sejenis / 50 m",
    },
  ];

  const maksWilayah = wilayah.length > 0 ? Math.max(...wilayah.map((w) => w.jumlah), 1) : 1;

  return (
    <>
      {/* Pencarian Kode Laporan + Ringkasan Data Publik */}
      <section aria-label="Lacak aduan dan ringkasan data publik" className="bg-page pb-10 pt-6">
        <div className="wadah space-y-6">
          <div className="rounded-large border border-border bg-card p-5 shadow-card sm:p-6">
            <div className="grid gap-5 lg:grid-cols-[1.15fr_1.45fr] lg:items-center">
              <div>
                <h2 className="text-[20px] font-bold tracking-tight text-fg sm:text-[22px]">
                  Lacak kode laporan atau alamat
                </h2>
                <p className="mt-1 text-[14px] text-fg-muted-strong">
                  Masukkan kode aduan (<code className="font-mono text-[13px] text-fg">ADH-...</code>), kode laporan (
                  <code className="font-mono text-[13px] text-fg">ADU-...</code>), atau nama jalan di Kota Semarang.
                </p>
              </div>
              <form action="/aduan" method="get" className="flex flex-col gap-2.5 sm:flex-row">
                <label htmlFor="beranda-cari-aduan" className="sr-only">
                  Cari kode laporan atau alamat
                </label>
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="beranda-cari-aduan"
                    name="q"
                    type="search"
                    placeholder="Contoh: ADH-000001 atau Jl. Pandanaran"
                    className="h-11 w-full rounded-control border border-border-control bg-page pl-10 pr-3.5 text-[14.5px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-5 text-[14.5px] font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
                >
                  <span>Cari Aduan</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[18px] font-bold tracking-tight text-fg sm:text-[20px]">
                Ringkasan Data Publik
              </h2>
              <Link
                href="/statistik"
                className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-brand hover:underline"
              >
                <span>Lihat statistik &amp; transparansi</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {gagalMuat ? (
              <div
                role="alert"
                className="rounded-card border border-status-bahaya-fg/30 bg-status-bahaya-bg px-5 py-4 text-[14px] text-status-bahaya-fg"
              >
                Ringkasan statistik publik tidak dapat dimuat saat ini.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {ringkasan.map((r) => (
                  <article
                    key={r.label}
                    className="rounded-card border border-border bg-card p-4 shadow-2xs sm:p-5"
                  >
                    <p className="text-[13px] font-medium text-fg-muted-strong">{r.label}</p>
                    <p className="mt-2 text-[26px] font-bold tracking-tight text-fg tabular-nums sm:text-[30px]">
                      {r.nilai}
                    </p>
                    <p className="mt-1 text-[12px] text-fg-muted">{r.ket}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Aduan Terbaru dengan tautan langsung ke detail publik `/aduan/[kode]` */}
      <DaftarAduanTerbaru
        aduan={beranda ? beranda.terbaru : null}
        tautanSemua="/aduan"
        denganTautanDetail
        awalanDetail="/aduan"
      />

      {/* Transparansi Wilayah (4 kecamatan teraktif) */}
      <section aria-label="Transparansi wilayah" className="bg-page pb-16">
        <div className="wadah">
          <div className="rounded-large border border-border bg-card p-5 shadow-card sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[20px] font-bold tracking-tight text-fg sm:text-[22px]">
                  Transparansi Wilayah (12 Bulan Terakhir)
                </h2>
                <p className="mt-1 text-[14px] text-fg-muted-strong">
                  Kecamatan dengan jumlah laporan tertinggi dan kategori kerusakan paling dominan.
                </p>
              </div>
              <Link
                href="/peta"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 self-start rounded-control border border-border bg-page px-4 text-[13.5px] font-semibold text-brand transition-colors hover:border-selection-border hover:bg-subtle sm:self-auto"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>Buka Peta Sebaran</span>
              </Link>
            </div>

            {wilayah.length === 0 ? (
              <p className="mt-4 rounded-card border border-border bg-subtle p-4 text-[14px] text-fg-muted-strong">
                Belum ada ringkasan kecamatan dalam 12 bulan terakhir.
              </p>
            ) : (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {wilayah.map((w) => {
                  const persen = Math.max(8, Math.round((w.jumlah / maksWilayah) * 100));
                  return (
                    <div
                      key={w.kecamatanNama}
                      className="space-y-2 rounded-card border border-border bg-page p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[15px] font-semibold text-fg">{w.kecamatanNama}</p>
                          <p className="text-[12.5px] text-fg-muted-strong">
                            Dominan: {w.kategoriNama}
                          </p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="text-[14px] font-semibold text-fg">{w.jumlah} aduan</p>
                          <p className="text-[12px] text-fg-muted">{w.aktif} diproses</p>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle" aria-hidden="true">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${persen}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function KerangkaBerandaPublik() {
  return (
    <section className="relative bg-page pb-16 pt-6" aria-busy="true" aria-label="Memuat data beranda publik">
      <div className="wadah space-y-6">
        <Skeleton className="h-24 rounded-large" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-card" />
          ))}
        </div>
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 rounded-card" />
          ))}
        </div>
      </div>
    </section>
  );
}

export default function BerandaTamu() {
  return (
    <>
      <HeroBeranda mode="publik" />
      <Suspense fallback={<KerangkaBerandaPublik />}>
        <BagianDataBerandaPublik />
      </Suspense>
      <PemeriksaanBukti />
      <AjakanMasuk />
    </>
  );
}
