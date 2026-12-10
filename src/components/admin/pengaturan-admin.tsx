"use client";

import { GAYA_LOKASI } from "./lokasi-penting-peta";
import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Info,
  Lock,
  MapPin,
  Map as IkonPeta,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  hapusLokasiAksi,
  simpanPengaturanAksi,
  simpanPrefNotifikasiAksi,
  tambahKategoriAksi,
  tambahLokasiAksi,
  ubahKategoriAksi,
  ubahLokasiAksi,
} from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import {
  Button,
  EmptyState,
  FormField,
  Input,
  ModalKonfirmasi,
  Pagination,
  ResponsiveDialog,
  Select,
  useToast,
} from "@/components/ui";
import { AMBANG_AI, nilaiAmbangAi, tingkatAmbangAi } from "@/domain/ambang-ai";
import type {
  BagianPengaturan,
  InputLokasi,
  JenisLokasi,
  KategoriAdmin,
  KecamatanAdmin,
  LokasiPentingAdmin,
  PengaturanBerversi,
  PengaturanLengkap,
  PrefNotifikasi,
  TerakhirDiubah,
} from "@/server/dal/admin-kelola";
import { HalamanAdmin, KELAS_BARIS, KELAS_KARTU, KELAS_KEPALA_TABEL, KELAS_TABEL, KepalaHalaman, KepalaUrut, gayaBarisMasuk, useUrutan, KELAS_WADAH_TABEL } from "./halaman-admin";
import { PetaPengaturan, type TitikPeta, type WilayahPeta } from "./peta-pengaturan";

// MapLibre di modal Lokasi dimuat hanya saat modal dibuka.
const PetaPemilihTitik = dynamic(() => import("./peta-pemilih-titik").then((m) => m.PetaPemilihTitik), {
  ssr: false,
  loading: () => <div className="h-[240px] w-full animate-pulse rounded-control bg-subtle" />,
});

export type TabPengaturan = BagianPengaturan;
export type OpsiOpd = { id: string; singkatan: string; nama: string };
export type DataNotifikasi = { pref: PrefNotifikasi; email: string | null; hp: string | null };
type Terakhir = { nama: string; waktu: string } | undefined;

const MENU: { id: TabPengaturan; label: string; ket: string; ikon: typeof Tag; deskripsi: string }[] = [
  {
    id: "prioritas",
    label: "Prioritas & Batas Waktu",
    ket: "Bobot skor, tingkat, batas waktu",
    ikon: SlidersHorizontal,
    deskripsi: "Atur cara sistem menghitung skor prioritas dan batas waktu penanganan aduan.",
  },
  {
    id: "kategori",
    label: "Kategori Aduan",
    ket: "Jenis kerusakan & OPD default",
    ikon: Tag,
    deskripsi: "Atur kategori aduan, jenis kerusakan yang dikenali AI, dan OPD yang menanganinya.",
  },
  {
    id: "wilayah",
    label: "Wilayah",
    ket: "Kecamatan & OPD",
    ikon: IkonPeta,
    deskripsi: "Pantau cakupan kecamatan dan kelurahan oleh petugas OPD.",
  },
  {
    id: "lokasi",
    label: "Lokasi Penting",
    ket: "Sekolah, rumah sakit, jalan utama",
    ikon: MapPin,
    deskripsi: "Atur lokasi penting yang menaikkan skor prioritas aduan di sekitarnya.",
  },
  {
    id: "verifikasi",
    label: "Verifikasi & Tanggapan",
    ket: "Bukti OPD & tanggapan warga",
    ikon: ShieldCheck,
    deskripsi: "Atur aturan pemeriksaan bukti perbaikan OPD, laporan warga, dan tanggapan warga.",
  },
  {
    id: "notifikasi",
    label: "Notifikasi",
    ket: "Jenis dan saluran pemberitahuan",
    ikon: Bell,
    deskripsi: "Atur pemberitahuan yang Anda terima dan saluran pengirimannya.",
  },
];

const JENIS_LOKASI: Record<JenisLokasi, { label: string; kelas: string; warna: string }> = {
  sekolah: { label: "Sekolah", kelas: "bg-status-info-bg text-status-info-fg", warna: "#2563EB" },
  rumah_sakit: { label: "Rumah sakit", kelas: "bg-status-bahaya-bg text-status-bahaya-fg", warna: "#DC2626" },
  jalan_utama: { label: "Jalan utama", kelas: "bg-prioritas-sedang-bg text-prioritas-sedang-fg", warna: "#D97706" },
  lainnya: { label: "Fasilitas umum", kelas: "bg-subtle text-fg-muted-strong", warna: "#64748B" },
};

const FORMAT_TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

type Hasil = { ok: true } | { ok: false; pesan: string };

function useAksi() {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const jalankan = React.useCallback(
    (fn: () => Promise<Hasil>, sukses: string, lalu?: () => void) =>
      mulai(async () => {
        const h = await fn();
        if (!h.ok) {
          tampilkanToast({ jenis: "gagal", pesan: h.pesan });
          return;
        }
        tampilkanToast({ jenis: "sukses", pesan: sukses });
        lalu?.();
        router.refresh();
      }),
    [router, tampilkanToast],
  );
  return { memproses, jalankan };
}

// ── Kerangka ───────────────────────────────────────────────────────────

