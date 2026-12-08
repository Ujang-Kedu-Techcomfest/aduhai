"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Camera,
  CheckCheck,
  CheckCircle2,
  Clock,
  Inbox,
  Info,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import { simpanPrefNotifOpdAksi, tandaiSemuaDibacaOpdAksi } from "@/app/opd/actions";
import { cn } from "@/lib/cn";
import { Button, EmptyState, ResponsiveDialog, useToast } from "@/components/ui";
import type { ItemNotifikasiOpd, KategoriNotifOpd, PrefNotifOperator } from "@/server/dal/opd-tampilan";
import { HalamanOpd, KELAS_KARTU, KELAS_TOMBOL_SEKUNDER, KepalaHalaman, waktuRelatif } from "./halaman-opd";

type TabNotif = "semua" | "belum" | KategoriNotifOpd;

/** Keterangan cadangan bila notifikasi tidak membawa isi, agar tiap baris menjelaskan langkah berikutnya. */
function keteranganNotif(jenis: string): string {
  if (jenis.includes("foto_ulang")) return "Admin meminta petugas memotret ulang bukti. Buka untuk melihat alasannya.";
  if (jenis.includes("dibuka_kembali") || jenis.includes("ulang")) return "Warga melaporkan masalah belum beres. Tugas kembali aktif.";
  if (jenis.includes("batas")) return "Tugas mendekati atau melewati target selesai. Segera tindak lanjuti.";
  if (jenis.includes("perpanjangan")) return "Ada keputusan atas pengajuan perpanjangan batas waktu.";
  if (jenis.includes("tanggapan")) return "Warga memberi penilaian atas hasil pengerjaan.";
  if (jenis.includes("selesai") || jenis.includes("sahkan")) return "Bukti lolos pemeriksaan dan aduan dinyatakan selesai.";
  return "Tugas baru dari Admin Kota menunggu diterima dan ditugaskan.";
}

function gayaIkonNotif(jenis: string) {
  if (jenis.includes("foto_ulang")) return { Ikon: Camera, kelas: "bg-status-menunggu-bg text-status-menunggu-fg" };
  if (jenis.includes("batas")) return { Ikon: Clock, kelas: "bg-status-menunggu-bg text-status-menunggu-fg" };
  if (jenis.includes("ulang") || jenis.includes("dibuka_kembali"))
    return { Ikon: RotateCcw, kelas: "bg-status-bahaya-bg text-status-bahaya-fg" };
  if (jenis.includes("selesai")) return { Ikon: CheckCircle2, kelas: "bg-status-sukses-bg text-status-sukses-fg" };
  if (jenis.includes("tanggapan")) return { Ikon: Star, kelas: "bg-status-sukses-bg text-status-sukses-fg" };
  if (jenis.includes("perpanjangan") || jenis.includes("sahkan"))
    return { Ikon: Scale, kelas: "bg-status-info-bg text-status-info-fg" };
  return { Ikon: Inbox, kelas: "bg-status-info-bg text-status-info-fg" };
}

