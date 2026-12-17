"use client";

import * as React from "react";
import { Download, Smartphone, X } from "lucide-react";
import { Button, ResponsiveDialog, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { usePwa } from "./pwa-provider";

export type PeranBannerPwa = "publik" | "warga" | "admin" | "opd" | "petugas";

const KUNCI_TUTUP_SESI = "aduhai_pwa_tutup_sesi";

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

const langgananKosong = () => () => {};

/**
 * Banner inline pemasangan aplikasi (PWA) untuk halaman Beranda seluruh peran.
 * Otomatis tersembunyi saat aplikasi sudah berjalan dalam mode terpasang (`standalone`),
 * serta dapat disembunyikan sementara untuk sesi browser saat ini.
 */
export function BannerPasangPwa({
  peran,
  className,
}: {
  peran: PeranBannerPwa;
  className?: string;
}) {
  const { tampilkanToast } = useToast();
  const { sudahTerpasang, pasangLangsung } = usePwa();
  const [ditutupSesiIni, setDitutupSesiIni] = React.useState(false);
  const [bukaPanduan, setBukaPanduan] = React.useState(false);
  const [memasang, setMemasang] = React.useState(false);

  const diBrowser = React.useSyncExternalStore(
    langgananKosong,
    () => true,
    () => false,
  );
  const tertutupDiSesi = React.useSyncExternalStore(
    langgananKosong,
    () => {
      try {
        return window.sessionStorage.getItem(KUNCI_TUTUP_SESI) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );

  if (!diBrowser || sudahTerpasang || ditutupSesiIni || tertutupDiSesi) {
    return null;
  }

  const salinan = SALINAN_PERAN[peran];

  async function handlePasang() {
    setMemasang(true);
    try {
      const hasil = await pasangLangsung();
      if (hasil === "accepted") {
        tampilkanToast({
          jenis: "sukses",
          pesan: "ADUHAI berhasil dipasang di perangkat Anda.",
        });
      } else if (hasil === "unsupported") {
        setBukaPanduan(true);
      }
    } finally {
      setMemasang(false);
    }
  }

  function handleSembunyikan() {
    setDitutupSesiIni(true);
    try {
      window.sessionStorage.setItem(KUNCI_TUTUP_SESI, "1");
    } catch {
      // Abaikan bila sessionStorage dibatasi browser.
    }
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
            loading={memasang}
            onClick={handlePasang}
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
        terbuka={bukaPanduan}
        onTutup={() => setBukaPanduan(false)}
        judul="Pasang ADUHAI di Perangkat"
        deskripsi="Tambahkan ADUHAI ke layar utama atau desktop agar dapat dibuka langsung seperti aplikasi."
        ukuran="sm"
        footer={
          <Button type="button" onClick={() => setBukaPanduan(false)} className="w-full sm:w-auto">
            Mengerti
          </Button>
        }
      >
        <div className="space-y-3 text-[13.5px] text-fg-muted-strong">
          <div className="rounded-control border border-border bg-subtle/60 p-3.5">
            <p className="font-semibold text-fg">Android (Chrome)</p>
            <p className="mt-1 text-[13px] text-fg-muted">
              Ketuk ikon menu tiga titik di kanan atas browser, lalu pilih{" "}
              <strong>Tambahkan ke layar utama</strong> atau <strong>Instal aplikasi</strong>.
            </p>
          </div>
          <div className="rounded-control border border-border bg-subtle/60 p-3.5">
            <p className="font-semibold text-fg">iPhone / iPad (Safari)</p>
            <p className="mt-1 text-[13px] text-fg-muted">
              Ketuk tombol <strong>Bagikan</strong> di bilah Safari, lalu pilih{" "}
              <strong>Tambahkan ke Layar Utama</strong>.
            </p>
          </div>
          <div className="rounded-control border border-border bg-subtle/60 p-3.5">
            <p className="font-semibold text-fg">Laptop / PC (Chrome &amp; Edge)</p>
            <p className="mt-1 text-[13px] text-fg-muted">
              Klik ikon <strong>Instal</strong> di ujung kanan bilah alamat browser, atau buka menu browser →{" "}
              <strong>Simpan dan bagikan → Instal ADUHAI</strong>.
            </p>
          </div>
        </div>
      </ResponsiveDialog>
    </>
  );
}
