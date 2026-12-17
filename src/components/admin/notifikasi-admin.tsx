"use client";

import * as React from "react";
import Link from "next/link";
import { gayaIkonNotif } from "@/components/ui/ikon-notif";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { AlertTriangle, Bell, CheckCheck, Clock, Inbox, RotateCcw, Scale, SlidersHorizontal } from "lucide-react";
import { putuskanPerpanjanganAksi, simpanPrefNotifikasiAksi, tandaiSemuaDibacaAksi } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { Button, EmptyState, useToast } from "@/components/ui";
import type { DataNotifikasiAdmin } from "@/server/dal/notifikasi-admin";
import type { PrefNotifikasi } from "@/server/dal/admin-kelola";
import { HalamanAdmin, KELAS_KARTU, KELAS_TOMBOL_SEKUNDER, KepalaHalaman } from "./halaman-admin";

type Kelompok = "laporan" | "bukti" | "persetujuan" | "batas" | "lain";

/** Kategori notifikasi tersimpan (kolom `kategori`) → tab filter admin. */
const KELOMPOK_TERSIMPAN: Record<string, Kelompok> = {
  laporan: "laporan",
  verifikasi_bukti: "bukti",
  persetujuan: "persetujuan",
  batas_waktu: "batas",
};
type Filter = "semua" | "belum" | Exclude<Kelompok, "lain">;

type Item = {
  id: string;
  kelompok: Kelompok;
  waktu: string;
  judul: string;
  isi?: string;
  ikon: React.ElementType;
  nada: "kuning" | "biru" | "merah" | "hijau" | "abu";
  /** Kelas warna ikon langsung (mengalahkan `nada`), dipakai notifikasi tersimpan. */
  kelasIkon?: string;
  /** Butuh keputusan / belum dibaca: tampil di "Hari ini" dengan titik kuning. */
  belum: boolean;
  aksi?: React.ReactNode;
};

const NADA: Record<Item["nada"], string> = {
  kuning: "bg-status-menunggu-bg text-status-menunggu-fg",
  biru: "bg-brand-soft text-brand",
  merah: "bg-status-bahaya-bg text-status-bahaya-fg",
  hijau: "bg-status-sukses-bg text-status-sukses-fg",
  abu: "bg-subtle text-fg-muted-strong",
};

const TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
const HARI = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });

const RELATIF = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });

/** Waktu relatif seperti portal OPD & Petugas: "9 jam lalu", "kemarin", "6 hari lalu". */
function relatif(iso: string, sekarang: number) {
  const detik = (new Date(iso).getTime() - sekarang) / 1000;
  const satuan: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [u, n] of satuan) {
    if (Math.abs(detik) >= n) return RELATIF.format(Math.round(detik / n), u).replace("kemarin dulu", "2 hari lalu").replace(" yang lalu", " lalu");
  }
  return "baru saja";
}

function grupWaktu(iso: string, sekarang: number) {
  const h = HARI.format(new Date(iso));
  if (h === HARI.format(sekarang)) return "Hari ini";
  if (h === HARI.format(sekarang - 86400000)) return "Kemarin";
  return "Sebelumnya";
}

