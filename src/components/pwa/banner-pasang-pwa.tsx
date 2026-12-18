"use client";

import * as React from "react";
import { Download, Info, Laptop, Smartphone, X } from "lucide-react";
import { Button, ResponsiveDialog, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { usePwa } from "./pwa-provider";

export type PeranBannerPwa = "publik" | "warga" | "admin" | "opd" | "petugas";
type PerangkatPwa = "android" | "ios" | "desktop";


const SALINAN_PERAN: Record<PeranBannerPwa, { judul: string; deskripsi: string }> = {
  publik: {
    judul: "Pasang aplikasi ADUHAI di perangkat Anda",
    deskripsi: "Pantau peta kerusakan infrastruktur dan progres penanganan lebih cepat dari layar utama.",
  },
  warga: {
    judul: "Pasang aplikasi ADUHAI di perangkat Anda",
    deskripsi: "Buat laporan baru, pantau status perbaikan, dan beri penilaian lebih praktis seperti aplikasi.",
  },
  admin: {
    judul: "Pasang aplikasi ADUHAI di perangkat Anda",
    deskripsi: "Buka dashboard verifikasi dan pemantauan aduan Kota Semarang langsung dari layar utama.",
  },
  opd: {
    judul: "Pasang aplikasi ADUHAI di perangkat Anda",
    deskripsi: "Akses antrean tugas masuk, disposisi petugas, dan peta kerja OPD lebih cepat tanpa buka browser.",
  },
  petugas: {
    judul: "Pasang aplikasi ADUHAI di perangkat Anda",
    deskripsi: "Buka daftar tugas dan kamera bukti perbaikan langsung satu ketukan dari layar utama.",
  },
};

const KETERANGAN_PERANGKAT: Record<
  PerangkatPwa,
  { label: string; judul: string; deskripsi: string }
> = {
  android: {
    label: "HP Android",
    judul: "Aplikasi Web untuk HP Android",
    deskripsi:
      "Pasang ADUHAI ke layar utama HP Android sehingga dapat dibuka langsung satu ketukan dengan tampilan layar penuh.",
  },
  ios: {
    label: "iPhone / iPad",
    judul: "Aplikasi Web untuk iPhone / iPad",
    deskripsi:
      "Tambahkan ADUHAI ke Layar Utama iPhone atau iPad lewat Safari agar mudah diakses kapan saja.",
  },
  desktop: {
    label: "Laptop / PC",
    judul: "Aplikasi Desktop untuk Laptop / PC",
    deskripsi:
      "Pasang ADUHAI sebagai aplikasi tersendiri di komputer Anda (Windows / macOS / Linux) tanpa membuka tab browser.",
  },
};

const langgananKosong = () => () => {};

function deteksiInfoBrowser(): { perangkat: PerangkatPwa; namaBrowser: string | null } {
  if (typeof navigator === "undefined") return { perangkat: "desktop", namaBrowser: null };
  const ua = navigator.userAgent;
  const perangkat: PerangkatPwa = /iPhone|iPad|iPod/i.test(ua)
    ? "ios"
    : /Android/i.test(ua)
      ? "android"
      : "desktop";
  const namaBrowser = /OPR|Opera/i.test(ua)
    ? "Opera"
    : /Firefox/i.test(ua)
      ? "Firefox"
      : /SamsungBrowser/i.test(ua)
        ? "Samsung Internet"
        : /Safari/i.test(ua) && !/Chrome|Chromium|Edg/i.test(ua)
          ? "Safari"
          : null;
  return { perangkat, namaBrowser };
}

/**
 * Banner inline pemasangan aplikasi (PWA) untuk halaman Beranda seluruh peran.
 * Klik "Pasang Aplikasi" membuka konfirmasi pilih perangkat + tombol "Unduh & Pasang"
 * yang memicu instalasi aplikasi browser secara langsung.
 */
export function BannerPasangPwa({
  peran,
  className,
}: {
  peran: PeranBannerPwa;
  className?: string;
}) {
  const { tampilkanToast } = useToast();
  const { bisaInstallLangsung, sudahTerpasang, pasangLangsung } = usePwa();
  const [ditutup, setDitutup] = React.useState(false);
  const [bukaModal, setBukaModal] = React.useState(false);
  const [perangkatPilih, setPerangkatPilih] = React.useState<PerangkatPwa | null>(null);
  const [memasang, setMemasang] = React.useState(false);
  const [pesanBrowser, setPesanBrowser] = React.useState<string | null>(null);

  const diBrowser = React.useSyncExternalStore(
    langgananKosong,
    () => true,
    () => false,
  );

  if (!diBrowser || sudahTerpasang || ditutup) {
    return null;
  }

  const infoBrowser = deteksiInfoBrowser();
  const perangkatAktif = perangkatPilih ?? infoBrowser.perangkat;
  const infoPerangkat = KETERANGAN_PERANGKAT[perangkatAktif];
  const salinan = SALINAN_PERAN[peran];
  const siapLangsungDiSini = bisaInstallLangsung && perangkatAktif === infoBrowser.perangkat;

  function bukaDialogPasang() {
    setPerangkatPilih(null);
    setPesanBrowser(null);
    setBukaModal(true);
  }

  async function handleUnduhPasang() {
    setPesanBrowser(null);
    setMemasang(true);
    try {
      const hasil = await pasangLangsung();
      if (hasil === "accepted") {
        setBukaModal(false);
        tampilkanToast({
          jenis: "sukses",
          pesan: "ADUHAI berhasil dipasang di perangkat Anda.",
        });
      } else if (hasil === "dismissed") {
        setPesanBrowser("Pemasangan dibatalkan.");
      } else {
        if (perangkatAktif === "ios" || infoBrowser.namaBrowser === "Safari") {
          setPesanBrowser(
            "Safari tidak mengizinkan pemasangan otomatis lewat tombol. Ketuk ikon Bagikan lalu pilih Tambahkan ke Layar Utama.",
          );
        } else if (infoBrowser.namaBrowser === "Opera" || infoBrowser.namaBrowser === "Firefox") {
          setPesanBrowser(
            `Browser ${infoBrowser.namaBrowser} tidak mendukung pemasangan PWA otomatis. Buka di Google Chrome atau Microsoft Edge agar tombol ini langsung memasang aplikasi.`,
          );
        } else {
          setPesanBrowser(
            "Prompt pemasangan otomatis belum aktif di tab ini (mis. mode Samaran/Incognito atau aplikasi sudah terpasang). Klik ikon Instal di ujung kanan bilah alamat browser, atau muat ulang halaman di jendela normal.",
          );
        }
      }
    } finally {
      setMemasang(false);
    }
  }

  function handleSembunyikan() {
    setDitutup(true);
  }

  return (
    <>
      <section
        aria-label="Pasang aplikasi ADUHAI"
        className={cn(
          "flex flex-col gap-3 rounded-card border border-border bg-card px-4 py-3.5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-5",
          className,
        )}
      >
        <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-brand text-fg-inverse">
            <Smartphone className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold leading-snug text-fg">
              {salinan.judul}
            </p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">
              {salinan.deskripsi}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 pl-[54px] sm:pl-0">
          <Button
            type="button"
            size="sm"
            onClick={bukaDialogPasang}
            className="h-9 px-3.5 text-[13px]"
          >
            <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Pasang Aplikasi
          </Button>
          <button
            type="button"
            onClick={handleSembunyikan}
            aria-label="Sembunyikan banner pasang aplikasi untuk sesi ini"
            title="Sembunyikan untuk sesi ini"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-control text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
          >
            <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </section>

      <ResponsiveDialog
        terbuka={bukaModal}
        onTutup={() => setBukaModal(false)}
        judul="Pasang ADUHAI di Perangkat"
        deskripsi="Pilih jenis perangkat Anda lalu konfirmasi untuk mengunduh dan memasang aplikasi."
        ukuran="sm"
        footer={
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="sekunder"
              onClick={() => setBukaModal(false)}
              disabled={memasang}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="button"
              loading={memasang}
              onClick={handleUnduhPasang}
              className="w-full sm:w-auto"
            >
              <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Unduh &amp; Pasang
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5 text-[13.5px]">
          <div
            role="tablist"
            aria-label="Pilih perangkat"
            className="grid grid-cols-3 gap-1.5 rounded-control bg-subtle p-1"
          >
            {(["android", "ios", "desktop"] as const).map((p) => {
              const aktif = perangkatAktif === p;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={aktif}
                  onClick={() => {
                    setPerangkatPilih(p);
                    setPesanBrowser(null);
                  }}
                  className={cn(
                    "inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] px-2 text-[12.5px] font-semibold transition-colors",
                    aktif
                      ? "bg-card text-brand shadow-2xs"
                      : "text-fg-muted hover:text-fg",
                  )}
                >
                  {p === "desktop" ? (
                    <Laptop className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{KETERANGAN_PERANGKAT[p].label}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-control border border-border bg-subtle/60 p-4">
            <p className="font-semibold text-fg">{infoPerangkat.judul}</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-fg-muted-strong">
              {infoPerangkat.deskripsi}
            </p>
            {siapLangsungDiSini && (
              <p className="mt-2.5 text-[12.5px] font-medium text-brand">
                Siap dipasang langsung di perangkat ini — klik tombol Unduh &amp; Pasang di bawah.
              </p>
            )}
          </div>

          {pesanBrowser && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-control border border-border bg-card px-3.5 py-2.5 text-[12.5px] leading-relaxed text-fg-muted-strong"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />
              <span>{pesanBrowser}</span>
            </div>
          )}
        </div>
      </ResponsiveDialog>
    </>
  );
}
