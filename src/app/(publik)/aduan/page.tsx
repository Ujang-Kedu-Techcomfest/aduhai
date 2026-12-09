import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, Lock, MapPin, Search } from "lucide-react";
import { STATUS_ADUAN, type StatusAduan } from "@/domain/status";
import { STATUS_TAMPILAN } from "@/lib/status-tampilan";
import {
  cariAduanPublik,
  listFilterPublik,
  type HasilCari,
  type OpsiFilterPublik,
} from "@/server/dal/publik";
import { EmptyState, Skeleton } from "@/components/ui";
import { KartuAduan } from "@/components/warga";

export const metadata: Metadata = {
  title: "Cari & Daftar Aduan Publik — ADUHAI",
  description:
    "Telusuri seluruh aduan infrastruktur publik berdasarkan kode laporan, alamat, status, kategori, atau kecamatan di Kota Semarang.",
};

const UKURAN_HALAMAN = 12;

const OPSI_STATUS = STATUS_ADUAN.filter((s) => s !== "ditolak").map((s) => ({
  value: s,
  label:
    s === "menunggu_verifikasi"
      ? "Belum Terverifikasi"
      : STATUS_TAMPILAN[s as StatusAduan].label,
}));

function buatHrefHalaman(
  params: {
    q: string;
    status: string;
    kategori: string;
    kecamatan: string;
  },
  halaman: number,
): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.status) sp.set("status", params.status);
  if (params.kategori) sp.set("kategori", params.kategori);
  if (params.kecamatan) sp.set("kecamatan", params.kecamatan);
  if (halaman > 1) sp.set("halaman", String(halaman));
  const qs = sp.toString();
  return qs ? `/aduan?${qs}` : "/aduan";
}

