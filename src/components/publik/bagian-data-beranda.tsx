import Link from "next/link";
import { ArrowRight, CircleCheckBig, Clock3, MapPinned, Search, ShieldCheck, type LucideIcon } from "lucide-react";
import {
  getBerandaPublik,
  listPeringkatWilayah,
  type BerandaPublik,
  type PeringkatWilayah,
} from "@/server/dal/statistik";
import { Skeleton } from "@/components/ui";
import { DaftarAduanTerbaru } from "@/components/warga/daftar-aduan-terbaru";
import { JudulSeksi, TautanAksiSeksi } from "./judul-seksi";
import { Muncul } from "@/components/gerak/muncul";
import { AngkaNaik } from "@/components/gerak/angka-naik";
import { BarIsi } from "@/components/gerak/bar-isi";

/** Seksi data beranda bersama tamu & warga (lacak kode hanya untuk tamu). */
export async function BagianDataBeranda({ mode = "publik" }: { mode?: "publik" | "warga" }) {
  const warga = mode === "warga";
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

  const respons = beranda?.responsJam ?? null;
  const titikRawan = beranda ? beranda.titikRawan : null;
  const persenTerverifikasi = beranda?.persenTerverifikasi ?? null;
  const ringkasan: { label: string; nilai: number | null; desimal?: number; akhiran?: string; ket: string; bilah?: number | null; ikon: LucideIcon }[] = [
    { label: "Aduan tuntas", nilai: beranda ? beranda.tuntas : null, ket: "Selesai dan sudah terverifikasi", ikon: CircleCheckBig },
    {
      label: "Selesai terverifikasi",
      nilai: persenTerverifikasi,
      akhiran: "%",
      ket: "Dari aduan yang pernah dinyatakan selesai",
      bilah: persenTerverifikasi,
      ikon: ShieldCheck,
    },
    {
      label: "Rata-rata respons",
      nilai: respons === null ? null : respons < 24 ? respons : respons / 24,
      desimal: 1,
      akhiran: respons === null ? "" : respons < 24 ? " jam" : " hari",
      ket: "Dari disposisi sampai diterima dinas",
      ikon: Clock3,
    },
    {
      label: "Klaster titik rawan",
      nilai: titikRawan,
      ket: titikRawan === 0 ? "Belum ada titik rawan saat ini" : "≥ 3 aduan sejenis dalam radius 50 m",
      ikon: MapPinned,
    },
  ];

  const contohKode = (beranda?.terbaru ?? []).slice(0, 2).map((a) => a.kode);
  const maksWilayah = wilayah.length > 0 ? Math.max(...wilayah.map((w) => w.jumlah), 1) : 1;

  return (
    <>
      {/* Pencarian kode/alamat: kartu di bawah gelombang hero (tamu → /aduan, warga → semua laporan) */}
      <section aria-label="Lacak aduan" className="bg-page pt-8 sm:pt-10">
        <div className="wadah">
          <Muncul className="rounded-large border border-border bg-card p-5 shadow-card sm:p-6">
            <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr] lg:items-center">
              <div className="flex items-start gap-3.5">
                <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-card bg-brand/[0.07] text-brand sm:grid">
                  <Search className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                <h2 className="text-[19px] font-bold tracking-tight text-fg sm:text-[21px]">Lacak kode aduan atau alamat</h2>
                <p className="mt-1 text-[14px] text-fg-muted-strong">
                  Masukkan kode aduan (<code className="font-mono text-[13px] text-fg">ADH-...</code>) atau nama jalan di Kota Semarang.
                </p>
                {contohKode.length > 0 && (
                  <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-fg-muted">
                    Coba:
                    {contohKode.map((k) => (
                      <Link
                        key={k}
                        href={`${warga ? "/warga/semua-laporan" : "/aduan"}?q=${encodeURIComponent(k)}`}
                        className="rounded-full border border-border bg-page px-2.5 py-0.5 font-mono text-[12px] font-medium text-fg-muted-strong transition-colors duration-200 hover:border-brand/30 hover:bg-brand/[0.06] hover:text-brand"
                      >
                        {k}
                      </Link>
                    ))}
                  </p>
                )}
                </div>
              </div>
              <form action={warga ? "/warga/semua-laporan" : "/aduan"} method="get" className="flex flex-col gap-2.5 sm:flex-row">
                <label htmlFor="beranda-cari-aduan" className="sr-only">
                  Cari kode aduan atau alamat
                </label>
                <div className="group relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted transition-colors group-focus-within:text-brand"
                    aria-hidden="true"
                  />
                  <input
                    id="beranda-cari-aduan"
                    name="q"
                    type="search"
                    placeholder="Contoh: ADH-000001 atau Jl. Pandanaran"
                    className="h-11 w-full rounded-control border border-border-control bg-page pl-10 pr-3.5 text-[14.5px] text-fg transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-fg-muted focus:border-brand focus:bg-card focus:outline-none focus:ring-4 focus:ring-brand/10"
                  />
                </div>
                <button
                  type="submit"
                  className="group inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-5 text-[14.5px] font-semibold text-fg-inverse transition-[background-color,transform] duration-200 hover:bg-brand-hover active:scale-[0.97]"
                >
                  Cari aduan
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </button>
              </form>
            </div>
          </Muncul>
        </div>
      </section>


      {/* Ringkasan data publik */}
      <section aria-labelledby="judul-ringkasan" className="bg-page pt-14 sm:pt-20">
        <div className="wadah">
          <JudulSeksi
            id="judul-ringkasan"
            eyebrow="Data publik"
            judul="Ringkasan penanganan aduan"
            deskripsi="Dihitung langsung dari aduan yang tercatat, diperbarui setiap kali status berubah."
            aksi={warga ? undefined : <TautanAksiSeksi href="/statistik">Statistik lengkap</TautanAksiSeksi>}
          />
          {gagalMuat ? (
            <div
              role="alert"
              className="rounded-card border border-status-bahaya-fg/30 bg-status-bahaya-bg px-5 py-4 text-[14px] text-status-bahaya-fg"
            >
              Ringkasan statistik publik tidak dapat dimuat saat ini.
            </div>
          ) : (
            <Muncul className="overflow-hidden rounded-large border border-border bg-card shadow-2xs">
              <ul className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4">
                {ringkasan.map((r) => (
                  <li key={r.label} className="flex flex-col bg-card px-5 py-5 sm:px-7 sm:py-6">
                    <p className="flex items-center gap-2 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
                      <r.ikon className="h-4 w-4 shrink-0 text-brand/70" strokeWidth={2} aria-hidden="true" />
                      {r.label}
                    </p>
                    <p className="mt-3 text-[30px] font-bold leading-none tracking-tight text-brand tabular-nums sm:text-[40px]">
                      {r.nilai === null ? "—" : <AngkaNaik nilai={r.nilai} desimal={r.desimal} akhiran={r.akhiran} />}
                    </p>
                    {r.bilah != null && (
                      <span
                        className="mt-3.5 block h-1 w-full max-w-[160px] overflow-hidden rounded-full bg-subtle"
                        role="presentation"
                      >
                        <span className="block h-full rounded-full bg-status-sukses-fg" style={{ width: `${Math.min(100, Math.max(0, r.bilah))}%` }} />
                      </span>
                    )}
                    <p className="mt-auto pt-3 text-[13px] leading-snug text-fg-muted-strong">{r.ket}</p>
                  </li>
                ))}
              </ul>
            </Muncul>
          )}
        </div>
      </section>

      {/* Aduan terbaru dengan tautan langsung ke detail publik `/aduan/[kode]` */}
      <DaftarAduanTerbaru
        aduan={beranda ? beranda.terbaru : null}
        tautanSemua={warga ? "/warga/semua-laporan" : "/aduan"}
        denganTautanDetail
        awalanDetail={warga ? "/warga/aduan" : "/aduan"}
      />

      {/* Transparansi wilayah (4 kecamatan teraktif) */}
      <section aria-labelledby="judul-wilayah" className="bg-page pt-14 sm:pt-20">
        <div className="wadah">
          <JudulSeksi
            id="judul-wilayah"
            eyebrow="Transparansi wilayah"
            judul="Kecamatan paling banyak melapor"
            deskripsi="12 bulan terakhir, beserta kategori kerusakan yang paling sering muncul."
            aksi={<TautanAksiSeksi href={warga ? "/warga/peta" : "/peta"}>Buka peta sebaran</TautanAksiSeksi>}
          />
          {wilayah.length === 0 ? (
            <p className="rounded-card border border-border bg-card p-4 text-[14px] text-fg-muted-strong">
              Belum ada ringkasan kecamatan dalam 12 bulan terakhir.
            </p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              {wilayah.map((w, i) => {
                const persen = Math.max(8, Math.round((w.jumlah / maksWilayah) * 100));
                return (
                  <Muncul
                    as="li"
                    key={w.kecamatanNama}
                    tunda={i * 0.06}
                    className="space-y-3 rounded-card border border-border bg-card p-4 shadow-2xs transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-brand/20 hover:shadow-card sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-[13px] font-bold tabular-nums ${i === 0 ? "bg-brand text-fg-inverse" : "bg-subtle text-brand"}`}>
                          {i + 1}
                        </span>
                        <div>
                          <p className="text-[15px] font-semibold text-fg">{w.kecamatanNama}</p>
                          <p className="text-[12.5px] text-fg-muted-strong">Dominan: {w.kategoriNama}</p>
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-[15px] font-semibold text-fg">{w.jumlah} aduan</p>
                        <p className="text-[12px] text-fg-muted">{w.aktif} diproses</p>
                      </div>
                    </div>
                    <BarIsi persen={persen} tunda={0.1 + i * 0.06} />
                  </Muncul>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}

export function KerangkaBerandaPublik() {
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

