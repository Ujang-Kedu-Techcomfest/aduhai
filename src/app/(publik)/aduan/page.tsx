import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, ChevronDown, MapPin, Search } from "lucide-react";
import { STATUS_ADUAN, type StatusAduan } from "@/domain/status";
import { STATUS_TAMPILAN } from "@/lib/status-tampilan";
import { normalisasiUrut } from "@/domain/publik";
import {
  cariAduanPublik,
  listFilterPublik,
  type HasilCari,
  type OpsiFilterPublik,
} from "@/server/dal/publik";
import { EmptyState, Skeleton } from "@/components/ui";
import { KartuAduan } from "@/components/warga";
import { HeaderHalaman, TombolHeader } from "@/components/publik/header-halaman";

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

const OPSI_URUT = [
  { value: "terbaru", label: "Terbaru" },
  { value: "prioritas", label: "Prioritas tertinggi" },
  { value: "pelapor", label: "Pelapor terbanyak" },
] as const;

const KELAS_KONTROL =
  "h-10 w-full rounded-control border border-border-control bg-card text-sm text-fg shadow-2xs transition-[border-color,box-shadow] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";

/** Dropdown bawaan (form GET tetap jalan tanpa JavaScript) dengan tampilan seragam halaman Peta. */
function PilihanFilter({
  id,
  name,
  label,
  nilai,
  children,
}: {
  id: string;
  name: string;
  label: string;
  nilai: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select id={id} name={name} defaultValue={nilai} className={`${KELAS_KONTROL} cursor-pointer appearance-none pl-3 pr-9`}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
    </div>
  );
}

function buatHrefHalaman(
  params: {
    q: string;
    status: string;
    kategori: string;
    kecamatan: string;
    urut: string;
  },
  halaman: number,
): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.status) sp.set("status", params.status);
  if (params.kategori) sp.set("kategori", params.kategori);
  if (params.kecamatan) sp.set("kecamatan", params.kecamatan);
  if (params.urut && params.urut !== "terbaru") sp.set("urut", params.urut);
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
    urut?: string;
    halaman?: string;
  }>;
}) {
  await connection();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" ? sp.status.trim() : "";
  const kategori = typeof sp.kategori === "string" ? sp.kategori.trim() : "";
  const kecamatan = typeof sp.kecamatan === "string" ? sp.kecamatan.trim() : "";
  const urut = normalisasiUrut(sp.urut);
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
        urut,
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
  const adaFilter = Boolean(q || status || kategori || kecamatan || urut !== "terbaru");

  return (
    <>
    <HeaderHalaman
      eyebrow="Peta & aduan"
      judul="Cari & daftar aduan publik"
      deskripsi="Lacak progres aduan dari laporan awal hingga bukti perbaikan di Kota Semarang."
      meta={`${hasil.total.toLocaleString("id-ID")} aduan publik tercatat`}
      aksi={
        <>
          <TombolHeader href="/peta" varian="garis">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Lihat di peta
          </TombolHeader>
          <TombolHeader href="/masuk">Masuk untuk melapor</TombolHeader>
        </>
      }
    />
    <div className="wadah space-y-6 py-8 sm:py-10 text-fg">

      {/* Form Filter & Pencarian Server */}
      <form
        action="/aduan"
        method="get"
        className="space-y-3.5 rounded-large border border-border bg-card p-4 shadow-card sm:p-5"
      >
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-12">
          <div className="relative col-span-2 lg:col-span-4">
            <label htmlFor="cari-q" className="sr-only">
              Kode aduan atau alamat
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
            <input
              id="cari-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Cari kode (ADH-...) atau alamat..."
              className={`${KELAS_KONTROL} pl-9 pr-3 placeholder:text-fg-muted`}
            />
          </div>
          <div className="lg:col-span-2">
            <PilihanFilter id="cari-status" name="status" label="Status" nilai={status}>
              <option value="">Semua Status</option>
              {OPSI_STATUS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </PilihanFilter>
          </div>
          <div className="lg:col-span-2">
            <PilihanFilter id="cari-kategori" name="kategori" label="Kategori" nilai={kategori}>
              <option value="">Semua Kategori</option>
              {filterOpsi.kategori.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </PilihanFilter>
          </div>
          <div className="lg:col-span-2">
            <PilihanFilter id="cari-kecamatan" name="kecamatan" label="Kecamatan" nilai={kecamatan}>
              <option value="">Semua Kecamatan</option>
              {filterOpsi.kecamatan.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama}
                </option>
              ))}
            </PilihanFilter>
          </div>
          <div className="lg:col-span-2">
            <PilihanFilter id="cari-urut" name="urut" label="Urutkan" nilai={urut}>
              {OPSI_URUT.map((o) => (
                <option key={o.value} value={o.value}>
                  Urut: {o.label}
                </option>
              ))}
            </PilihanFilter>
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
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-5 text-sm font-semibold text-fg-inverse transition-[background-color,transform] hover:bg-brand-hover active:scale-[0.97]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Cari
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
                    href={buatHrefHalaman({ q, status, kategori, kecamatan, urut }, halamanAktif - 1)}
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
                    href={buatHrefHalaman({ q, status, kategori, kecamatan, urut }, halamanAktif + 1)}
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
    </>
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
    urut?: string;
    halaman?: string;
  }>;
}) {
  return (
    <Suspense fallback={<KerangkaDaftarAduanPublik />}>
      <KontenDaftarAduanPublik searchParams={searchParams} />
    </Suspense>
  );
}