async function KontenDaftarAduanPublik({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    kategori?: string;
    kecamatan?: string;
    halaman?: string;
  }>;
}) {
  await connection();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" ? sp.status.trim() : "";
  const kategori = typeof sp.kategori === "string" ? sp.kategori.trim() : "";
  const kecamatan = typeof sp.kecamatan === "string" ? sp.kecamatan.trim() : "";
  const halamanMentah = Number(sp.halaman ?? "1");
  const halaman =
    Number.isFinite(halamanMentah) && halamanMentah >= 1
      ? Math.trunc(halamanMentah)
      : 1;

  let filterOpsi: OpsiFilterPublik = { kategori: [], kecamatan: [] };
  let hasil: HasilCari = { item: [], total: 0 };
  let gagalMuat = false;

  try {
    const [opsi, cari] = await Promise.all([
      listFilterPublik(),
      cariAduanPublik({
        cari: q || null,
        status: status || null,
        kategoriId: kategori || null,
        kecamatanId: kecamatan || null,
        halaman,
        ukuran: UKURAN_HALAMAN,
      }),
    ]);
    filterOpsi = opsi;
    hasil = cari;
  } catch (e) {
    console.error("[aduan-publik] gagal memuat daftar pencarian aduan", e);
    gagalMuat = true;
  }

  const totalHalaman = Math.max(1, Math.ceil(hasil.total / UKURAN_HALAMAN));
  const halamanAktif = Math.min(halaman, totalHalaman);
  const adaFilter = Boolean(q || status || kategori || kecamatan);

  return (
    <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
      {/* Banner Akses Tamu */}
      <section
        aria-label="Informasi akses tamu"
        className="flex flex-col gap-4 rounded-card border border-oranye/45 bg-attention-bg px-4 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-6"
      >
        <div className="flex items-start gap-3.5 sm:items-center">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-white/80 text-fg ring-1 ring-black/10">
            <Lock className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-semibold text-fg">
              Akses Tamu (hanya baca)
            </h2>
            <p className="text-sm sm:text-[15px] text-fg/90">
              Cari status penanganan aduan publik dengan kode atau wilayah. Masuk untuk mengirim atau mendukung laporan.
            </p>
          </div>
        </div>

        <Link
          href="/masuk"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-control bg-oranye px-5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-oranye-strong"
        >
          Masuk untuk Melapor
        </Link>
      </section>

      {/* Judul + Navigasi Peta */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-[28px] sm:text-[36px] font-bold tracking-tight text-fg leading-tight">
            Cari &amp; Daftar Aduan Publik
          </h1>
          <p className="text-sm sm:text-[17px] text-fg-muted-strong">
            Lacak progres aduan dari laporan awal hingga bukti perbaikan di Kota Semarang.
          </p>
        </div>

        <Link
          href="/peta"
          className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-control border border-border bg-card px-4 text-sm font-semibold text-brand transition-colors hover:border-selection-border hover:bg-subtle sm:self-auto"
        >
          <MapPin className="h-4 w-4" aria-hidden="true" />
          <span>Lihat di Peta</span>
        </Link>
      </div>

      {/* Form Filter & Pencarian Server */}
      <form
        action="/aduan"
        method="get"
        className="rounded-large border border-border bg-card p-4 sm:p-5 shadow-card space-y-4"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="cari-q" className="mb-1.5 block text-xs font-semibold text-fg-muted-strong">
              Kode aduan atau alamat
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                aria-hidden="true"
              />
              <input
                id="cari-q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Contoh: ADH-000001 atau Jl. Pandanaran"
                className="h-10 w-full rounded-control border border-border-control bg-page pl-9 pr-3 text-sm text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="cari-status" className="mb-1.5 block text-xs font-semibold text-fg-muted-strong">
              Status
            </label>
            <select
              id="cari-status"
              name="status"
              defaultValue={status}
              className="h-10 w-full rounded-control border border-border-control bg-page px-3 text-sm text-fg focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            >
              <option value="">Semua Status</option>
              {OPSI_STATUS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="cari-kategori" className="mb-1.5 block text-xs font-semibold text-fg-muted-strong">
              Kategori
            </label>
            <select
              id="cari-kategori"
              name="kategori"
              defaultValue={kategori}
              className="h-10 w-full rounded-control border border-border-control bg-page px-3 text-sm text-fg focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            >
              <option value="">Semua Kategori</option>
              {filterOpsi.kategori.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="cari-kecamatan" className="mb-1.5 block text-xs font-semibold text-fg-muted-strong">
              Kecamatan
            </label>
            <select
              id="cari-kecamatan"
              name="kecamatan"
              defaultValue={kecamatan}
              className="h-10 w-full rounded-control border border-border-control bg-page px-3 text-sm text-fg focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            >
              <option value="">Semua Kecamatan</option>
              {filterOpsi.kecamatan.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <p className="text-xs text-fg-muted-strong tabular-nums">
            Menampilkan{" "}
            <span className="font-semibold text-fg">{hasil.item.length}</span> dari{" "}
            <span className="font-semibold text-fg">{hasil.total.toLocaleString("id-ID")}</span> aduan publik
          </p>
          <div className="flex items-center gap-2">
            {adaFilter && (
              <Link
                href="/aduan"
                className="inline-flex h-10 items-center rounded-control border border-border bg-page px-3.5 text-sm font-medium text-fg-muted-strong hover:bg-subtle hover:text-fg"
              >
                Reset
              </Link>
            )}
            <button
              type="submit"
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-control bg-brand px-5 text-sm font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
            >
              Terapkan Filter
            </button>
          </div>
        </div>
      </form>

      {/* Hasil */}
      {gagalMuat ? (
        <div
          role="alert"
          className="rounded-card border border-status-bahaya-fg/30 bg-status-bahaya-bg px-5 py-4 text-sm text-status-bahaya-fg"
        >
          Daftar aduan publik tidak dapat dimuat saat ini. Muat ulang halaman beberapa saat lagi.
        </div>
      ) : hasil.item.length === 0 ? (
        <EmptyState
          ikon={<Search className="h-6 w-6" aria-hidden="true" />}
          judul="Aduan tidak ditemukan"
          deskripsi="Pastikan kode aduan (ADH-...) atau kata kunci alamat minimal 3 karakter sudah benar, atau ubah filter di atas."
          aksi={
            adaFilter ? (
              <Link
                href="/aduan"
                className="inline-flex h-10 items-center rounded-control bg-brand px-4 text-sm font-semibold text-fg-inverse hover:bg-brand-hover"
              >
                Tampilkan Semua Aduan
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {hasil.item.map((a) => (
              <li key={a.kode}>
                <KartuAduan
                  kode={a.kode}
                  kategori={a.kategoriNama}
                  status={a.status}
                  dibuatPada={a.dibuatPada}
                  alamat={a.alamat}
                  deskripsi={a.deskripsi ?? undefined}
                  href={`/aduan/${encodeURIComponent(a.kode)}`}
                />
              </li>
            ))}
          </ul>

          {totalHalaman > 1 && (
            <nav
              aria-label="Navigasi halaman aduan publik"
              className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-card px-4 py-3 text-sm"
            >
              <span className="text-fg-muted-strong tabular-nums">
                Halaman <strong className="text-fg">{halamanAktif}</strong> dari{" "}
                <strong className="text-fg">{totalHalaman}</strong>
              </span>
              <div className="flex items-center gap-2">
                {halamanAktif > 1 ? (
                  <Link
                    href={buatHrefHalaman({ q, status, kategori, kecamatan }, halamanAktif - 1)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-page px-3 font-medium text-fg hover:bg-subtle"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </Link>
                ) : (
                  <span className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border/60 bg-subtle px-3 font-medium text-fg-muted opacity-60">
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </span>
                )}

                {halamanAktif < totalHalaman ? (
                  <Link
                    href={buatHrefHalaman({ q, status, kategori, kecamatan }, halamanAktif + 1)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-page px-3 font-medium text-fg hover:bg-subtle"
                  >
                    <span>Berikutnya</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <span className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border/60 bg-subtle px-3 font-medium text-fg-muted opacity-60">
                    <span>Berikutnya</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                )}
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

function KerangkaDaftarAduanPublik() {
  return (
    <div className="wadah space-y-6 py-8" aria-busy="true" aria-label="Memuat daftar aduan publik">
      <Skeleton className="h-20 rounded-card" />
      <Skeleton className="h-36 rounded-large" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-52 rounded-card" />
        ))}
      </div>
    </div>
  );
}

export default function HalamanDaftarAduanPublik({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    kategori?: string;
    kecamatan?: string;
    halaman?: string;
  }>;
}) {
  return (
    <Suspense fallback={<KerangkaDaftarAduanPublik />}>
      <KontenDaftarAduanPublik searchParams={searchParams} />
    </Suspense>
  );
}