/** 11 Notifikasi Operator OPD (Figma `Hi-fi / Operator / 11 Notifikasi`). */
export function NotifikasiOpd({
  daftar,
  hariIniWib,
  prefAwal,
}: {
  daftar: ItemNotifikasiOpd[];
  hariIniWib: string;
  prefAwal: PrefNotifOperator;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [tab, setTab] = React.useState<TabNotif>("semua");
  const [sudahDibacaSemua, setSudahDibacaSemua] = React.useState(false);
  const [dialogPref, setDialogPref] = React.useState(false);
  const [pref, setPref] = React.useState<PrefNotifOperator>(prefAwal);
  const [sibuk, mulai] = React.useTransition();

  const itemDenganStatus = React.useMemo(
    () => daftar.map((n) => ({ ...n, dibaca: sudahDibacaSemua ? true : n.dibaca })),
    [daftar, sudahDibacaSemua],
  );

  const jumlahBelum = itemDenganStatus.filter((n) => !n.dibaca).length;

  const tersaring = itemDenganStatus.filter((n) => {
    if (tab === "belum") return !n.dibaca;
    if (tab === "semua") return true;
    return n.kategori === tab;
  });

  const grupHariIni = tersaring.filter(
    (n) => new Date(n.waktu).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) === hariIniWib,
  );
  const grupSebelumnya = tersaring.filter(
    (n) => new Date(n.waktu).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }) !== hariIniWib,
  );

  function tandaiSemua() {
    mulai(async () => {
      const h = await tandaiSemuaDibacaOpdAksi();
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      setSudahDibacaSemua(true);
      tampilkanToast({ jenis: "sukses", pesan: "Semua notifikasi ditandai sudah dibaca." });
      router.refresh();
    });
  }

  const tabs: Array<{ id: TabNotif; label: string }> = [
    { id: "semua", label: "Semua" },
    { id: "belum", label: `Belum dibaca (${jumlahBelum})` },
    { id: "tugas", label: "Tugas" },
    { id: "hasil_cek", label: "Hasil cek" },
    { id: "keputusan_admin", label: "Keputusan admin" },
  ];

  function renderKelompok(judulGrup: string, list: ItemNotifikasiOpd[]) {
    if (list.length === 0) return null;
    return (
      <div>
        <div className="border-b border-border bg-page px-5 py-2.5 text-[11.5px] font-bold uppercase tracking-[0.06em] text-fg-muted">
          {judulGrup}
        </div>
        <ul className="divide-y divide-border">
          {list.map((n) => {
            const { Ikon, kelas } = gayaIkonNotif(n.jenis);
            return (
              <li key={n.id}>
                <Link
                  href={n.tautan}
                  className={cn(
                    "group flex items-start gap-3.5 px-5 py-4 transition-colors hover:bg-subtle/60",
                    !n.dibaca && "bg-selection-bg/35",
                  )}
                >
                  <span className={cn("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-control", kelas)}>
                    <Ikon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-[14px] text-fg group-hover:text-brand", !n.dibaca ? "font-semibold" : "font-medium")}>
                      {n.judul}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-fg-muted">{n.isi || keteranganNotif(n.jenis)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-[12px] text-fg-muted">
                    <span>{waktuRelatif(new Date(n.waktu)).replace(" yang lalu", " lalu")}</span>
                    {!n.dibaca && <span className="h-2 w-2 rounded-full bg-status-bahaya-fg" aria-label="Belum dibaca" />}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <HalamanOpd>
      <KepalaHalaman
        judul="Notifikasi"
        deskripsi="Pemberitahuan tugas, hasil pemeriksaan bukti, dan keputusan admin."
        aksi={
          <>
            <button
              type="button"
              disabled={sibuk || jumlahBelum === 0}
              onClick={tandaiSemua}
              className={cn(KELAS_TOMBOL_SEKUNDER, "disabled:cursor-not-allowed disabled:opacity-50")}
            >
              <CheckCheck className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Tandai Semua Dibaca
            </button>
            <button
              type="button"
              onClick={() => setDialogPref(true)}
              className={KELAS_TOMBOL_SEKUNDER}
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Pengaturan Notifikasi
            </button>
          </>
        }
      />

      {/* Pil kategori notifikasi */}
      <div role="group" aria-label="Kategori notifikasi" className="flex flex-wrap items-center gap-2">
        {tabs.map((item) => {
          const aktif = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={aktif}
              onClick={() => setTab(item.id)}
              className={cn(
                "inline-flex h-10 cursor-pointer items-center rounded-full border px-4 text-[13px] font-medium transition-colors",
                aktif
                  ? "border-brand bg-brand font-semibold text-fg-inverse"
                  : "border-border bg-card text-fg hover:border-border-control hover:bg-subtle",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <section className={KELAS_KARTU}>
        {tersaring.length === 0 ? (
          <EmptyState
            ikon={<Bell className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
            judul="Belum ada pemberitahuan"
            deskripsi="Notifikasi disposisi tugas baru, foto ulang, dan hasil verifikasi bukti akan tampil di sini."
          />
        ) : (
          <div className="divide-y divide-border">
            {renderKelompok("Hari ini", grupHariIni)}
            {renderKelompok("Sebelumnya", grupSebelumnya)}
          </div>
        )}
      </section>

      <div className="flex items-center gap-2.5 rounded-control border border-border bg-subtle/70 px-4 py-3 text-[13px] text-fg-muted-strong">
        <Info className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
        <span>
          Notifikasi penting juga dikirim sesuai pilihan pada Pengaturan Notifikasi dan ditampilkan pada lencana sidebar.
        </span>
      </div>

      <ResponsiveDialog
        terbuka={dialogPref}
        onTutup={() => setDialogPref(false)}
        judul="Pengaturan Notifikasi"
        deskripsi="Pilih pemberitahuan operasional yang ingin Anda terima."
        ukuran="md"
        footer={
          <>
            <Button variant="sekunder" onClick={() => setDialogPref(false)} disabled={sibuk}>
              Batal
            </Button>
            <Button
              loading={sibuk}
              onClick={() =>
                mulai(async () => {
                  const h = await simpanPrefNotifOpdAksi(pref);
                  if (!h.ok) {
                    tampilkanToast({ jenis: "gagal", pesan: h.pesan });
                    return;
                  }
                  setDialogPref(false);
                  tampilkanToast({ jenis: "sukses", pesan: "Pengaturan notifikasi disimpan." });
                  router.refresh();
                })
              }
            >
              Simpan Pengaturan
            </Button>
          </>
        }
      >
        <ul className="divide-y divide-border">
          {(
            [
              { k: "tugasBaru", judul: "Tugas baru didisposisikan", ket: "Saat Admin Kota meneruskan aduan baru ke OPD Anda." },
              { k: "fotoUlang", judul: "Permintaan foto ulang", ket: "Saat admin meminta petugas mengambil ulang foto bukti." },
              { k: "hasilCek", judul: "Hasil pemeriksaan bukti & tanggapan", ket: "Saat bukti lolos verifikasi atau warga memberi penilaian." },
              { k: "batasWaktu", judul: "Peringatan batas waktu", ket: "Pengingat tugas yang tersisa ≤ 2 hari atau lewat target." },
              { k: "kendalaPetugas", judul: "Laporan kendala petugas", ket: "Saat petugas lapangan mengirim kendala dari lokasi." },
            ] as const
          ).map((item) => {
            const nyala = pref[item.k];
            return (
              <li key={item.k} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-fg">{item.judul}</p>
                  <p className="text-[12.5px] text-fg-muted">{item.ket}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={nyala}
                  aria-label={item.judul}
                  onClick={() => setPref((p) => ({ ...p, [item.k]: !p[item.k] }))}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors",
                    nyala ? "bg-brand" : "bg-border-control",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-4 w-4 rounded-full bg-card shadow transition-transform",
                      nyala ? "translate-x-6" : "translate-x-1",
                    )}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </ResponsiveDialog>
    </HalamanOpd>
  );
}
