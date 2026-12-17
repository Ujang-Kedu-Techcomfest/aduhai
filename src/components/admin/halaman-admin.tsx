import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Pembungkus isi halaman admin: jarak antarblok 24px dan animasi masuk bertahap (60ms per blok).
 * Blok atas diberi z-index lebih tinggi agar dropdown/popover tidak tertutup blok di bawahnya.
 * Padding luar sudah diberikan shell (`<main>`), jadi halaman tidak menambah padding sendiri.
 */
export const KELAS_HALAMAN_ADMIN =
  "flex w-full flex-col gap-6 [&>*]:relative [&>*]:animate-[aduhai-muncul_420ms_var(--ease-out)_both] " +
  "[&>*:nth-child(1)]:z-[6] [&>*:nth-child(2)]:z-[5] [&>*:nth-child(3)]:z-[4] [&>*:nth-child(4)]:z-[3] [&>*:nth-child(5)]:z-[2] [&>*:nth-child(6)]:z-[1] " +
  "[&>*:nth-child(2)]:[animation-delay:60ms] [&>*:nth-child(3)]:[animation-delay:120ms] [&>*:nth-child(4)]:[animation-delay:180ms] " +
  "[&>*:nth-child(5)]:[animation-delay:240ms] [&>*:nth-child(6)]:[animation-delay:300ms]";

export function HalamanAdmin({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn(KELAS_HALAMAN_ADMIN, className)}>{children}</div>;
}

/**
 * Kepala halaman seragam untuk semua halaman admin: tautan kembali (opsional), judul 28px,
 * deskripsi 15px, slot gambar di kiri (logo OPD / avatar), dan aksi di kanan.
 */