export function PengaturanAdmin({
  tabAwal,
  pengaturan,
  kategori,
  kecamatan,
  lokasi,
  opd,
  terakhir,
  notifikasi,
}: {
  tabAwal: TabPengaturan;
  pengaturan: PengaturanBerversi;
  kategori: KategoriAdmin[];
  kecamatan: KecamatanAdmin[];
  lokasi: LokasiPentingAdmin[];
  opd: OpsiOpd[];
  terakhir: TerakhirDiubah;
  notifikasi: DataNotifikasi;
}) {
  const [tab, setTab] = React.useState<TabPengaturan>(tabAwal);
  const menu = MENU.find((m) => m.id === tab) ?? MENU[0];
  const pilih = (t: TabPengaturan) => {
    setTab(t);
    window.history.replaceState(null, "", `?tab=${t}`);
  };

  // HP/tablet: menu tab digeser horizontal; pastikan tab aktif selalu terlihat.
  const menuTab = React.useRef<HTMLUListElement>(null);
  React.useEffect(() => {
    const ul = menuTab.current;
    const btn = ul?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!ul || !btn || ul.scrollWidth <= ul.clientWidth) return;
    const u = ul.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    ul.scrollTo({ left: ul.scrollLeft + (b.left - u.left) - (u.width - b.width) / 2, behavior: "smooth" });
  }, [tab]);

  return (
    <HalamanAdmin>
      <KepalaHalaman judul="Pengaturan" deskripsi={menu.deskripsi} />

      <div className="grid grid-cols-1 items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[272px_1fr]">
        <nav aria-label="Bagian pengaturan" className={cn(KELAS_KARTU, "p-2 lg:sticky lg:top-6")}>
          <ul ref={menuTab} className="flex gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-col lg:overflow-visible">
            {MENU.map((m) => {
              const aktif = tab === m.id;
              const Ikon = m.ikon;
              return (
                <li key={m.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => pilih(m.id)}
                    aria-current={aktif ? "page" : undefined}
                    className="group relative flex w-full cursor-pointer items-start gap-3 rounded-control px-3 py-2.5 text-left transition-colors duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.99]"
                  >
                    {aktif && (
                      <motion.span
                        layoutId="indikator-pengaturan"
                        transition={{ type: "spring", stiffness: 500, damping: 40 }}
                        className="absolute inset-0 rounded-control border border-selection-border bg-selection-bg"
                        aria-hidden="true"
                      />
                    )}
                    <Ikon
                      className={cn(
                        "relative mt-0.5 h-5 w-5 shrink-0 transition-colors",
                        aktif ? "text-brand" : "text-fg-muted group-hover:text-brand",
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="relative min-w-0">
                      <span className={cn("block whitespace-nowrap text-[14px] leading-5", aktif ? "font-semibold text-brand" : "font-medium text-fg")}>
                        {m.label}
                      </span>
                      <span className="block whitespace-nowrap text-[12px] leading-4 text-fg-muted">{m.ket}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="flex min-w-0 flex-col gap-4"
          >
            {tab === "prioritas" && (
              <PanelPrioritas
                key={JSON.stringify([pengaturan, kategori.map((k) => k.batasWaktuHari)])}
                pengaturan={pengaturan}
                kategori={kategori}
                terakhir={terakhir.prioritas}
              />
            )}
            {tab === "kategori" && <PanelKategori kategori={kategori} opd={opd} terakhir={terakhir.kategori} />}
            {tab === "wilayah" && <PanelWilayah kecamatan={kecamatan} terakhir={terakhir.wilayah} />}
            {tab === "lokasi" && <PanelLokasi lokasi={lokasi} terakhir={terakhir.lokasi} />}
            {tab === "verifikasi" && (
              <PanelVerifikasi key={JSON.stringify(pengaturan)} pengaturan={pengaturan} terakhir={terakhir.verifikasi} />
            )}
            {tab === "notifikasi" && <PanelNotifikasi key={JSON.stringify(notifikasi.pref)} data={notifikasi} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </HalamanAdmin>
  );
}

// ── Komponen bersama ───────────────────────────────────────────────────

function KepalaBagian({ judul, terakhir, aksi }: { judul: string; terakhir: Terakhir; aksi?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[20px] font-bold leading-7 text-fg">{judul}</h2>
        <p className="mt-0.5 text-[12.5px] text-fg-muted">
          {terakhir
            ? `Terakhir diubah oleh ${terakhir.nama} · ${FORMAT_TGL.format(new Date(terakhir.waktu))}`
            : "Belum pernah diubah · memakai nilai bawaan"}
        </p>
      </div>
      {aksi && <div className="flex flex-wrap gap-2">{aksi}</div>}
    </div>
  );
}

function Kartu({
  judul,
  ket,
  kanan,
  children,
  className,
}: {
  judul?: string;
  ket?: string;
  kanan?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(KELAS_KARTU, "px-6 py-5", className)}>
      {judul && (
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <h3 className="text-[16px] font-semibold leading-6 text-fg">{judul}</h3>
            {ket && <p className="text-[13px] text-fg-muted">{ket}</p>}
          </div>
          {kanan}
        </div>
      )}
      {children}
    </section>
  );
}

/** Baris pengaturan: label + keterangan di kiri, kontrol di kanan. */
function Baris({ label, ket, children, htmlFor }: { label: string; ket?: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-3.5 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="block text-[14px] font-medium leading-5 text-fg">
          {label}
        </label>
        {ket && <p className="text-[12px] leading-4 text-fg-muted">{ket}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** Kotak angka dengan satuan di dalamnya ("30   meter"). */
function InputSatuan({
  id,
  nilai,
  onUbah,
  satuan,
  min,
  max,
  lebar = "w-[120px]",
  label,
  galat,
}: {
  id?: string;
  nilai: number;
  onUbah: (n: number) => void;
  satuan?: string;
  min: number;
  max: number;
  lebar?: string;
  label?: string;
  galat?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-10 items-center rounded-control border bg-card px-3 transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15",
        galat ? "border-status-bahaya-fg" : "border-border-control",
        lebar,
      )}
    >
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={Number.isFinite(nilai) ? nilai : ""}
        aria-label={label}
        aria-invalid={galat || undefined}
        onChange={(e) => onUbah(e.target.value === "" ? NaN : Number(e.target.value))}
        className="w-full min-w-0 bg-transparent text-[14px] tabular-nums text-fg outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      {satuan && <span className="ml-2 shrink-0 text-[13px] text-fg-muted">{satuan}</span>}
    </div>
  );
}

function Saklar({ aktif, onUbah, label, disabled }: { aktif: boolean; onUbah?: () => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={aktif}
      aria-label={label}
      disabled={disabled}
      onClick={onUbah}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-[var(--duration-cepat)] active:scale-95 disabled:cursor-not-allowed",
        aktif ? (disabled ? "bg-fg-muted" : "bg-brand") : "bg-border-control",
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 600, damping: 34 }}
        className={cn("h-5 w-5 rounded-full bg-card shadow-sm", aktif ? "ml-[22px]" : "ml-0.5")}
      />
    </button>
  );
}

function KotakInfo({ children }: { children: React.ReactNode }) {
  return <div className="rounded-control bg-status-info-bg px-3 py-2.5 text-[13px] leading-5 text-status-info-fg">{children}</div>;
}

/** Bilah bawah: catatan audit + Batal / Simpan Perubahan. */
function BilahSimpan({
  catatan,
  berubah,
  memproses,
  galat,
  onBatal,
  onSimpan,
}: {
  catatan: string;
  berubah: boolean;
  memproses: boolean;
  galat?: string | null;
  onBatal: () => void;
  onSimpan: () => void;
}) {
  return (
    <div
      className={cn(
        KELAS_KARTU,
        "sticky bottom-6 z-10 sm:bottom-10 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-shadow duration-300",
        berubah && "shadow-[0_16px_32px_-12px_rgb(15_44_89/0.28)]",
      )}
    >
      <p className={cn("flex items-center gap-2 text-[13px]", galat ? "font-medium text-status-bahaya-fg" : "text-fg-muted-strong")}>
        <Info className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={galat ?? catatan}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.15 }}
          >
            {galat ?? catatan}
          </motion.span>
        </AnimatePresence>
      </p>
      <span className="flex gap-2">
        <Button variant="sekunder" onClick={onBatal} disabled={!berubah || memproses}>
          Batal
        </Button>
        <Button onClick={onSimpan} loading={memproses} disabled={!berubah || !!galat}>
          Simpan Perubahan
        </Button>
      </span>
    </div>
  );
}

/** Daftar jenis kerusakan sebagai chip. Disimpan tetap sebagai teks berpisah koma di `kategori.deskripsi`. */
function InputJenis({ id, nilai, onUbah }: { id: string; nilai: string; onUbah: (v: string) => void }) {
  const daftar = nilai.split(",").map((j) => j.trim()).filter(Boolean);
  const [ketik, setKetik] = React.useState("");
  const bersih = ketik.trim().replace(/,/g, "");
  const duplikat = daftar.some((j) => j.toLowerCase() === bersih.toLowerCase());
  const terlaluPanjang = [...daftar, bersih].join(", ").length > 400;
  const bolehTambah = bersih.length >= 3 && !duplikat && !terlaluPanjang;
  function tambah() {
    if (!bolehTambah) return;
    onUbah([...daftar, bersih.charAt(0).toUpperCase() + bersih.slice(1)].join(", "));
    setKetik("");
  }
  return (
    <div>
      <div className="flex gap-2">
        <Input
          id={id}
          value={ketik}
          maxLength={60}
          onChange={(e) => setKetik(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              tambah();
            } else if (e.key === "Backspace" && !ketik && daftar.length) {
              onUbah(daftar.slice(0, -1).join(", "));
            }
          }}
          placeholder="Mis. Jalan berlubang"
        />
        <Button variant="sekunder" onClick={tambah} disabled={!bolehTambah} className="shrink-0">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah
        </Button>
      </div>
      {duplikat && bersih && <p className="mt-1.5 text-[12.5px] text-status-bahaya-fg">Jenis ini sudah ada.</p>}
      {daftar.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Jenis kerusakan">
          {daftar.map((j, i) => (
            <li key={`${j}-${i}`} className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-subtle pl-3 pr-1 text-[13px] text-fg">
              {j}
              <button
                type="button"
                onClick={() => onUbah(daftar.filter((_, k) => k !== i).join(", "))}
                aria-label={`Hapus ${j}`}
                className="grid h-6 w-6 cursor-pointer place-items-center rounded-full text-fg-muted transition-colors hover:bg-card hover:text-status-bahaya-fg"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[12.5px] text-fg-muted">Belum ada jenis kerusakan.</p>
      )}
    </div>
  );
}

const CATATAN_AUDIT = "Perubahan tercatat di Log Aktivitas atas nama Anda dan berlaku untuk aduan baru.";

/** Pil filter dengan sorotan meluncur. `grup` wajib unik per kelompok pil, agar sorotan tidak terbang antar-tab. */
function Pil({ grup, aktif, onClick, children }: { grup: string; aktif: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={cn(
        "relative inline-flex h-10 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full px-4 text-[14px] font-medium transition-[color,transform] duration-[var(--duration-cepat)] active:scale-[0.97]",
        aktif ? "text-fg-inverse" : "border border-border bg-card text-fg hover:bg-subtle",
      )}
    >
      {aktif && (
        <motion.span
          layoutId={`pil-${grup}`}
          className="absolute inset-0 rounded-full bg-brand"
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
          aria-hidden="true"
        />
      )}
      <span className="relative">{children}</span>
    </button>
  );
}

function KotakCari({ nilai, onUbah, placeholder }: { nilai: string; onUbah: (v: string) => void; placeholder: string }) {
  return (
    <label className="flex h-10 w-full items-center gap-2 rounded-control border border-border bg-card px-3 transition-colors focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15 sm:w-[260px]">
      <Search className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
      <input
        type="search"
        value={nilai}
        onChange={(e) => onUbah(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full bg-transparent text-[14px] text-fg outline-none placeholder:text-fg-muted"
      />
    </label>
  );
}

const KELAS_TH = "px-3 py-3 text-left font-semibold";
const KELAS_TD = "px-3 py-3 align-middle";
const KELAS_NO = "w-12 px-3 py-3 tabular-nums text-fg-muted";

function usePaging<T>(daftar: T[], perAwal = 8) {
  const [hal, setHal] = React.useState(1);
  const [per, setPer] = React.useState(perAwal);
  const total = Math.max(1, Math.ceil(daftar.length / per));
  const halAman = Math.min(hal, total);
  const mulai = (halAman - 1) * per;
  return {
    isi: daftar.slice(mulai, mulai + per),
    awal: mulai,
    props: {
      halaman: halAman,
      totalHalaman: total,
      mulai: daftar.length ? mulai + 1 : 0,
      selesai: Math.min(mulai + per, daftar.length),
      totalItem: daftar.length,
      onPindah: setHal,
    },
    reset: () => setHal(1),
    per,
    ubahPer: (n: number) => {
      setPer(n);
      setHal(1);
    },
  };
}

/** "Tampilkan [N] baris" di ujung kanan toolbar tabel (seragam dengan tabel admin lain). */
function JumlahBaris({ nilai, onUbah, pilihan }: { nilai: number; onUbah: (n: number) => void; pilihan: number[] }) {
  return (
    <label className="ml-auto flex items-center gap-2 text-[13px] text-fg-muted">
      Tampilkan
      <div className="w-20">
        <Select value={String(nilai)} onValueChange={(v) => onUbah(Number(v))} options={pilihan.map((v) => ({ value: String(v), label: String(v) }))} />
      </div>
      baris
    </label>
  );
}

function ubahanDari(awal: PengaturanBerversi, isian: PengaturanBerversi) {
  // `versi` hanya untuk kontrol konkurensi (dikirim terpisah), bukan isian yang diubah pengguna.
  const kunci = (Object.keys(isian) as (keyof PengaturanLengkap)[]).filter((k) => (k as string) !== "versi" && isian[k] !== awal[k]);
  return { kunci, ubah: Object.fromEntries(kunci.map((k) => [k, isian[k]])) as Partial<PengaturanLengkap> };
}

// ── 07a Prioritas & Batas Waktu ────────────────────────────────────────

type KunciAngka = { [K in keyof PengaturanLengkap]: PengaturanLengkap[K] extends number ? K : never }[keyof PengaturanLengkap];

const BOBOT: { k: KunciAngka; label: string; ket: string }[] = [
  { k: "bobotKeparahan", label: "Tingkat keparahan", ket: "Dari analisis AI, 1–5" },
  { k: "bobotLokasiPenting", label: "Lokasi penting", ket: "Dekat sekolah, RS, jalan utama" },
  { k: "bobotPelapor", label: "Jumlah pelapor", ket: "Laporan yang digabung" },
  { k: "bobotUmur", label: "Umur laporan", ket: "Bertambah setiap hari" },
];

function PanelPrioritas({ pengaturan, kategori, terakhir }: { pengaturan: PengaturanBerversi; kategori: KategoriAdmin[]; terakhir: Terakhir }) {
  const { memproses, jalankan } = useAksi();
  const [isian, setIsian] = React.useState(pengaturan);
  const batasAwal = React.useMemo(() => Object.fromEntries(kategori.map((k) => [k.id, k.batasWaktuHari])), [kategori]);
  const [batas, setBatas] = React.useState<Record<string, number>>(batasAwal);
  const urutBatas = useUrutan(kategori, { kolom: "nama", arah: "naik" }, { nama: (k) => k.nama, opd: (k) => k.opd, batas: (k) => k.batasWaktuHari }, ["batas"]);
  const setAngka = (k: KunciAngka) => (v: number) => setIsian((s) => ({ ...s, [k]: v }));

  const total = BOBOT.reduce((n, b) => n + (Number.isFinite(isian[b.k]) ? isian[b.k] : 0), 0);
  const { kunci, ubah } = ubahanDari(pengaturan, isian);
  const ubahBatas = kategori.filter((k) => batas[k.id] !== batasAwal[k.id]);
  const berubah = kunci.length > 0 || ubahBatas.length > 0;

  const angkaTidakSah =
    ([...BOBOT.map((b) => b.k), "ambangKritis", "ambangTinggi", "ambangSedang", "maksPerpanjangan", "maksTambahanHari", "pengingatHari"] as KunciAngka[]).some(
      (k) => !Number.isFinite(isian[k]),
    ) || ubahBatas.some((k) => !Number.isInteger(batas[k.id]) || batas[k.id] < 1 || batas[k.id] > 90);
  const galat = angkaTidakSah
    ? "Lengkapi semua angka dengan nilai yang sah."
    : total !== 100
      ? `Jumlah bobot harus 100% (sekarang ${total}%).`
      : !(isian.ambangKritis > isian.ambangTinggi && isian.ambangTinggi > isian.ambangSedang && isian.ambangSedang > 0)
        ? "Ambang harus berurutan: Kritis > Tinggi > Sedang."
        : null;

  const simpan = () =>
    jalankan(async () => {
      if (kunci.length) {
        const h = await simpanPengaturanAksi({ bagian: "prioritas", ubah, versi: pengaturan.versi });
        if (!h.ok) return h;
      }
      for (const k of ubahBatas) {
        const h = await ubahKategoriAksi({ id: k.id, batasWaktuHari: batas[k.id] });
        if (!h.ok) return { ok: false, pesan: `${k.nama}: ${h.pesan}` };
      }
      return { ok: true };
    }, "Pengaturan prioritas disimpan.");

  const TINGKAT: { k: KunciAngka; label: string; kelas: string; rentang: string }[] = [
    { k: "ambangKritis", label: "Kritis", kelas: "bg-prioritas-kritis-bg text-prioritas-kritis-fg", rentang: `≥ ${isian.ambangKritis}` },
    { k: "ambangTinggi", label: "Tinggi", kelas: "bg-prioritas-tinggi-bg text-prioritas-tinggi-fg", rentang: `${isian.ambangTinggi}–${isian.ambangKritis - 1}` },
    { k: "ambangSedang", label: "Sedang", kelas: "bg-prioritas-sedang-bg text-prioritas-sedang-fg", rentang: `${isian.ambangSedang}–${isian.ambangTinggi - 1}` },
  ];

  return (
    <>
      <KepalaBagian judul="Prioritas & Batas Waktu" terakhir={terakhir} />

      <Kartu
        judul="Bobot skor prioritas"
        ket="Seberapa besar tiap faktor memengaruhi skor 0–100."
        kanan={
          <motion.span
            key={total === 100 ? "ok" : "x"}
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            className={cn(
              "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border pl-2 pr-2.5 text-[12.5px] font-semibold tabular-nums",
              total === 100
                ? "border-status-sukses-fg/20 bg-status-sukses-bg text-status-sukses-fg"
                : "border-status-bahaya-fg/20 bg-status-bahaya-bg text-status-bahaya-fg",
            )}
            title={`Total bobot ${total}% dari 100%`}
          >
            {total === 100 ? (
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
            )}
            {total === 100 ? "Total 100%" : total < 100 ? `Kurang ${100 - total}%` : `Lebih ${total - 100}%`}
          </motion.span>
        }
      >
        {BOBOT.map((b) => {
          const v = isian[b.k];
          return (
            <div key={b.k} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border py-3.5 last:border-b-0 last:pb-0">
              <div className="w-full sm:w-[200px]">
                <label htmlFor={`bobot-${b.k}`} className="block text-[14px] font-medium leading-5 text-fg">
                  {b.label}
                </label>
                <p className="text-[12px] leading-4 text-fg-muted">{b.ket}</p>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Number.isFinite(v) ? v : 0}
                onChange={(e) => setAngka(b.k)(Number(e.target.value))}
                aria-label={`Bobot ${b.label}`}
                className="h-1.5 min-w-[160px] flex-1 cursor-pointer accent-brand"
              />
              <InputSatuan id={`bobot-${b.k}`} nilai={v} onUbah={setAngka(b.k)} satuan="%" min={0} max={100} lebar="w-[96px]" />
            </div>
          );
        })}
      </Kartu>

      <Kartu judul="Tingkat prioritas" ket="Batas skor tiap tingkat. Tingkat menentukan urutan antrean dan warna penanda.">
        <div className="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-4">
          {TINGKAT.map((t) => (
            <div key={t.k} className="rounded-control border border-border p-3.5 transition-colors focus-within:border-brand/40">
              <div className="flex items-center justify-between gap-2">
                <span className={cn("inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold", t.kelas)}>{t.label}</span>
                <span className="text-[12px] tabular-nums text-fg-muted">{Number.isFinite(isian[t.k]) ? t.rentang : "–"}</span>
              </div>
              <div className="mt-3 flex items-center gap-2 text-[13px] text-fg-muted-strong">
                <span className="shrink-0">Skor min.</span>
                <InputSatuan nilai={isian[t.k]} onUbah={setAngka(t.k)} min={1} max={100} lebar="w-full" label={`Skor minimum ${t.label}`} />
              </div>
            </div>
          ))}
          <div className="rounded-control border border-border bg-subtle/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-6 items-center rounded-full bg-prioritas-rendah-bg px-2.5 text-[12px] font-semibold text-prioritas-rendah-fg">
                Rendah
              </span>
              <span className="text-[12px] tabular-nums text-fg-muted">{`< ${isian.ambangSedang}`}</span>
            </div>
            <p className="mt-3 flex h-10 items-center text-[13px] text-fg-muted">Skor di bawah Sedang</p>
          </div>
        </div>
      </Kartu>

      <Kartu judul="Batas waktu penanganan" ket="Dihitung sejak aduan didisposisikan ke OPD.">
        <div className="-mx-6 mt-1">
          <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
            <thead className={KELAS_KEPALA_TABEL}>
              <tr>
                <KepalaUrut label="No." kolom="no" urut={urutBatas.urut} onUrut={urutBatas.ubah} className="w-16 pl-6" />
                <KepalaUrut label="Kategori" kolom="nama" urut={urutBatas.urut} onUrut={urutBatas.ubah} />
                <KepalaUrut label="OPD default" kolom="opd" urut={urutBatas.urut} onUrut={urutBatas.ubah} />
                <KepalaUrut label="Batas waktu" kolom="batas" urut={urutBatas.urut} onUrut={urutBatas.ubah} />
                <th className={cn(KELAS_TH, "pr-6")}>
                  Aduan Kritis
                  <span className="block text-[11px] font-normal normal-case tracking-normal">Kritis: setengahnya</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {urutBatas.terurut.map((k) => {
                const v = batas[k.id];
                const sah = Number.isInteger(v) && v >= 1 && v <= 90;
                return (
                  <tr key={k.id} className={cn("border-b border-border last:border-b-0", !k.aktif && "opacity-60")}>
                    <td className={cn(KELAS_NO, "pl-6")}>{urutBatas.nomor(k)}</td>
                    <td className={cn(KELAS_TD, "font-medium text-fg")}>{k.nama}</td>
                    <td className={cn(KELAS_TD, "text-fg-muted-strong")}>{k.opd ?? "—"}</td>
                    <td className={KELAS_TD}>
                      <InputSatuan
                        nilai={v}
                        onUbah={(n) => setBatas((s) => ({ ...s, [k.id]: n }))}
                        satuan="hari"
                        min={1}
                        max={90}
                        lebar="w-[110px]"
                        label={`Batas waktu ${k.nama}`}
                        galat={!sah}
                      />
                    </td>
                    <td className={cn(KELAS_TD, "pr-6 tabular-nums text-fg-muted-strong")}>{sah ? `${Math.max(1, Math.ceil(v / 2))} hari` : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </div>
      </Kartu>

      <Kartu judul="Perpanjangan & jam batas waktu" ket="Aturan saat OPD meminta tambahan waktu.">
        <Baris label="Maksimal perpanjangan per aduan" ket="Permintaan berikutnya otomatis ditolak." htmlFor="maks-perpanjangan">
          <InputSatuan id="maks-perpanjangan" nilai={isian.maksPerpanjangan} onUbah={setAngka("maksPerpanjangan")} satuan="kali" min={0} max={5} />
        </Baris>
        <Baris label="Tambahan waktu maksimal" ket="Per satu kali perpanjangan." htmlFor="maks-tambahan">
          <InputSatuan id="maks-tambahan" nilai={isian.maksTambahanHari} onUbah={setAngka("maksTambahanHari")} satuan="hari" min={1} max={30} />
        </Baris>
        <Baris label="Jam berhenti saat bukti diperiksa atau ditinjau admin" ket="Waktu tunggu pemeriksaan tidak dihitung sebagai keterlambatan OPD.">
          <Saklar
            aktif={isian.jamBerhentiSaatCek}
            onUbah={() => setIsian((s) => ({ ...s, jamBerhentiSaatCek: !s.jamBerhentiSaatCek }))}
            label="Jam berhenti saat bukti diperiksa"
          />
        </Baris>
        <Baris label="Pengingat ke OPD sebelum batas waktu" ket="0 berarti tanpa pengingat." htmlFor="pengingat">
          <InputSatuan id="pengingat" nilai={isian.pengingatHari} onUbah={setAngka("pengingatHari")} satuan="hari" min={0} max={7} />
        </Baris>
      </Kartu>

      <BilahSimpan
        catatan={CATATAN_AUDIT}
        berubah={berubah}
        memproses={memproses}
        galat={berubah ? galat : null}
        onBatal={() => {
          setIsian(pengaturan);
          setBatas(batasAwal);
        }}
        onSimpan={simpan}
      />
    </>
  );
}

// ── 07b Kategori Aduan ─────────────────────────────────────────────────

type IsianKategori = { nama: string; deskripsi: string; batasWaktuHari: number; opdId: string };

function PanelKategori({ kategori, opd, terakhir }: { kategori: KategoriAdmin[]; opd: OpsiOpd[]; terakhir: Terakhir }) {
  const { memproses, jalankan } = useAksi();
  const [cari, setCari] = React.useState("");
  const [status, setStatus] = React.useState<"semua" | "aktif" | "nonaktif">("semua");
  const [sedang, setSedang] = React.useState<string | null>(null);
  const [dialog, setDialog] = React.useState<{ id: string | null; isian: IsianKategori } | null>(null);
  const [konfirmasi, setKonfirmasi] = React.useState<KategoriAdmin | null>(null);

  const q = cari.trim().toLowerCase();
  const hitung = { semua: kategori.length, aktif: kategori.filter((k) => k.aktif).length, nonaktif: kategori.filter((k) => !k.aktif).length };
  const saring = kategori.filter(
    (k) =>
      (status === "semua" || (status === "aktif") === k.aktif) &&
      (!q || k.nama.toLowerCase().includes(q) || (k.deskripsi ?? "").toLowerCase().includes(q) || (k.opd ?? "").toLowerCase().includes(q)),
  );
  const { urut, ubah: ubahUrut, terurut: tampil, nomor } = useUrutan(
    saring,
    { kolom: "nama", arah: "naik" },
    { nama: (k) => k.nama, opd: (k) => k.opd, batas: (k) => k.batasWaktuHari, aduan: (k) => k.jumlahAduan, aktif: (k) => (k.aktif ? 0 : 1) },
    ["batas", "aduan"],
    kategori,
  );
  const pagingKat = usePaging(tampil, 10);

  const saklar = (k: KategoriAdmin) => {
    setSedang(k.id);
    jalankan(() => ubahKategoriAksi({ id: k.id, aktif: !k.aktif }), k.aktif ? `${k.nama} dinonaktifkan.` : `${k.nama} diaktifkan.`, () =>
      setKonfirmasi(null),
    );
  };

  const isi = (ubah: Partial<IsianKategori>) => dialog && setDialog({ ...dialog, isian: { ...dialog.isian, ...ubah } });

  const simpanDialog = () => {
    if (!dialog) return;
    const v = {
      nama: dialog.isian.nama,
      deskripsi: dialog.isian.deskripsi.trim() || null,
      batasWaktuHari: dialog.isian.batasWaktuHari,
      opdId: dialog.isian.opdId || null,
    };
    jalankan(
      () => (dialog.id ? ubahKategoriAksi({ id: dialog.id, ...v }) : tambahKategoriAksi(v)),
      dialog.id ? "Kategori diperbarui." : "Kategori ditambahkan.",
      () => setDialog(null),
    );
  };

  const opsiOpd = [{ value: "", label: "Belum ada OPD" }, ...opd.map((o) => ({ value: o.id, label: `${o.singkatan} · ${o.nama}` }))];

  return (
    <>
      <KepalaBagian
        judul="Kategori Aduan"
        terakhir={terakhir}
        aksi={
          <Button onClick={() => setDialog({ id: null, isian: { nama: "", deskripsi: "", batasWaktuHari: 7, opdId: "" } })}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Tambah Kategori
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <KotakCari
          nilai={cari}
          onUbah={(v) => {
            setCari(v);
            pagingKat.reset();
          }}
          placeholder="Cari kategori atau jenis kerusakan…"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status">
          {(["semua", "aktif", "nonaktif"] as const).map((s) => (
            <Pil
              grup="kategori"
              key={s}
              aktif={status === s}
              onClick={() => {
                setStatus(s);
                pagingKat.reset();
              }}
            >
              {s === "semua" ? "Semua" : s === "aktif" ? "Aktif" : "Nonaktif"} ({hitung[s]})
            </Pil>
          ))}
        </div>
        <JumlahBaris nilai={pagingKat.per} onUbah={pagingKat.ubahPer} pilihan={[10, 25, 50]} />
      </div>

      <section className={cn(KELAS_KARTU, "overflow-hidden")}>
        {tampil.length === 0 ? (
          <EmptyState ikon={<Tag className="h-6 w-6" aria-hidden="true" />} judul="Kategori tidak ditemukan" deskripsi="Ubah kata kunci atau filter status." />
        ) : (
          <div>
            <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
              <thead className={KELAS_KEPALA_TABEL}>
                <tr>
                  <KepalaUrut label="No." kolom="no" urut={urut} onUrut={ubahUrut} className="w-16 pl-5" />
                  <KepalaUrut label="Kategori" kolom="nama" urut={urut} onUrut={ubahUrut} />
                  <KepalaUrut label="OPD default" kolom="opd" urut={urut} onUrut={ubahUrut} />
                  <KepalaUrut label="Batas waktu" kolom="batas" urut={urut} onUrut={ubahUrut} />
                  <KepalaUrut label="Aduan" kolom="aduan" urut={urut} onUrut={ubahUrut} rataKanan />
                  <KepalaUrut label="Aktif" kolom="aktif" urut={urut} onUrut={ubahUrut} />
                  <th className={cn(KELAS_TH, "pr-5 text-right")}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pagingKat.isi.map((k, i) => (
                  <tr key={k.id} className={cn(KELAS_BARIS, "border-b border-border last:border-b-0")} style={gayaBarisMasuk(i)}>
                    <td className={cn(KELAS_NO, "pl-5")}>{nomor(k)}</td>
                    <td className={KELAS_TD}>
                      <span className={cn("block font-medium", k.aktif ? "text-fg" : "text-fg-muted")}>{k.nama}</span>
                      <span className="line-clamp-2 block text-[12px] text-fg-muted">{k.deskripsi ?? "Jenis kerusakan belum diisi"}</span>
                    </td>
                    <td className={cn(KELAS_TD, "text-fg-muted-strong")}>{k.opd ?? <span className="text-status-bahaya-fg">Belum ada</span>}</td>
                    <td className={cn(KELAS_TD, "tabular-nums text-fg-muted-strong")}>{k.batasWaktuHari} hari</td>
                    <td className={cn(KELAS_TD, "text-right tabular-nums text-fg")}>{k.jumlahAduan.toLocaleString("id-ID")}</td>
                    <td className={KELAS_TD}>
                      <Saklar
                        aktif={k.aktif}
                        disabled={memproses && sedang === k.id}
                        onUbah={() => (k.aktif ? setKonfirmasi(k) : saklar(k))}
                        label={`${k.aktif ? "Nonaktifkan" : "Aktifkan"} ${k.nama}`}
                      />
                    </td>
                    <td className={cn(KELAS_TD, "pr-5 text-right")}>
                      <Button
                        variant="sekunder"
                        size="sm"
                        onClick={() =>
                          setDialog({
                            id: k.id,
                            isian: { nama: k.nama, deskripsi: k.deskripsi ?? "", batasWaktuHari: k.batasWaktuHari, opdId: k.opdId ?? "" },
                          })
                        }
                      >
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <div className="border-t border-border px-5 py-3">
              <Pagination {...pagingKat.props} />
            </div>
          </div>
        )}
      </section>

      <KotakInfo>
        Jenis kerusakan dipakai AI untuk mengenali kategori dari foto laporan warga. Menonaktifkan kategori tidak menghapus aduan lama; warga
        hanya tidak bisa memilihnya lagi.
      </KotakInfo>

      <ResponsiveDialog
        terbuka={!!dialog}
        onTutup={() => setDialog(null)}
        ukuran="lg"
        judul={dialog?.id ? "Edit Kategori" : "Tambah Kategori"}
        deskripsi="Perubahan berlaku untuk aduan baru dan tercatat di Log Aktivitas."
        footer={
          <>
            <Button variant="sekunder" onClick={() => setDialog(null)} disabled={memproses}>
              Batal
            </Button>
            <Button
              onClick={simpanDialog}
              loading={memproses}
              disabled={!dialog || dialog.isian.nama.trim().length < 3 || !Number.isInteger(dialog.isian.batasWaktuHari)}
            >
              {dialog?.id ? "Simpan Perubahan" : "Tambah Kategori"}
            </Button>
          </>
        }
      >
        {dialog && (
          <div className="flex flex-col gap-4">
            <FormField label="Nama kategori" htmlFor="kat-nama" required>
              <Input id="kat-nama" value={dialog.isian.nama} maxLength={60} onChange={(e) => isi({ nama: e.target.value })} placeholder="Jalan & Jembatan" />
            </FormField>
            <FormField label="Jenis kerusakan" htmlFor="kat-desk" hint="Ketik lalu tekan Enter atau Tambah. Dipakai AI dan jadi pilihan saat admin mengoreksi laporan.">
              <InputJenis id="kat-desk" nilai={dialog.isian.deskripsi} onUbah={(v) => isi({ deskripsi: v })} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
              <FormField label="OPD default" htmlFor="kat-opd">
                <Select id="kat-opd" cari value={dialog.isian.opdId} onValueChange={(v) => isi({ opdId: v })} options={opsiOpd} />
              </FormField>
              <FormField label="Batas waktu" htmlFor="kat-batas" required>
                <InputSatuan
                  id="kat-batas"
                  nilai={dialog.isian.batasWaktuHari}
                  onUbah={(n) => isi({ batasWaktuHari: n })}
                  satuan="hari"
                  min={1}
                  max={90}
                  lebar="w-full"
                />
              </FormField>
            </div>
          </div>
        )}
      </ResponsiveDialog>

      <ModalKonfirmasi
        terbuka={!!konfirmasi}
        onTutup={() => setKonfirmasi(null)}
        judul={`Nonaktifkan ${konfirmasi?.nama ?? "kategori"}?`}
        konsekuensi="Warga tidak bisa memilih kategori ini lagi. Aduan lama tetap tersimpan dan bisa diproses."
        labelKonfirmasi="Nonaktifkan"
        varian="bahaya"
        sedangMemproses={memproses}
        onKonfirmasi={() => {
          if (konfirmasi) saklar(konfirmasi);
        }}
      />
    </>
  );
}

// ── 07c Wilayah ────────────────────────────────────────────────────────

function PanelWilayah({ kecamatan, terakhir }: { kecamatan: KecamatanAdmin[]; terakhir: Terakhir }) {
  const router = useRouter();
  const [cari, setCari] = React.useState("");
  const [dipilih, setDipilih] = React.useState<string | null>(null);
  const [detail, setDetail] = React.useState<KecamatanAdmin | null>(null);
  const q = cari.trim().toLowerCase();
  const saring = kecamatan.filter((k) => !q || k.nama.toLowerCase().includes(q) || k.kelurahan.some((l) => l.toLowerCase().includes(q)));
  const { urut, ubah: ubahUrut, terurut: tampil, nomor } = useUrutan(
    saring,
    { kolom: "nama", arah: "naik" },
    { nama: (k) => k.nama, kelurahan: (k) => k.kelurahan.length, opd: (k) => k.opd.join(", ") || null, aduan: (k) => k.aduanAktif, status: (k) => (k.opd.length ? 0 : 1) },
    ["kelurahan", "aduan"],
    kecamatan,
  );
  const paging = usePaging(tampil, 8);

  const wilayahPeta = React.useMemo<WilayahPeta[]>(
    () => kecamatan.map((k) => ({ id: k.id, nama: k.nama, geojson: k.geojson, tercakup: k.opd.length > 0 })),
    [kecamatan],
  );
  const totalKelurahan = kecamatan.reduce((n, k) => n + k.kelurahan.length, 0);
  const opdAktif = new Set(kecamatan.flatMap((k) => k.opd)).size;
  const tanpaOpd = kecamatan.filter((k) => k.opd.length === 0).length;

  return (
    <>
      <KepalaBagian judul="Wilayah" terakhir={terakhir} />

      <div className="grid gap-4 xl:grid-cols-[1fr_260px]">
        <Kartu judul="Peta kecamatan" ket="Hijau: ada petugas OPD yang bertugas · Merah: belum ada petugas">
          <PetaPengaturan
            wilayah={wilayahPeta}
            dipilih={dipilih}
            onPilih={(id) => {
              const k = kecamatan.find((x) => x.id === id);
              setDipilih(id);
              if (k) {
                setCari(k.nama);
                paging.reset();
              }
            }}
            className="mt-4 h-[280px]"
          />
        </Kartu>
        <Kartu judul="Ringkasan">
          <dl className="flex flex-col">
            {[
              { l: "Kecamatan", v: kecamatan.length },
              { l: "Kelurahan", v: totalKelurahan },
              { l: "OPD dengan petugas", v: opdAktif },
              { l: "Kecamatan tanpa petugas", v: tanpaOpd, bahaya: tanpaOpd > 0 },
            ].map((r) => (
              <div key={r.l} className="flex items-center justify-between border-b border-border py-3 last:border-b-0 last:pb-0">
                <dt className="text-[13.5px] text-fg-muted-strong">{r.l}</dt>
                <dd className={cn("text-[18px] font-bold tabular-nums", r.bahaya ? "text-status-bahaya-fg" : "text-fg")}>{r.v}</dd>
              </div>
            ))}
          </dl>
        </Kartu>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <KotakCari
          nilai={cari}
          onUbah={(v) => {
            setCari(v);
            setDipilih(null);
            paging.reset();
          }}
          placeholder="Cari kecamatan atau kelurahan…"
        />
        <JumlahBaris nilai={paging.per} onUbah={paging.ubahPer} pilihan={[8, 16, 25]} />
      </div>

      <section className={cn(KELAS_KARTU, "overflow-hidden")}>
        {tampil.length === 0 ? (
          <EmptyState ikon={<IkonPeta className="h-6 w-6" aria-hidden="true" />} judul="Wilayah tidak ditemukan" deskripsi="Coba nama kecamatan atau kelurahan lain." />
        ) : (
          <>
            <div>
              <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
                <thead className={KELAS_KEPALA_TABEL}>
                  <tr>
                    <KepalaUrut label="No." kolom="no" urut={urut} onUrut={ubahUrut} className="w-16 pl-5" />
                    <KepalaUrut label="Kecamatan" kolom="nama" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Kelurahan" kolom="kelurahan" urut={urut} onUrut={ubahUrut} rataKanan />
                    <KepalaUrut label="OPD" kolom="opd" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Aduan aktif" kolom="aduan" urut={urut} onUrut={ubahUrut} rataKanan />
                    <KepalaUrut label="Status" kolom="status" urut={urut} onUrut={ubahUrut} />
                    <th className={cn(KELAS_TH, "pr-5 text-right")}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paging.isi.map((k, i) => (
                    <tr
                      key={k.id}
                      className={cn(KELAS_BARIS, "border-b border-border last:border-b-0", dipilih === k.id && "bg-selection-bg")}
                      style={gayaBarisMasuk(i)}
                      onMouseEnter={() => setDipilih(k.id)}
                    >
                      <td className={cn(KELAS_NO, "pl-5")}>{nomor(k)}</td>
                      <td className={cn(KELAS_TD, "font-medium text-fg")}>{k.nama}</td>
                      <td className={cn(KELAS_TD, "text-right tabular-nums text-fg-muted-strong")}>{k.kelurahan.length}</td>
                      <td className={cn(KELAS_TD, "text-fg-muted-strong")}>{k.opd.length ? k.opd.join(", ") : "—"}</td>
                      <td className={cn(KELAS_TD, "text-right tabular-nums text-fg")}>{k.aduanAktif}</td>
                      <td className={KELAS_TD}>
                        <span
                          className={cn(
                            "inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold",
                            k.opd.length ? "bg-status-sukses-bg text-status-sukses-fg" : "bg-status-bahaya-bg text-status-bahaya-fg",
                          )}
                        >
                          {k.opd.length ? "Tercakup" : "Belum ada petugas"}
                        </span>
                      </td>
                      <td className={cn(KELAS_TD, "pr-5 text-right")}>
                        <Button variant="sekunder" size="sm" onClick={() => setDetail(k)}>
                          Lihat
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
            <div className="border-t border-border px-5 py-3">
              <Pagination {...paging.props} />
            </div>
          </>
        )}
      </section>

      <ResponsiveDialog
        terbuka={!!detail}
        onTutup={() => setDetail(null)}
        judul={detail ? `Kecamatan ${detail.nama}` : ""}
        deskripsi="Cakupan wilayah mengikuti kecamatan tugas petugas lapangan, yang diatur oleh operator masing-masing OPD."
        footer={
          <>
            <Button variant="sekunder" onClick={() => setDetail(null)}>
              Tutup
            </Button>
            <Button onClick={() => router.push("/admin/opd/petugas")}>Lihat Petugas Lapangan</Button>
          </>
        }
      >
        {detail && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                { l: "Kelurahan", v: detail.kelurahan.length },
                { l: "Petugas aktif", v: detail.petugas },
                { l: "Aduan aktif", v: detail.aduanAktif },
              ].map((r) => (
                <div key={r.l} className="rounded-control border border-border px-3 py-2.5">
                  <p className="text-[12px] text-fg-muted">{r.l}</p>
                  <p className="text-[18px] font-bold tabular-nums text-fg">{r.v}</p>
                </div>
              ))}
            </div>
            <div>
              <p className="mb-2 text-[13px] font-medium text-fg">OPD yang mencakup</p>
              {detail.opd.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {detail.opd.map((o) => (
                    <span key={o} className="rounded-full bg-status-info-bg px-2.5 py-1 text-[12px] font-semibold text-status-info-fg">
                      {o}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-status-bahaya-fg">Belum ada petugas OPD yang bertugas di kecamatan ini.</p>
              )}
            </div>
            <div>
              <p className="mb-2 text-[13px] font-medium text-fg">Kelurahan</p>
              <div className="flex flex-wrap gap-1.5">
                {detail.kelurahan.map((l) => (
                  <span key={l} className="rounded-full bg-subtle px-2.5 py-1 text-[12px] text-fg-muted-strong">
                    {l}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </ResponsiveDialog>
    </>
  );
}

// ── 07d Lokasi Penting ─────────────────────────────────────────────────

type FilterLokasi = "semua" | "sekolah" | "rumah_sakit" | "jalan_utama" | "lainnya";
type IsianLokasi = { nama: string; jenis: JenisLokasi; lat: string; lng: string; radiusM: number; tambahanSkor: number };

/** Isian koordinat: hanya angka, satu "-" di depan, satu titik desimal (koma diubah jadi titik). */
function saringKoordinat(v: string): string {
  const minus = v.trimStart().startsWith("-") ? "-" : "";
  const angka = v.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  const titik = angka.indexOf(".");
  const bersih = titik === -1 ? angka : angka.slice(0, titik + 1) + angka.slice(titik + 1).replace(/\./g, "");
  return minus + bersih.slice(0, 12);
}

function keInput(v: IsianLokasi): InputLokasi {
  return { nama: v.nama.trim(), jenis: v.jenis, lat: Number(v.lat), lng: Number(v.lng), radiusM: v.radiusM, tambahanSkor: v.tambahanSkor };
}

/**
 * CSV: nama,jenis,lat,lng,radius_m,tambahan_skor (baris judul opsional). Klien hanya mengurai; validasi sebenarnya
 * (batas Indonesia, radius, skor, duplikat, maks. 500) dilakukan server. `baris` = nomor baris berkas untuk pesan galat.
 */
function bacaCsvLokasi(teks: string): { daftar: (InputLokasi & { baris: number })[]; galat: string | null } {
  const jenisSah = new Set<string>(["sekolah", "rumah_sakit", "jalan_utama", "lainnya"]);
  const baris = teks
    .split(/\r?\n/)
    .map((b, i) => ({ teks: b.trim(), no: i + 1 }))
    .filter((b) => b.teks);
  if (baris[0]?.teks.toLowerCase().startsWith("nama")) baris.shift();
  const daftar: (InputLokasi & { baris: number })[] = [];
  for (const { teks: b, no } of baris) {
    const kolom = b.split(/[;,](?=(?:[^"]*"[^"]*")*[^"]*$)/).map((s) => s.trim().replace(/^"|"$/g, ""));
    const [nama, jenis, lat, lng, radius, skor] = kolom;
    const j = (jenis ?? "").toLowerCase().replace(/\s+/g, "_");
    const v = { nama, jenis: j as JenisLokasi, lat: Number(lat), lng: Number(lng), radiusM: Number(radius || 200), tambahanSkor: Number(skor || 10), baris: no };
    if (!nama || !jenisSah.has(j) || ![v.lat, v.lng, v.radiusM, v.tambahanSkor].every(Number.isFinite)) {
      return { daftar: [], galat: `Baris ${no} tidak sah. Format: nama,jenis,lat,lng,radius_m,tambahan_skor` };
    }
    daftar.push(v);
  }
  return { daftar, galat: daftar.length ? null : "File tidak berisi lokasi." };
}

function PanelLokasi({ lokasi, terakhir }: { lokasi: LokasiPentingAdmin[]; terakhir: Terakhir }) {
  const { memproses, jalankan } = useAksi();
  const [cari, setCari] = React.useState("");
  const [filter, setFilter] = React.useState<FilterLokasi>("semua");
  const [dialog, setDialog] = React.useState<{ id: string | null; isian: IsianLokasi } | null>(null);
  const [hapus, setHapus] = React.useState<LokasiPentingAdmin | null>(null);
  const [impor, setImpor] = React.useState<{ nama: string; daftar: (InputLokasi & { baris: number })[]; galat: string | null } | null>(null);
  const berkas = React.useRef<HTMLInputElement>(null);

  const q = cari.trim().toLowerCase();
  const saring = React.useMemo(
    () =>
      lokasi.filter(
        (l) => (filter === "semua" || l.jenis === filter) && (!q || l.nama.toLowerCase().includes(q) || (l.kecamatanNama ?? "").toLowerCase().includes(q)),
      ),
    [lokasi, filter, q],
  );
  const { urut, ubah: ubahUrut, terurut: tampil, nomor } = useUrutan(
    saring,
    { kolom: "nama", arah: "naik" },
    { nama: (l) => l.nama, jenis: (l) => JENIS_LOKASI[l.jenis].label, radius: (l) => l.radiusM, skor: (l) => l.tambahanSkor },
    ["radius", "skor"],
    lokasi,
  );
  const paging = usePaging(tampil, 8);
  const hitung = (j: FilterLokasi) => (j === "semua" ? lokasi.length : lokasi.filter((l) => l.jenis === j).length);
  const titikPeta = React.useMemo<TitikPeta[]>(
    () => tampil.map((l) => ({ id: l.id, nama: l.nama, lat: l.lat, lng: l.lng, radiusM: l.radiusM, warna: GAYA_LOKASI[l.jenis].warna, jenis: l.jenis })),
    [tampil],
  );

  const isian = dialog?.isian;
  const galatIsian = !isian
    ? null
    : isian.nama.trim().length < 3
      ? "Nama minimal 3 karakter."
      : isian.lat === "" || isian.lng === "" || !Number.isFinite(Number(isian.lat)) || !Number.isFinite(Number(isian.lng))
        ? "Isi koordinat lintang dan bujur."
        : !Number.isFinite(isian.radiusM) || !Number.isFinite(isian.tambahanSkor)
          ? "Isi radius dan tambahan skor."
          : null;
  const setIsi = (ubah: Partial<IsianLokasi>) => dialog && setDialog({ ...dialog, isian: { ...dialog.isian, ...ubah } });

  const simpan = () => {
    if (!dialog) return;
    const v = keInput(dialog.isian);
    jalankan(
      () => (dialog.id ? ubahLokasiAksi({ id: dialog.id, ...v }) : tambahLokasiAksi({ daftar: [v] })),
      dialog.id ? "Lokasi diperbarui." : "Lokasi ditambahkan.",
      () => setDialog(null),
    );
  };

  const pilihBerkas = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 512_000) {
      setImpor({ nama: f.name, daftar: [], galat: "Ukuran file maksimal 500 KB." });
      return;
    }
    setImpor({ nama: f.name, ...bacaCsvLokasi(await f.text()) });
  };

  return (
    <>
      <KepalaBagian
        judul="Lokasi Penting"
        terakhir={terakhir}
        aksi={
          <>
            <input ref={berkas} type="file" accept=".csv,text/csv" className="hidden" onChange={pilihBerkas} />
            <Button variant="sekunder" onClick={() => berkas.current?.click()}>
              <Upload className="h-4 w-4" aria-hidden="true" /> Impor CSV
            </Button>
            <Button onClick={() => setDialog({ id: null, isian: { nama: "", jenis: "sekolah", lat: "", lng: "", radiusM: 200, tambahanSkor: 10 } })}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Tambah Lokasi
            </Button>
          </>
        }
      />

      <Kartu
        judul="Peta lokasi penting"
        ket="Lingkaran menunjukkan radius pengaruh. Aduan di dalamnya mendapat tambahan skor."
        kanan={
          <div className="hidden flex-wrap gap-3 text-[12px] text-fg-muted-strong md:flex">
            {(["rumah_sakit", "sekolah", "jalan_utama", "lainnya"] as const).map((j) => (
              <span key={j} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: GAYA_LOKASI[j].warna }} aria-hidden="true" />
                {JENIS_LOKASI[j].label}
              </span>
            ))}
          </div>
        }
      >
        <PetaPengaturan
          titik={titikPeta}
          onPilih={(id) => {
            const l = lokasi.find((x) => x.id === id);
            if (l) {
              setCari(l.nama);
              paging.reset();
            }
          }}
          className="mt-4 h-[300px]"
        />
      </Kartu>

      <div className="space-y-3">
        {/* Baris 1: cari + jumlah baris sejajar; baris 2: filter jenis */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <KotakCari
            nilai={cari}
            onUbah={(v) => {
              setCari(v);
              paging.reset();
            }}
            placeholder="Cari nama lokasi atau kecamatan…"
          />
          <JumlahBaris nilai={paging.per} onUbah={paging.ubahPer} pilihan={[8, 10, 25, 50]} />
        </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter jenis">
            {(
              [
                ["semua", "Semua"],
                ["sekolah", "Sekolah"],
                ["rumah_sakit", "Rumah sakit & puskesmas"],
                ["jalan_utama", "Jalan utama"],
                ["lainnya", "Fasilitas umum"],
              ] as const
            ).map(([j, l]) => (
              <Pil
                grup="lokasi"
                key={j}
                aktif={filter === j}
                onClick={() => {
                  setFilter(j);
                  paging.reset();
                }}
              >
                {l} ({hitung(j)})
              </Pil>
            ))}
          </div>
      </div>

      <section className={cn(KELAS_KARTU, "overflow-hidden")}>
        {tampil.length === 0 ? (
          <EmptyState
            ikon={<MapPin className="h-6 w-6" aria-hidden="true" />}
            judul={lokasi.length ? "Lokasi tidak ditemukan" : "Belum ada lokasi penting"}
            deskripsi={lokasi.length ? "Ubah kata kunci atau filter jenis." : "Tambahkan sekolah, rumah sakit, atau jalan utama."}
          />
        ) : (
          <>
            <div>
              <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
                <thead className={KELAS_KEPALA_TABEL}>
                  <tr>
                    <KepalaUrut label="No." kolom="no" urut={urut} onUrut={ubahUrut} className="w-16 pl-5" />
                    <KepalaUrut label="Nama lokasi" kolom="nama" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Jenis" kolom="jenis" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Radius pengaruh" kolom="radius" urut={urut} onUrut={ubahUrut} rataKanan />
                    <KepalaUrut label="Tambahan skor" kolom="skor" urut={urut} onUrut={ubahUrut} rataKanan />
                    <th className={cn(KELAS_TH, "pr-5 text-right")}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paging.isi.map((l, i) => (
                    <tr key={l.id} className={cn(KELAS_BARIS, "border-b border-border last:border-b-0")} style={gayaBarisMasuk(i)}>
                      <td className={cn(KELAS_NO, "pl-5")}>{nomor(l)}</td>
                      <td className={KELAS_TD}>
                        <span className="block font-medium text-fg">{l.nama}</span>
                        <span className="block text-[12px] text-fg-muted">{l.kecamatanNama ? `Kec. ${l.kecamatanNama}` : "Di luar batas kecamatan"}</span>
                      </td>
                      <td className={KELAS_TD}>
                        <span className={cn("inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold", JENIS_LOKASI[l.jenis].kelas)}>
                          {JENIS_LOKASI[l.jenis].label}
                        </span>
                      </td>
                      <td className={cn(KELAS_TD, "text-right tabular-nums text-fg-muted-strong")}>{l.radiusM} m</td>
                      <td className={cn(KELAS_TD, "text-right font-semibold tabular-nums text-fg")}>+{l.tambahanSkor}</td>
                      <td className={cn(KELAS_TD, "pr-5 text-right")}>
                        <Button
                          variant="sekunder"
                          size="sm"
                          onClick={() =>
                            setDialog({
                              id: l.id,
                              isian: {
                                nama: l.nama,
                                jenis: l.jenis,
                                lat: l.lat.toFixed(6),
                                lng: l.lng.toFixed(6),
                                radiusM: l.radiusM,
                                tambahanSkor: l.tambahanSkor,
                              },
                            })
                          }
                        >
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
            <div className="border-t border-border px-5 py-3">
              <Pagination {...paging.props} />
            </div>
          </>
        )}
      </section>

      <ResponsiveDialog
        terbuka={!!dialog}
        onTutup={() => setDialog(null)}
        ukuran="lg"
        judul={dialog?.id ? "Edit Lokasi" : "Tambah Lokasi"}
        deskripsi="Aduan dalam radius pengaruh mendapat tambahan skor prioritas."
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            {dialog?.id ? (
              <Button
                variant="ghost"
                className="text-status-bahaya-fg"
                onClick={() => {
                  const l = lokasi.find((x) => x.id === dialog.id) ?? null;
                  setDialog(null);
                  setHapus(l);
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Hapus
              </Button>
            ) : (
              <span />
            )}
            <span className="flex gap-2">
              <Button variant="sekunder" onClick={() => setDialog(null)} disabled={memproses}>
                Batal
              </Button>
              <Button onClick={simpan} loading={memproses} disabled={!!galatIsian}>
                {dialog?.id ? "Simpan Perubahan" : "Tambah Lokasi"}
              </Button>
            </span>
          </div>
        }
      >
        {isian && (
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
            <FormField label="Nama lokasi" htmlFor="lok-nama" required>
              <Input id="lok-nama" value={isian.nama} maxLength={120} onChange={(e) => setIsi({ nama: e.target.value })} placeholder="SDN Pleburan 01" />
            </FormField>
            <FormField label="Jenis" htmlFor="lok-jenis" required>
              <Select
                id="lok-jenis"
                value={isian.jenis}
                onValueChange={(v) => setIsi({ jenis: v as JenisLokasi })}
                options={(Object.keys(JENIS_LOKASI) as JenisLokasi[]).map((j) => ({ value: j, label: JENIS_LOKASI[j].label }))}
              />
            </FormField>
            </div>
            <div>
              <p className="mb-1.5 text-[13.5px] font-semibold text-fg">Titik lokasi</p>
              <PetaPemilihTitik
                lat={isian.lat.trim() && Number.isFinite(Number(isian.lat)) ? Number(isian.lat) : null}
                lng={isian.lng.trim() && Number.isFinite(Number(isian.lng)) ? Number(isian.lng) : null}
                radiusM={isian.radiusM}
                warna={JENIS_LOKASI[isian.jenis].warna}
                onPilih={(lat, lng) => setIsi({ lat: String(lat), lng: String(lng) })}
                kelasTinggi="h-[300px]"
              />
              <p className="mt-1.5 text-[12.5px] text-fg-muted">Klik peta atau geser pin untuk menentukan titik. Lingkaran menunjukkan radius pengaruh.</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Lintang (lat)" htmlFor="lok-lat" required>
                <Input id="lok-lat" inputMode="decimal" value={isian.lat} onChange={(e) => setIsi({ lat: saringKoordinat(e.target.value) })} placeholder="-6.99" />
              </FormField>
              <FormField label="Bujur (lng)" htmlFor="lok-lng" required>
                <Input id="lok-lng" inputMode="decimal" value={isian.lng} onChange={(e) => setIsi({ lng: saringKoordinat(e.target.value) })} placeholder="110.42" />
              </FormField>
              <FormField label="Radius pengaruh" htmlFor="lok-radius" required>
                <InputSatuan id="lok-radius" nilai={isian.radiusM} onUbah={(n) => setIsi({ radiusM: n })} satuan="meter" min={10} max={2000} lebar="w-full" />
              </FormField>
              <FormField label="Tambahan skor" htmlFor="lok-skor" required>
                <InputSatuan id="lok-skor" nilai={isian.tambahanSkor} onUbah={(n) => setIsi({ tambahanSkor: n })} satuan="poin" min={0} max={30} lebar="w-full" />
              </FormField>
            </div>
            {galatIsian && <p className="text-[12.5px] text-fg-muted">{galatIsian}</p>}
          </div>
        )}
      </ResponsiveDialog>

      <ResponsiveDialog
        terbuka={!!impor}
        onTutup={() => setImpor(null)}
        judul="Impor lokasi dari CSV"
        deskripsi="Kolom: nama, jenis (sekolah / rumah_sakit / jalan_utama / lainnya), lat, lng, radius_m, tambahan_skor."
        ukuran="sm"
        footer={
          <>
            <Button variant="sekunder" onClick={() => setImpor(null)} disabled={memproses}>
              Batal
            </Button>
            <Button
              loading={memproses}
              disabled={!impor || !!impor.galat}
              onClick={() =>
                impor && jalankan(() => tambahLokasiAksi({ daftar: impor.daftar }), `${impor.daftar.length} lokasi diimpor.`, () => setImpor(null))
              }
            >
              {impor && !impor.galat ? `Impor ${impor.daftar.length} lokasi` : "Impor"}
            </Button>
          </>
        }
      >
        {impor && (
          <div className="flex flex-col gap-2 text-[13.5px]">
            <p className="font-medium text-fg">{impor.nama}</p>
            {impor.galat ? (
              <p className="text-status-bahaya-fg">{impor.galat}</p>
            ) : (
              <ul className="max-h-48 overflow-y-auto rounded-control border border-border">
                {impor.daftar.slice(0, 50).map((l, i) => (
                  <li key={i} className="flex justify-between gap-2 border-b border-border px-3 py-2 last:border-b-0">
                    <span className="truncate">{l.nama}</span>
                    <span className="shrink-0 text-fg-muted">{JENIS_LOKASI[l.jenis].label}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </ResponsiveDialog>

      <ModalKonfirmasi
        terbuka={!!hapus}
        onTutup={() => setHapus(null)}
        judul={`Hapus ${hapus?.nama ?? "lokasi"}?`}
        konsekuensi="Aduan baru di sekitar lokasi ini tidak lagi mendapat tambahan skor. Skor aduan lama tidak berubah."
        labelKonfirmasi="Hapus lokasi"
        varian="bahaya"
        sedangMemproses={memproses}
        onKonfirmasi={() => {
          if (hapus) jalankan(() => hapusLokasiAksi({ id: hapus.id }), "Lokasi dihapus.", () => setHapus(null));
        }}
      />
    </>
  );
}

// ── 07e Verifikasi & Tanggapan ─────────────────────────────────────────

const OPSI_AI = AMBANG_AI.map((a) => ({ value: String(a.nilai), label: a.label }));

function PanelVerifikasi({ pengaturan, terakhir }: { pengaturan: PengaturanBerversi; terakhir: Terakhir }) {
  const { memproses, jalankan } = useAksi();
  const [isian, setIsian] = React.useState(pengaturan);
  const setAngka = (k: KunciAngka) => (v: number) => setIsian((s) => ({ ...s, [k]: v }));
  const balik = (k: "notifPelaporSelesai" | "izinGaleriWarga" | "tolakOtomatisTidakRelevan") => setIsian((s) => ({ ...s, [k]: !s[k] }));
  const { kunci, ubah } = ubahanDari(pengaturan, isian);
  const galat = [isian.radiusBuktiM, isian.radiusDuplikatM, isian.masaTanggapanHari].some((n) => !Number.isFinite(n))
    ? "Lengkapi semua angka dengan nilai yang sah."
    : null;

  return (
    <>
      <KepalaBagian judul="Verifikasi & Tanggapan" terakhir={terakhir} />

      <Kartu judul="Verifikasi bukti perbaikan" ket="Menentukan kapan bukti dari petugas lapangan lolos otomatis dan aduan berstatus Selesai.">
        <Baris label="Foto wajib langsung dari kamera" ket="Unggah dari galeri dinonaktifkan untuk petugas. Aturan inti, tidak dapat diubah.">
          <span className="flex items-center gap-3">
            <Lock className="h-4 w-4 text-fg-muted" aria-hidden="true" />
            <Saklar aktif disabled label="Foto wajib dari kamera (terkunci)" />
          </span>
        </Baris>
        <Baris label="Radius lokasi cocok" ket="Jarak maksimal foto bukti dari titik laporan." htmlFor="radius-bukti">
          <InputSatuan id="radius-bukti" nilai={isian.radiusBuktiM} onUbah={setAngka("radiusBuktiM")} satuan="meter" min={10} max={200} />
        </Baris>
        <Baris label="Keyakinan AI minimal untuk lolos otomatis" ket={'Di bawah ini, bukti masuk antrean "Perlu ditinjau admin".'} htmlFor="ambang-ai">
          <div className="w-[160px]">
            <Select id="ambang-ai" value={String(nilaiAmbangAi(tingkatAmbangAi(isian.ambangKeyakinanAi)))} onValueChange={(v) => setAngka("ambangKeyakinanAi")(Number(v))} options={OPSI_AI} />
          </div>
        </Baris>
        <Baris label="Kirim notifikasi ke pelapor saat Selesai" ket="Notifikasi berisi tautan ke Detail Laporan.">
          <Saklar aktif={isian.notifPelaporSelesai} onUbah={() => balik("notifPelaporSelesai")} label="Kirim notifikasi ke pelapor" />
        </Baris>
      </Kartu>

      <Kartu judul="Laporan warga" ket="Aturan saat warga membuat laporan baru.">
        <Baris label="Izinkan unggah foto dari galeri" ket="Lokasi diambil dari data foto atau ditandai manual di peta.">
          <Saklar aktif={isian.izinGaleriWarga} onUbah={() => balik("izinGaleriWarga")} label="Izinkan unggah foto dari galeri" />
        </Baris>
        <Baris label="Radius penggabungan laporan ganda" ket="Laporan dalam radius ini diusulkan untuk digabung." htmlFor="radius-ganda">
          <InputSatuan id="radius-ganda" nilai={isian.radiusDuplikatM} onUbah={setAngka("radiusDuplikatM")} satuan="meter" min={5} max={200} />
        </Baris>
        <Baris label="Tolak otomatis foto tidak relevan" ket="AI menolak foto yang bukan fasilitas umum. Warga tetap bisa mengisi manual.">
          <Saklar aktif={isian.tolakOtomatisTidakRelevan} onUbah={() => balik("tolakOtomatisTidakRelevan")} label="Tolak otomatis foto tidak relevan" />
        </Baris>
      </Kartu>

      <Kartu judul="Tanggapan warga" ket="Setelah aduan Selesai, pelapor dapat menilai hasilnya di Timeline Detail Laporan.">
        <Baris label="Masa tanggapan" ket="Batas waktu pelapor memberi tanggapan setelah Selesai." htmlFor="masa-tanggapan">
          <InputSatuan id="masa-tanggapan" nilai={isian.masaTanggapanHari} onUbah={setAngka("masaTanggapanHari")} satuan="hari" min={3} max={60} />
        </Baris>
        <div className="pt-3">
          <KotakInfo>
            Warga yang menilai &quot;Belum beres&quot; diarahkan ke tombol &quot;Laporkan lagi&quot; untuk membuat laporan baru yang tertaut ke aduan
            ini. Aduan lama tetap Selesai.
          </KotakInfo>
        </div>
      </Kartu>

      <BilahSimpan
        catatan={CATATAN_AUDIT}
        berubah={kunci.length > 0}
        memproses={memproses}
        galat={kunci.length ? galat : null}
        onBatal={() => setIsian(pengaturan)}
        onSimpan={() => jalankan(() => simpanPengaturanAksi({ bagian: "verifikasi", ubah, versi: pengaturan.versi }), "Pengaturan verifikasi disimpan.")}
      />
    </>
  );
}

// ── 07f Notifikasi ─────────────────────────────────────────────────────

const JENIS_NOTIF: { k: keyof PrefNotifikasi; label: string; ket: string }[] = [
  { k: "laporanBaru", label: "Laporan baru masuk", ket: "Termasuk laporan yang diinput admin lain." },
  { k: "laporanKritis", label: "Laporan Kritis", ket: "Dikirim segera, tidak menunggu ringkasan." },
  { k: "buktiDitinjau", label: "Bukti perlu ditinjau", ket: "Masuk ke antrean Verifikasi Bukti." },
  { k: "perpanjangan", label: "Permintaan perpanjangan dari OPD", ket: "Bisa disetujui atau ditolak langsung dari notifikasi." },
  { k: "lewatBatas", label: "Aduan lewat batas waktu", ket: "Dikirim sekali saat batas terlewati." },
  { k: "ringkasanHarian", label: "Ringkasan harian", ket: "Rekap jam 07.00 setiap hari." },
];

function PanelNotifikasi({ data }: { data: DataNotifikasi }) {
  const { memproses, jalankan } = useAksi();
  const [pref, setPref] = React.useState(data.pref);
  const berubah = (Object.keys(pref) as (keyof PrefNotifikasi)[]).some((k) => pref[k] !== data.pref[k]);
  const balik = (k: keyof PrefNotifikasi) => setPref((p) => ({ ...p, [k]: !p[k] }));

  const SALURAN: { k: keyof PrefNotifikasi; label: string; ket: string; nonaktif?: boolean }[] = [
    { k: "browser", label: "Notifikasi browser", ket: "Aktif di perangkat ini." },
    { k: "email", label: "Email", ket: data.email ?? "Email akun belum tersedia", nonaktif: !data.email },
    { k: "whatsapp", label: "WhatsApp", ket: data.hp ?? "Nomor HP belum diisi di Profil", nonaktif: !data.hp },
  ];

  return (
    <>
      <Kartu judul="Kirim notifikasi saat" ket="Pemberitahuan untuk akun admin ini.">
        {JENIS_NOTIF.map((n) => (
          <Baris key={n.k} label={n.label} ket={n.ket}>
            <Saklar aktif={pref[n.k]} onUbah={() => balik(n.k)} label={n.label} />
          </Baris>
        ))}
      </Kartu>

      <Kartu judul="Saluran" ket="Ke mana notifikasi dikirim selain di aplikasi.">
        {SALURAN.map((s) => (
          <Baris key={s.k} label={s.label} ket={s.ket}>
            <Saklar aktif={pref[s.k] && !s.nonaktif} disabled={s.nonaktif} onUbah={() => balik(s.k)} label={s.label} />
          </Baris>
        ))}
      </Kartu>

      <BilahSimpan
        catatan="Pengaturan ini hanya berlaku untuk akun Anda."
        berubah={berubah}
        memproses={memproses}
        onBatal={() => setPref(data.pref)}
        onSimpan={() => jalankan(() => simpanPrefNotifikasiAksi(pref), "Preferensi notifikasi disimpan.")}
      />
    </>
  );
}
