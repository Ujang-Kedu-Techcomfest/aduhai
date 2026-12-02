"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Gauge, Layers, MapPin, Map as IkonPeta, Plus, ShieldCheck, Trash2 } from "lucide-react";
import {
  hapusLokasiAksi,
  simpanPengaturanAksi,
  tambahLokasiAksi,
  ubahKategoriAksi,
} from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { Badge, Button, EmptyState, FormField, Input, ModalKonfirmasi, Select, useToast } from "@/components/ui";
import type {
  JenisLokasi,
  KategoriAdmin,
  KecamatanAdmin,
  LokasiPentingAdmin,
  PengaturanLengkap,
} from "@/server/dal/admin-kelola";
import { HalamanAdmin, KELAS_BARIS, KELAS_KARTU, KepalaHalaman, gayaBarisMasuk } from "./halaman-admin";

export type TabPengaturan = "prioritas" | "kategori" | "wilayah" | "lokasi" | "verifikasi";

const MENU: { id: TabPengaturan; label: string; ket: string; ikon: typeof Gauge }[] = [
  { id: "prioritas", label: "Prioritas & Batas Waktu", ket: "Bobot skor dan target selesai", ikon: Gauge },
  { id: "kategori", label: "Kategori Aduan", ket: "Kategori yang bisa dipilih warga", ikon: Layers },
  { id: "wilayah", label: "Wilayah", ket: "Kecamatan dan batas wilayah", ikon: IkonPeta },
  { id: "lokasi", label: "Lokasi Penting", ket: "Sekolah, rumah sakit, jalan utama", ikon: MapPin },
  { id: "verifikasi", label: "Verifikasi & Tanggapan", ket: "Ambang AI, GPS, masa tanggapan", ikon: ShieldCheck },
];

const LABEL_JENIS: Record<JenisLokasi, string> = {
  sekolah: "Sekolah",
  rumah_sakit: "Rumah sakit",
  jalan_utama: "Jalan utama",
  lainnya: "Lainnya",
};

type Hasil = { ok: true } | { ok: false; pesan: string };

function useAksi() {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const jalankan = React.useCallback(
    (fn: () => Promise<Hasil>, sukses: string, lalu?: () => void) =>
      mulai(async () => {
        const h = await fn();
        if (!h.ok) return tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        tampilkanToast({ jenis: "sukses", pesan: sukses });
        lalu?.();
        router.refresh();
      }),
    [router, tampilkanToast],
  );
  return { memproses, jalankan };
}