export function KepalaHalaman({
  judul,
  deskripsi,
  aksi,
  children,
  sebelumJudul,
  kembali,
  depan,
}: {
  judul: React.ReactNode;
  deskripsi?: React.ReactNode;
  aksi?: React.ReactNode;
  children?: React.ReactNode;
  sebelumJudul?: React.ReactNode;
  kembali?: { href: string; label: string };
  depan?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-1">
      {kembali && (
        <Link
          href={kembali.href}
          className="group inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-fg-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4 transition-transform duration-[var(--duration-cepat)] group-hover:-translate-x-0.5" strokeWidth={2} aria-hidden="true" />
          {kembali.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          {depan && <div className="shrink-0">{depan}</div>}
          <div className="min-w-0">
            {sebelumJudul}
            <h1 className="text-[24px] font-bold leading-tight tracking-tight text-fg sm:text-[28px]">{judul}</h1>
            {deskripsi && <p className="mt-1.5 text-[14px] text-fg-muted-strong sm:text-[15px]">{deskripsi}</p>}
            {children}
          </div>
        </div>
        {aksi && <div className="flex flex-wrap items-center gap-3">{aksi}</div>}
      </div>
    </header>
  );
}

/** Kelas tombol sekunder di kepala halaman (Unduh, Periode, dsb.), dengan efek tekan. */
export const KELAS_TOMBOL_SEKUNDER =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-[14px] font-medium text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.97]";

/** Kelas tombol utama (navy), dengan efek tekan. */
export const KELAS_TOMBOL_UTAMA =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-4 text-[14px] font-medium text-fg-inverse transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-brand-hover active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60";

/** Kartu tabel/daftar dengan tepi & sudut seragam. */
export const KELAS_KARTU = "overflow-hidden rounded-card border border-border bg-card";

/** Baris tabel dengan hover lembut dan animasi masuk berurutan (maks 10 baris pertama). */
export function gayaBarisMasuk(i: number): React.CSSProperties {
  return { animationDelay: `${Math.min(i, 10) * 25}ms` };
}
export const KELAS_BARIS = "transition-colors hover:bg-subtle/60 animate-[aduhai-muncul_320ms_var(--ease-out)_both]";

/* ---------- Tabel: tampil penuh tanpa geser samping, sorting seragam (konsep Daftar Aduan) ---------- */

/** Tabel selebar kartu: kolom mengikuti isi dan teks boleh turun baris, jadi tidak perlu geser kanan-kiri. */
export const KELAS_TABEL = "w-full min-w-[720px] border-collapse text-left text-[13px] lg:min-w-0";
/** Pembungkus tabel: di HP/tablet bisa digeser (tidak terpotong); di desktop tabel muat 100% tanpa geser. */
export const KELAS_WADAH_TABEL = "overflow-x-auto overscroll-x-contain lg:overflow-x-visible";
export const KELAS_KEPALA_TABEL = "border-b border-border bg-page text-[12.5px] text-fg-muted-strong";
export const KELAS_TH = "px-3 py-3 text-left font-semibold";
export const KELAS_TD = "px-3 py-3 align-middle";

export type ArahUrut = "naik" | "turun";
export type Urutan<K extends string> = { kolom: K; arah: ArahUrut };

/**
 * Status sorting tabel: klik kolom yang sama membalik arah; kolom baru mulai dari arah bawaannya
 * (angka/tanggal mulai dari terbesar, teks mulai A–Z), sama seperti Daftar Aduan.
 */
export function useUrutan<T, K extends string>(
  data: readonly T[],
  awal: NoInfer<Urutan<K | "no">>,
  kunci: Record<K, (x: T) => string | number | null | undefined>,
  mulaiTurun: readonly NoInfer<K>[] = [],
  /** Data lengkap sebelum disaring, agar nomor tidak berubah saat filter dipakai. */
  semua: readonly T[] = data,
) {
  const [urut, setUrut] = React.useState<Urutan<K | "no">>(awal);
  // Nomor tetap per baris (1, 2, 3, ...) mengikuti urutan data, ikut terbawa saat kolom lain diurutkan.
  const indeks = React.useMemo(() => new Map(semua.map((x, i) => [x, i + 1])), [semua]);
  const nomor = React.useCallback((x: T) => indeks.get(x) ?? 0, [indeks]);
  const ubah = React.useCallback(
    (k: K | "no") =>
      setUrut((u) =>
        u.kolom === k
          ? { kolom: k, arah: u.arah === "naik" ? "turun" : "naik" }
          : { kolom: k, arah: k !== "no" && (mulaiTurun as readonly string[]).includes(k) ? "turun" : "naik" },
      ),
    [mulaiTurun],
  );
  const terurut = React.useMemo(() => {
    const f = urut.kolom === "no" ? nomor : kunci[urut.kolom as K];
    return [...data].sort((x, y) => {
      const a = f(x);
      const b = f(y);
      if (a == null && b == null) return 0;
      if (a == null) return 1;
      if (b == null) return -1;
      const h = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "id", { numeric: true, sensitivity: "base" });
      return urut.arah === "naik" ? h : -h;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, urut, nomor]);
  /** Pasang urutan langsung (mis. dari dropdown Urutkan), bukan toggle kolom. */
  return { urut, ubah, atur: setUrut, terurut, nomor };
}

/** Kepala kolom yang bisa diurutkan: ikon ↕ abu, ↑/↓ biru saat aktif (sama dengan Daftar Aduan). */
export function KepalaUrut<K extends string>({
  label,
  kolom,
  urut,
  onUrut,
  className,
  rataKanan,
}: {
  label: React.ReactNode;
  kolom: K;
  urut: Urutan<K>;
  onUrut: (k: K) => void;
  className?: string;
  rataKanan?: boolean;
}) {
  const ini = urut.kolom === kolom;
  const Ikon = !ini ? ArrowUpDown : urut.arah === "naik" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={ini ? (urut.arah === "naik" ? "ascending" : "descending") : "none"} className={cn(KELAS_TH, rataKanan && "text-right", className)}>
      <button
        type="button"
        onClick={() => onUrut(kolom)}
        className={cn(
          "group inline-flex cursor-pointer items-center gap-1.5 text-left transition-colors hover:text-fg",
          rataKanan && "flex-row-reverse",
          ini ? "text-fg" : "text-fg-muted-strong",
        )}
      >
        {label}
        <Ikon className={cn("h-3.5 w-3.5 shrink-0", ini ? "text-brand" : "text-fg-muted group-hover:text-fg")} strokeWidth={2} aria-hidden="true" />
      </button>
    </th>
  );
}

/** Kepala kolom biasa (tidak bisa diurutkan), mis. Aksi. */
export function KepalaKolom({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <th scope="col" className={cn(KELAS_TH, className)}>
      {children}
    </th>
  );
}