export function NotifikasiAdmin({ data, pref: prefAwal, sekarang }: { data: DataNotifikasiAdmin; pref: PrefNotifikasi; sekarang: number }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [sedang, setSedang] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<Filter>("semua");
  const [pref, setPref] = React.useState(prefAwal);

  const putuskan = (id: string, setujui: boolean, label: string) => {
    setSedang(id);
    mulai(async () => {
      const h = await putuskanPerpanjanganAksi({ perpanjanganId: id, setujui });
      setSedang(null);
      if (!h.ok) return tampilkanToast({ jenis: "gagal", pesan: h.pesan });
      tampilkanToast({ jenis: "sukses", pesan: setujui ? `Perpanjangan ${label} disetujui.` : `Perpanjangan ${label} ditolak.` });
      router.refresh();
    });
  };

  const items: Item[] = [
    ...data.perpanjangan.map<Item>((p) => ({
      id: `pj-${p.id}`,
      kelompok: "persetujuan",
      waktu: p.dibuatPada,
      judul: `Permintaan perpanjangan: ${p.aduan.kategoriNama} (${p.aduan.kode})`,
      isi: [`${p.opdSingkatan ?? "OPD"} meminta +${p.tambahanHari} hari`, p.alasan && `alasan: ${p.alasan}`, p.targetSaatIni && `target saat ini ${TGL.format(new Date(p.targetSaatIni))}`]
        .filter(Boolean)
        .join(" · "),
      ikon: Clock,
      nada: "kuning",
      belum: true,
      aksi: (
        <>
          <Button variant="sekunder" size="sm" disabled={memproses} onClick={() => putuskan(p.id, false, p.aduan.kode)}>
            Tolak
          </Button>
          <Button size="sm" loading={memproses && sedang === p.id} disabled={memproses} onClick={() => putuskan(p.id, true, p.aduan.kode)}>
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Setujui +{p.tambahanHari} hari
          </Button>
        </>
      ),
    })),
    ...(data.masuk.jumlah > 0
      ? [
          {
            id: "masuk",
            kelompok: "laporan",
            waktu: data.masuk.terbaru ?? new Date(sekarang).toISOString(),
            judul: `${data.masuk.jumlah} laporan baru menunggu verifikasi`,
            isi: data.masuk.teratas
              ? `Prioritas tertinggi: ${data.masuk.teratas.kategori} · skor ${data.masuk.teratas.skor}${data.masuk.teratas.kecamatan ? ` · Kec. ${data.masuk.teratas.kecamatan}` : ""}`
              : undefined,
            ikon: Inbox,
            nada: "biru",
            belum: true,
            aksi: (
              <Link href="/admin/laporan-masuk" className={cn(KELAS_TOMBOL_SEKUNDER, "h-8 px-3 text-[13px]")}>
                Buka Laporan Masuk
              </Link>
            ),
          } satisfies Item,
        ]
      : []),
    ...data.bukti.map<Item>((b) => ({
      id: `bk-${b.sengketaId}`,
      kelompok: "bukti",
      waktu: b.dibuatPada,
      judul: `Bukti perlu ditinjau: ${b.aduan.kategoriNama}${b.aduan.opdNama ? ` (${b.aduan.opdNama})` : ""}`,
      isi: [b.aduan.kode, b.alasan && `AI ragu: ${b.alasan}`].filter(Boolean).join(" · "),
      ikon: Scale,
      nada: "merah",
      belum: true,
      aksi: (
        <Link href="/admin/verifikasi-bukti" className={cn(KELAS_TOMBOL_SEKUNDER, "h-8 px-3 text-[13px]")}>
          Tinjau
        </Link>
      ),
    })),
    ...(data.lewatBatas.jumlah > 0
      ? [
          {
            id: "lewat",
            kelompok: "batas",
            waktu: data.lewatBatas.terbaru ?? new Date(sekarang).toISOString(),
            judul: `${data.lewatBatas.jumlah} aduan melewati batas waktu`,
            isi: data.lewatBatas.terlama
              ? `Terlama: ${data.lewatBatas.terlama.kategori} (${data.lewatBatas.terlama.kode})${data.lewatBatas.terlama.opd ? ` · ${data.lewatBatas.terlama.opd}` : ""} · lewat ${data.lewatBatas.terlama.hariLewat} hari`
              : undefined,
            ikon: AlertTriangle,
            nada: "merah",
            belum: false,
            aksi: (
              <Link href="/admin/kinerja" className={cn(KELAS_TOMBOL_SEKUNDER, "h-8 px-3 text-[13px]")}>
                Lihat Kinerja OPD
              </Link>
            ),
          } satisfies Item,
        ]
      : []),
    ...data.dibukaKembali.map<Item>((u) => ({
      id: `ul-${u.id}`,
      kelompok: "laporan",
      waktu: u.waktu,
      judul: `Aduan dibuka kembali: ${u.kategori}`,
      isi: [u.kode, u.alamat, "warga menilai belum beres"].filter(Boolean).join(" · "),
      ikon: RotateCcw,
      nada: "merah",
      belum: false,
    })),
    ...data.tersimpan.map<Item>((n) => {
      const gaya = gayaIkonNotif(n.jenis, n.judul);
      return {
      id: `n-${n.id}`,
      kelompok: KELOMPOK_TERSIMPAN[n.kategori] ?? "lain",
      waktu: n.waktu,
      judul: n.judul,
      isi: n.isi ?? undefined,
      ikon: gaya.Ikon,
      nada: "abu",
      kelasIkon: gaya.kelas,
      belum: !n.dibaca,
      aksi: n.tautan ? (
        <Link href={n.tautan} className={cn(KELAS_TOMBOL_SEKUNDER, "h-8 px-3 text-[13px]")}>
          Buka
        </Link>
      ) : undefined,
      };
    }),
  ].sort((a, b) => Number(b.belum) - Number(a.belum) || b.waktu.localeCompare(a.waktu));

  const hitung = (f: Filter) => items.filter((i) => cocok(i, f)).length;
  const tampil = items.filter((i) => cocok(i, filter));
  const grup = ["Hari ini", "Kemarin", "Sebelumnya"]
    .map((g) => ({ g, isi: tampil.filter((i) => grupWaktu(i.waktu, sekarang) === g) }))
    .filter((x) => x.isi.length);
  const adaTersimpanBelum = data.tersimpan.some((n) => !n.dibaca);

  const FILTER: { v: Filter; label: string }[] = [
    { v: "semua", label: "Semua" },
    { v: "belum", label: "Belum dibaca" },
    { v: "laporan", label: "Laporan" },
    { v: "bukti", label: "Verifikasi bukti" },
    { v: "persetujuan", label: "Persetujuan OPD" },
    { v: "batas", label: "Batas waktu" },
  ];

  const ubahPref = (k: keyof PrefNotifikasi) => {
    const baru = { ...pref, [k]: !pref[k] };
    setPref(baru);
    mulai(async () => {
      const h = await simpanPrefNotifikasiAksi(baru);
      if (!h.ok) {
        setPref(pref);
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
      }
    });
  };

  return (
    <HalamanAdmin>
      <KepalaHalaman
        judul="Notifikasi"
        deskripsi="Hal yang membutuhkan perhatian atau keputusan Anda."
        aksi={
          <>
            <button
              type="button"
              disabled={!adaTersimpanBelum || memproses}
              onClick={() =>
                mulai(async () => {
                  const h = await tandaiSemuaDibacaAksi();
                  if (!h.ok) return tampilkanToast({ jenis: "gagal", pesan: h.pesan });
                  tampilkanToast({ jenis: "sukses", pesan: "Semua notifikasi ditandai dibaca." });
                  router.refresh();
                })
              }
              className={cn(KELAS_TOMBOL_SEKUNDER, "disabled:cursor-not-allowed disabled:opacity-50")}
            >
              <CheckCheck className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Tandai Semua Dibaca
            </button>
            <Link href="/admin/pengaturan?tab=notifikasi" className={KELAS_TOMBOL_SEKUNDER}>
              <SlidersHorizontal className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Pengaturan Notifikasi
            </Link>
          </>
        }
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter notifikasi">
        {FILTER.map((f) => {
          const n = hitung(f.v);
          const aktif = filter === f.v;
          return (
            <button
              key={f.v}
              type="button"
              aria-pressed={aktif}
              onClick={() => setFilter(f.v)}
              className={cn(
                "relative h-9 cursor-pointer rounded-full border px-4 text-[13px] font-medium transition-colors duration-[var(--duration-cepat)] active:scale-[0.97]",
                aktif ? "border-brand text-white" : "border-border bg-card text-fg hover:bg-subtle",
              )}
            >
              {aktif && (
                <motion.span
                  layoutId="pil-notifikasi"
                  className="absolute inset-0 rounded-full bg-brand"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  aria-hidden="true"
                />
              )}
              <span className="relative">
                {f.label}
                {f.v !== "semua" && n > 0 ? ` (${n})` : ""}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[1fr_300px]">
        <section aria-label="Daftar notifikasi" className={KELAS_KARTU}>
          {grup.length === 0 ? (
            <EmptyState
              className="rounded-none border-0"
              ikon={<Bell className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
              judul="Tidak ada notifikasi"
              deskripsi={filter === "semua" ? "Semua beres. Notifikasi baru akan muncul di sini." : "Tidak ada notifikasi untuk filter ini."}
            />
          ) : (
            grup.map(({ g, isi }) => (
              <div key={g}>
                <h2 className="border-b border-border px-5 pb-2 pt-4 text-[11.5px] font-semibold uppercase tracking-wide text-fg-muted">{g}</h2>
                <ul className="divide-y divide-border">
                  {isi.map((i, idx) => {
                    const Ikon = i.ikon;
                    return (
                      <li
                        key={i.id}
                        className={cn("flex gap-3 px-5 py-4 animate-[aduhai-muncul_320ms_var(--ease-out)_both]", i.belum && "bg-page")}
                        style={{ animationDelay: `${Math.min(idx, 10) * 25}ms` }}
                      >
                        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-control", i.kelasIkon ?? NADA[i.nada])}>
                          <Ikon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className={cn("text-[14px] text-fg", i.belum && "font-semibold")}>{i.judul}</p>
                            <span className="flex shrink-0 items-center gap-2 text-[12px] tabular-nums text-fg-muted">
                              {relatif(i.waktu, sekarang)}
                              {i.belum && <span className="h-2 w-2 rounded-full bg-accent-gold" aria-label="Belum dibaca" />}
                            </span>
                          </div>
                          {i.isi && <p className="mt-0.5 text-[12.5px] text-fg-muted">{i.isi}</p>}
                          {i.aksi && <div className="mt-2.5 flex flex-wrap gap-2">{i.aksi}</div>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </section>

        <aside className={cn(KELAS_KARTU, "px-5 py-4")}>
          <h2 className="text-[15px] font-semibold text-fg">Kirim juga ke</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {(
              [
                ["email", "Email dinas"],
                ["whatsapp", "WhatsApp"],
                ["ringkasanHarian", "Ringkasan harian 07.00"],
                ["laporanBaru", "Notifikasi laporan baru"],
              ] as const
            ).map(([k, label]) => (
              <li key={k} className="flex items-center justify-between gap-3 text-[13.5px] text-fg">
                {label}
                <button
                  type="button"
                  role="switch"
                  aria-checked={pref[k]}
                  aria-label={label}
                  onClick={() => ubahPref(k)}
                  className={cn(
                    "relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-[var(--duration-cepat)]",
                    pref[k] ? "bg-brand" : "bg-border-control",
                  )}
                >
                  <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] duration-200", pref[k] ? "left-[22px]" : "left-0.5")} />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-fg-muted">Notifikasi aksi (perpanjangan, verifikasi bukti) selalu dikirim dan tidak bisa dimatikan.</p>
        </aside>
      </div>
    </HalamanAdmin>
  );
}

function cocok(i: Item, f: Filter) {
  if (f === "semua") return true;
  if (f === "belum") return i.belum;
  return i.kelompok === f;
}