export function PengaturanAdmin({
  tabAwal,
  pengaturan,
  kategori,
  kecamatan,
  lokasi,
}: {
  tabAwal: TabPengaturan;
  pengaturan: PengaturanLengkap;
  kategori: KategoriAdmin[];
  kecamatan: KecamatanAdmin[];
  lokasi: LokasiPentingAdmin[];
}) {
  const [tab, setTab] = React.useState<TabPengaturan>(tabAwal);
  const pilih = (t: TabPengaturan) => {
    setTab(t);
    window.history.replaceState(null, "", `?tab=${t}`);
  };

  return (
    <HalamanAdmin>
      <KepalaHalaman judul="Pengaturan" deskripsi="Atur aturan sistem: prioritas, kategori, wilayah, lokasi penting, dan ambang verifikasi." />

      <div className="grid items-start gap-6 lg:grid-cols-[280px_1fr]">
        <nav aria-label="Bagian pengaturan" className={cn(KELAS_KARTU, "p-2 lg:sticky lg:top-6")}>
          <ul className="flex flex-col gap-1">
            {MENU.map((m) => {
              const aktif = tab === m.id;
              const Ikon = m.ikon;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => pilih(m.id)}
                    aria-current={aktif ? "page" : undefined}
                    className="group relative flex w-full cursor-pointer items-start gap-3 rounded-control px-3 py-2.5 text-left transition-colors hover:bg-subtle"
                  >
                    {aktif && (
                      <motion.span
                        layoutId="indikator-pengaturan"
                        transition={{ type: "spring", stiffness: 500, damping: 40 }}
                        className="absolute inset-0 rounded-control border border-selection-border bg-selection-bg"
                        aria-hidden="true"
                      />
                    )}
                    <Ikon className={cn("relative mt-0.5 h-[18px] w-[18px] shrink-0 transition-colors", aktif ? "text-brand" : "text-fg-muted group-hover:text-brand")} strokeWidth={2} aria-hidden="true" />
                    <span className="relative min-w-0">
                      <span className={cn("block text-[14px] font-medium", aktif ? "text-brand" : "text-fg")}>{m.label}</span>
                      <span className="block text-[12.5px] text-fg-muted">{m.ket}</span>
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
            className="min-w-0"
          >
            {tab === "prioritas" && (
              <PanelPrioritas key={JSON.stringify([pengaturan, kategori.map((k) => k.batasWaktuHari)])} pengaturan={pengaturan} kategori={kategori} />
            )}
            {tab === "kategori" && <PanelKategori kategori={kategori} />}
            {tab === "wilayah" && <PanelWilayah kecamatan={kecamatan} />}
            {tab === "lokasi" && <PanelLokasi lokasi={lokasi} />}
            {tab === "verifikasi" && <PanelVerifikasi key={JSON.stringify(pengaturan)} pengaturan={pengaturan} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </HalamanAdmin>
  );
}

function KepalaPanel({ judul, ket }: { judul: string; ket: string }) {
  return (
    <div className="border-b border-border px-5 py-4">
      <h2 className="text-[16px] font-semibold text-fg">{judul}</h2>
      <p className="mt-0.5 text-[13px] text-fg-muted">{ket}</p>
    </div>
  );
}

/** Bilah Batal/Simpan yang meluncur masuk hanya saat ada perubahan. */
function BilahSimpan({ tampil, memproses, onBatal, onSimpan, galat }: { tampil: boolean; memproses: boolean; onBatal: () => void; onSimpan: () => void; galat?: string | null }) {
  return (
    <AnimatePresence>
      {tampil && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          className="sticky bottom-4 z-10 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-card px-4 py-3 shadow-[0_16px_32px_-12px_rgb(15_44_89/0.3)]"
        >
          <span className={cn("text-[13.5px]", galat ? "font-medium text-status-bahaya-fg" : "text-fg-muted-strong")}>{galat ?? "Ada perubahan yang belum disimpan."}</span>
          <span className="flex gap-2">
            <Button variant="sekunder" onClick={onBatal} disabled={memproses}>Batal</Button>
            <Button onClick={onSimpan} loading={memproses} disabled={!!galat}>Simpan perubahan</Button>
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function InputAngka({
  id,
  nilai,
  onUbah,
  min,
  max,
  satuan,
  langkah = 1,
}: {
  id: string;
  nilai: number;
  onUbah: (n: number) => void;
  min: number;
  max: number;
  satuan: string;
  langkah?: number;
}) {
  return (
    <div className="relative w-36">
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={langkah}
        value={Number.isFinite(nilai) ? nilai : ""}
        onChange={(e) => onUbah(e.target.valueAsNumber)}
        className="pr-14 tabular-nums"
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-fg-muted">{satuan}</span>
    </div>
  );
}

const BOBOT: { k: keyof PengaturanLengkap; label: string; ket: string; warna: string }[] = [
  { k: "bobotKeparahan", label: "Keparahan kerusakan", ket: "Dinilai AI dari foto (1–5)", warna: "bg-brand" },
  { k: "bobotLokasiPenting", label: "Dekat lokasi penting", ket: "Sekolah, rumah sakit, jalan utama", warna: "bg-accent-gold" },
  { k: "bobotPelapor", label: "Jumlah pelapor", ket: "Makin banyak warga melapor, makin tinggi", warna: "bg-kinerja-sedang-bar" },
  { k: "bobotUmur", label: "Umur laporan", ket: "Penuh setelah 14 hari", warna: "bg-kinerja-rendah-bar" },
];

function PanelPrioritas({ pengaturan, kategori }: { pengaturan: PengaturanLengkap; kategori: KategoriAdmin[] }) {
  const { memproses, jalankan } = useAksi();
  const [bobot, setBobot] = React.useState(pengaturan);
  const [batas, setBatas] = React.useState<Record<string, number>>(() => Object.fromEntries(kategori.map((k) => [k.id, k.batasWaktuHari])));

  const total = BOBOT.reduce((s, b) => s + (Number(bobot[b.k]) || 0), 0);
  const ubahBobot = BOBOT.some((b) => bobot[b.k] !== pengaturan[b.k]);
  const ubahBatas = kategori.filter((k) => batas[k.id] !== k.batasWaktuHari);
  const galat =
    total !== 100
      ? `Jumlah bobot ${total}% — harus tepat 100%.`
      : ubahBatas.some((k) => !(batas[k.id] >= 1 && batas[k.id] <= 90))
        ? "Batas waktu 1–90 hari."
        : null;

  function simpan() {
    jalankan(async () => {
      if (ubahBobot) {
        const h = await simpanPengaturanAksi(Object.fromEntries(BOBOT.map((b) => [b.k, bobot[b.k]])));
        if (!h.ok) return h;
      }
      for (const k of ubahBatas) {
        const h = await ubahKategoriAksi({ id: k.id, batasWaktuHari: batas[k.id] });
        if (!h.ok) return h;
      }
      return { ok: true };
    }, "Pengaturan prioritas disimpan. Skor aduan baru memakai bobot ini.");
  }

  return (
    <div className="flex flex-col gap-6">
      <section className={KELAS_KARTU}>
        <KepalaPanel judul="Bobot skor prioritas" ket="Skor 0–100 menentukan urutan antrean Laporan Masuk. Jumlah keempat bobot harus 100%." />
        <div className="flex flex-col gap-5 p-5">
          <div>
            <div className="flex h-3 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
              {BOBOT.map((b) => (
                <motion.span key={b.k} className={cn("h-full", b.warna)} animate={{ width: `${Math.min(100, Number(bobot[b.k]) || 0)}%` }} transition={{ type: "spring", stiffness: 300, damping: 32 }} />
              ))}
            </div>
            <p className={cn("mt-2 text-right text-[13px] font-semibold tabular-nums transition-colors", total === 100 ? "text-status-sukses-fg" : "text-status-bahaya-fg")}>
              Total {total}%
            </p>
          </div>
          {BOBOT.map((b) => (
            <div key={b.k} className="grid items-center gap-3 sm:grid-cols-[1fr_220px_80px]">
              <label htmlFor={`bobot-${b.k}`} className="flex items-start gap-2.5">
                <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", b.warna)} aria-hidden="true" />
                <span>
                  <span className="block text-[14px] font-medium text-fg">{b.label}</span>
                  <span className="block text-[12.5px] text-fg-muted">{b.ket}</span>
                </span>
              </label>
              <input
                id={`bobot-${b.k}`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={Number(bobot[b.k]) || 0}
                onChange={(e) => setBobot((s) => ({ ...s, [b.k]: e.target.valueAsNumber }))}
                className="w-full cursor-pointer accent-brand"
              />
              <span className="text-right text-[15px] font-semibold tabular-nums text-fg">{bobot[b.k]}%</span>
            </div>
          ))}
          <p className="text-[12.5px] text-fg-muted">Tingkat: Kritis ≥ 80 · Tinggi 60–79 · Sedang 40–59 · Rendah &lt; 40.</p>
        </div>
      </section>

      <section className={KELAS_KARTU}>
        <KepalaPanel judul="Batas waktu penyelesaian" ket="Target hari sejak disposisi, per kategori. Dipakai untuk menghitung aduan lewat batas waktu." />
        <ul className="divide-y divide-border">
          {kategori.map((k, i) => (
            <li key={k.id} className={cn("flex flex-wrap items-center justify-between gap-3 px-5 py-3", KELAS_BARIS)} style={gayaBarisMasuk(i)}>
              <label htmlFor={`batas-${k.id}`} className="min-w-0">
                <span className="block text-[14px] font-medium text-fg">{k.nama}</span>
                <span className="block text-[12.5px] text-fg-muted">{k.opd ? `Ditangani ${k.opd}` : "Belum ada OPD"}</span>
              </label>
              <InputAngka id={`batas-${k.id}`} nilai={batas[k.id]} onUbah={(n) => setBatas((s) => ({ ...s, [k.id]: n }))} min={1} max={90} satuan="hari" />
            </li>
          ))}
        </ul>
      </section>

      <BilahSimpan
        tampil={ubahBobot || ubahBatas.length > 0}
        memproses={memproses}
        galat={galat}
        onBatal={() => {
          setBobot(pengaturan);
          setBatas(Object.fromEntries(kategori.map((k) => [k.id, k.batasWaktuHari])));
        }}
        onSimpan={simpan}
      />
    </div>
  );
}

function Saklar({ aktif, onUbah, label, disabled }: { aktif: boolean; onUbah: () => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={aktif}
      aria-label={label}
      disabled={disabled}
      onClick={onUbah}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-[var(--duration-cepat)] disabled:cursor-wait disabled:opacity-60",
        aktif ? "bg-brand" : "bg-border-control",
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

function PanelKategori({ kategori }: { kategori: KategoriAdmin[] }) {
  const { memproses, jalankan } = useAksi();
  return (
    <section className={KELAS_KARTU}>
      <KepalaPanel judul="Kategori aduan" ket="Kategori nonaktif tidak bisa dipilih warga saat melapor. Aduan lama tetap tersimpan." />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[14px]">
          <thead className="border-b border-border bg-subtle/60 text-[12.5px] text-fg-muted-strong">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">Kategori</th>
              <th scope="col" className="px-4 py-3 font-semibold">OPD penanggung jawab</th>
              <th scope="col" className="px-4 py-3 font-semibold">Batas waktu</th>
              <th scope="col" className="px-4 py-3 font-semibold">Total aduan</th>
              <th scope="col" className="px-5 py-3 font-semibold">Aktif</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {kategori.map((k, i) => (
              <tr key={k.id} className={KELAS_BARIS} style={gayaBarisMasuk(i)}>
                <td className="px-5 py-3">
                  <span className={cn("block font-medium", k.aktif ? "text-fg" : "text-fg-muted")}>{k.nama}</span>
                  <span className="block font-mono text-[12px] text-fg-muted">{k.kode}</span>
                </td>
                <td className="px-4 py-3 text-fg-muted-strong">{k.opd ?? <span className="text-status-bahaya-fg">Belum ada OPD</span>}</td>
                <td className="px-4 py-3 tabular-nums">{k.batasWaktuHari} hari</td>
                <td className="px-4 py-3 tabular-nums">{k.jumlahAduan}</td>
                <td className="px-5 py-3">
                  <Saklar
                    aktif={k.aktif}
                    disabled={memproses}
                    label={`${k.aktif ? "Nonaktifkan" : "Aktifkan"} ${k.nama}`}
                    onUbah={() => jalankan(() => ubahKategoriAksi({ id: k.id, aktif: !k.aktif }), `${k.nama} ${k.aktif ? "dinonaktifkan" : "diaktifkan"}.`)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PanelWilayah({ kecamatan }: { kecamatan: KecamatanAdmin[] }) {
  const lengkap = kecamatan.filter((k) => k.adaBatas).length;
  return (
    <section className={KELAS_KARTU}>
      <KepalaPanel
        judul={`Wilayah kerja · ${kecamatan.length} kecamatan`}
        ket={`Batas kecamatan dipakai untuk menentukan kecamatan setiap laporan dan lapisan peta. ${lengkap}/${kecamatan.length} sudah memiliki batas wilayah.`}
      />
      {kecamatan.length === 0 ? (
        <EmptyState ikon={<IkonPeta className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />} judul="Belum ada data kecamatan" deskripsi="Jalankan seed data wilayah." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[14px]">
            <thead className="border-b border-border bg-subtle/60 text-[12.5px] text-fg-muted-strong">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">Kecamatan</th>
                <th scope="col" className="px-4 py-3 font-semibold">Batas wilayah</th>
                <th scope="col" className="px-4 py-3 font-semibold">Aduan aktif</th>
                <th scope="col" className="px-4 py-3 font-semibold">Warga</th>
                <th scope="col" className="px-5 py-3 font-semibold">Petugas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {kecamatan.map((k, i) => (
                <tr key={k.id} className={KELAS_BARIS} style={gayaBarisMasuk(i)}>
                  <td className="px-5 py-3 font-medium text-fg">Kec. {k.nama}</td>
                  <td className="px-4 py-3">
                    <Badge tone={k.adaBatas ? "sukses" : "menunggu"}>{k.adaBatas ? "Tersedia" : "Belum ada"}</Badge>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{k.aduanAktif}</td>
                  <td className="px-4 py-3 tabular-nums">{k.warga}</td>
                  <td className={cn("px-5 py-3 tabular-nums", k.petugas === 0 && k.aduanAktif > 0 && "font-semibold text-status-bahaya-fg")}>{k.petugas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PanelLokasi({ lokasi }: { lokasi: LokasiPentingAdmin[] }) {
  const { memproses, jalankan } = useAksi();
  const kosong = { nama: "", jenis: "sekolah" as JenisLokasi, lat: "", lng: "", radiusM: "100" };
  const [isian, setIsian] = React.useState(kosong);
  const [hapus, setHapus] = React.useState<LokasiPentingAdmin | null>(null);
  const [formTerbuka, setFormTerbuka] = React.useState(false);

  function tambah(e: React.FormEvent) {
    e.preventDefault();
    jalankan(
      () => tambahLokasiAksi({ nama: isian.nama, jenis: isian.jenis, lat: Number(isian.lat), lng: Number(isian.lng), radiusM: Number(isian.radiusM) }),
      `${isian.nama} ditambahkan.`,
      () => {
        setIsian(kosong);
        setFormTerbuka(false);
      },
    );
  }

  return (
    <section className={KELAS_KARTU}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 className="text-[16px] font-semibold text-fg">Lokasi penting · {lokasi.length}</h2>
          <p className="mt-0.5 text-[13px] text-fg-muted">Aduan dalam radius lokasi ini mendapat tambahan skor prioritas.</p>
        </div>
        <Button size="sm" variant={formTerbuka ? "sekunder" : "utama"} onClick={() => setFormTerbuka((v) => !v)}>
          <Plus className={cn("h-4 w-4 transition-transform duration-[var(--duration-cepat)]", formTerbuka && "rotate-45")} strokeWidth={2.25} aria-hidden="true" />
          {formTerbuka ? "Tutup" : "Tambah lokasi"}
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {formTerbuka && (
          <motion.form
            onSubmit={tambah}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-b border-border bg-subtle/50"
          >
            <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_120px]">
              <FormField label="Nama lokasi" htmlFor="lok-nama" required>
                <Input id="lok-nama" value={isian.nama} onChange={(e) => setIsian((s) => ({ ...s, nama: e.target.value }))} placeholder="SDN Pedurungan 01" required minLength={3} maxLength={120} />
              </FormField>
              <FormField label="Jenis" htmlFor="lok-jenis" required>
                <Select id="lok-jenis" value={isian.jenis} onValueChange={(v) => setIsian((s) => ({ ...s, jenis: v as JenisLokasi }))} options={Object.entries(LABEL_JENIS).map(([value, label]) => ({ value, label }))} />
              </FormField>
              <FormField label="Lintang (lat)" htmlFor="lok-lat" required>
                <Input id="lok-lat" type="number" step="any" min={-90} max={90} value={isian.lat} onChange={(e) => setIsian((s) => ({ ...s, lat: e.target.value }))} placeholder="-6.99" required />
              </FormField>
              <FormField label="Bujur (lng)" htmlFor="lok-lng" required>
                <Input id="lok-lng" type="number" step="any" min={-180} max={180} value={isian.lng} onChange={(e) => setIsian((s) => ({ ...s, lng: e.target.value }))} placeholder="110.42" required />
              </FormField>
              <FormField label="Radius (m)" htmlFor="lok-radius" required>
                <Input id="lok-radius" type="number" min={10} max={1000} value={isian.radiusM} onChange={(e) => setIsian((s) => ({ ...s, radiusM: e.target.value }))} required />
              </FormField>
            </div>
            <div className="flex justify-end px-5 pb-5">
              <Button type="submit" loading={memproses}>Simpan lokasi</Button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {lokasi.length === 0 ? (
        <EmptyState ikon={<MapPin className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />} judul="Belum ada lokasi penting" deskripsi="Tambahkan sekolah, rumah sakit, atau jalan utama agar aduan di sekitarnya diprioritaskan." />
      ) : (
        <ul className="divide-y divide-border">
          {lokasi.map((l, i) => (
            <li key={l.id} className={cn("group flex items-center gap-3 px-5 py-3", KELAS_BARIS)} style={gayaBarisMasuk(i)}>
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand">
                <MapPin className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium text-fg">{l.nama}</span>
                <span className="block text-[12.5px] tabular-nums text-fg-muted">
                  {LABEL_JENIS[l.jenis]} · radius {l.radiusM} m · {l.lat.toFixed(5)}, {l.lng.toFixed(5)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setHapus(l)}
                aria-label={`Hapus ${l.nama}`}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-control text-fg-muted opacity-70 transition-[background-color,color,opacity,transform] duration-[var(--duration-cepat)] hover:bg-status-bahaya-bg hover:text-status-bahaya-fg group-hover:opacity-100 active:scale-[0.92]"
              >
                <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ModalKonfirmasi
        terbuka={hapus !== null}
        onTutup={() => setHapus(null)}
        catatanWajib={false}
        sedangMemproses={memproses}
        judul={hapus ? `Hapus ${hapus.nama}?` : ""}
        konsekuensi="Aduan baru di sekitar lokasi ini tidak lagi mendapat tambahan skor. Skor aduan lama tidak berubah."
        labelKonfirmasi="Hapus"
        onKonfirmasi={() => {
          if (hapus) jalankan(() => hapusLokasiAksi({ id: hapus.id }), `${hapus.nama} dihapus.`, () => setHapus(null));
        }}
      />
    </section>
  );
}

const ATURAN: { k: keyof PengaturanLengkap; label: string; ket: string; min: number; max: number; satuan: string; persen?: boolean }[] = [
  { k: "ambangKeyakinanAi", label: "Ambang keyakinan AI", ket: "Di bawah ambang ini bukti masuk Verifikasi Bukti admin.", min: 50, max: 95, satuan: "%", persen: true },
  { k: "radiusBuktiM", label: "Radius lokasi bukti", ket: "[Sistem] Foto bukti harus diambil sedekat ini dari titik laporan.", min: 10, max: 200, satuan: "m" },
  { k: "akurasiGpsMaksM", label: "Akurasi GPS maksimum", ket: "[Sistem] Foto ditolak bila akurasi GPS HP lebih buruk dari ini.", min: 10, max: 200, satuan: "m" },
  { k: "batasFotoUlangHari", label: "Batas foto ulang", ket: "Waktu petugas mengirim foto ulang setelah diminta admin.", min: 1, max: 14, satuan: "hari" },
  { k: "radiusDuplikatM", label: "Radius laporan serupa", ket: "Laporan dalam radius ini ditandai kemungkinan duplikat.", min: 5, max: 200, satuan: "m" },
  { k: "masaTanggapanHari", label: "Masa tanggapan warga", ket: "Setelah Selesai, warga dapat menilai hasil selama periode ini.", min: 3, max: 60, satuan: "hari" },
  { k: "ambangBelumBeres", label: "Ambang 'Belum beres'", ket: "Jumlah tanggapan tanpa foto yang otomatis membuka kembali aduan.", min: 1, max: 10, satuan: "warga" },
  { k: "radiusVerifikasiWargaM", label: "Radius tanggapan warga", ket: "Warga yang menilai harus berada dalam radius ini.", min: 50, max: 5000, satuan: "m" },
];

function PanelVerifikasi({ pengaturan }: { pengaturan: PengaturanLengkap }) {
  const { memproses, jalankan } = useAksi();
  const keTampil = React.useCallback(
    (p: PengaturanLengkap) => Object.fromEntries(ATURAN.map((a) => [a.k, a.persen ? Math.round(Number(p[a.k]) * 100) : Number(p[a.k])])) as Record<string, number>,
    [],
  );
  const [nilai, setNilai] = React.useState(() => keTampil(pengaturan));
  const awal = keTampil(pengaturan);
  const berubah = ATURAN.filter((a) => nilai[a.k] !== awal[a.k]);
  const salah = ATURAN.find((a) => !(nilai[a.k] >= a.min && nilai[a.k] <= a.max));

  return (
    <div className="flex flex-col gap-6">
      <section className={KELAS_KARTU}>
        <KepalaPanel judul="Verifikasi bukti & tanggapan warga" ket="AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto. Keaslian dijaga sistem (kamera langsung, GPS, jam server)." />
        <ul className="divide-y divide-border">
          {ATURAN.map((a, i) => (
            <li key={a.k} className={cn("flex flex-wrap items-center justify-between gap-3 px-5 py-3.5", KELAS_BARIS)} style={gayaBarisMasuk(i)}>
              <label htmlFor={`atur-${a.k}`} className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[14px] font-medium text-fg">
                  {a.label}
                  {nilai[a.k] !== awal[a.k] && <span className="h-1.5 w-1.5 rounded-full bg-accent-gold animate-[aduhai-muncul_200ms_var(--ease-out)_both]" aria-label="diubah" />}
                </span>
                <span className="block text-[12.5px] text-fg-muted">{a.ket}</span>
              </label>
              <InputAngka id={`atur-${a.k}`} nilai={nilai[a.k]} onUbah={(n) => setNilai((s) => ({ ...s, [a.k]: n }))} min={a.min} max={a.max} satuan={a.satuan} />
            </li>
          ))}
        </ul>
      </section>
      <BilahSimpan
        tampil={berubah.length > 0}
        memproses={memproses}
        galat={salah ? `${salah.label}: ${salah.min}–${salah.max} ${salah.satuan}.` : null}
        onBatal={() => setNilai(awal)}
        onSimpan={() =>
          jalankan(
            () => simpanPengaturanAksi(Object.fromEntries(berubah.map((a) => [a.k, a.persen ? nilai[a.k] / 100 : nilai[a.k]]))),
            "Aturan verifikasi disimpan.",
          )
        }
      />
    </div>
  );
}
