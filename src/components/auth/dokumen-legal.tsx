"use client";

import * as React from "react";
import { Button, ResponsiveDialog } from "@/components/ui";
import { TAUTAN } from "./gaya";

export type JenisDokumenLegal = "ketentuan" | "privasi";

/**
 * Tautan "Ketentuan Layanan" dan "Kebijakan Privasi" yang tebal & dapat diklik,
 * membuka dokumen ringkas di ResponsiveDialog (modal desktop / bottom sheet HP).
 */
export function TeksDokumenLegal({
  awalan,
  akhiran,
}: {
  awalan: string;
  akhiran: string;
}) {
  const [dokumen, setDokumen] = React.useState<JenisDokumenLegal | null>(null);

  function buka(e: React.MouseEvent, jenis: JenisDokumenLegal) {
    e.preventDefault();
    e.stopPropagation();
    setDokumen(jenis);
  }

  return (
    <>
      {awalan}
      <button
        type="button"
        onClick={(e) => buka(e, "ketentuan")}
        className={TAUTAN}
      >
        Ketentuan Layanan
      </button>{" "}
      dan{" "}
      <button
        type="button"
        onClick={(e) => buka(e, "privasi")}
        className={TAUTAN}
      >
        Kebijakan Privasi
      </button>
      {akhiran}

      <ResponsiveDialog
        terbuka={dokumen !== null}
        onTutup={() => setDokumen(null)}
        judul={
          dokumen === "privasi"
            ? "Kebijakan Privasi ADUHAI"
            : "Ketentuan Layanan ADUHAI"
        }
        deskripsi="Pemerintah Kota Semarang · Layanan Pengaduan Infrastruktur Publik"
        ukuran="lg"
        footer={
          <Button
            variant="utama"
            onClick={() => setDokumen(null)}
            className="w-full sm:w-auto"
          >
            Mengerti &amp; Tutup
          </Button>
        }
      >
        {dokumen === "ketentuan" ? <IsiKetentuan /> : <IsiKebijakanPrivasi />}
      </ResponsiveDialog>
    </>
  );
}

function IsiKetentuan() {
  return (
    <div className="space-y-4 text-[13.5px] leading-relaxed text-fg">
      <section className="space-y-1.5">
        <h3 className="font-semibold text-fg">1. Tujuan Layanan</h3>
        <p className="text-fg-muted-strong">
          ADUHAI (Aduan &amp; Hasil Analisis Infrastruktur) digunakan untuk
          melaporkan kerusakan fasilitas umum di Kota Semarang serta memantau
          proses perbaikan hingga terbukti tuntas.
        </p>
      </section>
      <section className="space-y-1.5">
        <h3 className="font-semibold text-fg">2. Keabsahan Akun &amp; Laporan</h3>
        <p className="text-fg-muted-strong">
          Pelapor wajib menggunakan identitas asli (NIK 16 digit dan nomor HP
          aktif) serta mengirim foto kerusakan nyata di lokasi. Laporan palsu,
          duplikat disengaja, atau konten tidak relevan dapat ditolak oleh
          sistem atau Admin Kota.
        </p>
      </section>
      <section className="space-y-1.5">
        <h3 className="font-semibold text-fg">3. Jejak Audit &amp; Penilaian</h3>
        <p className="text-fg-muted-strong">
          Seluruh perubahan status aduan tercatat secara permanen dan tidak dapat
          dihapus. Setelah status Selesai, pelapor memiliki waktu 14 hari untuk
          menilai hasil perbaikan atau mengajukan laporan ulang bila belum beres.
        </p>
      </section>
    </div>
  );
}

/** Isi Kebijakan Privasi; dipakai di dialog ini dan halaman publik /privasi. */
export function IsiKebijakanPrivasi() {
  return (
    <div className="space-y-4 text-[13.5px] leading-relaxed text-fg">
      <section className="space-y-1.5">
        <h3 className="font-semibold text-fg">1. Data yang Dikumpulkan</h3>
        <p className="text-fg-muted-strong">
          ADUHAI mengumpulkan nama lengkap, NIK, nomor HP, email, wilayah
          domisili, serta koordinat GPS dan foto kerusakan untuk keperluan
          verifikasi dan tindak lanjut oleh dinas terkait. Bila Anda masuk
          dengan Google, ADUHAI menerima nama, alamat email, dan foto profil
          dari akun Google Anda; foto profil tidak digunakan maupun ditampilkan.
        </p>
      </section>
      <section className="space-y-1.5">
        <h3 className="font-semibold text-fg">2. Perlindungan Identitas Publik</h3>
        <p className="text-fg-muted-strong">
          NIK, nomor HP, dan nama lengkap pelapor disamarkan pada papan publik.
          Wajah maupun pelat nomor kendaraan pada foto publik diburamkan sebelum
          ditampilkan ke masyarakat umum.
        </p>
      </section>
      <section className="space-y-1.5">
        <h3 className="font-semibold text-fg">3. Hak Pemilik Data (UU PDP)</h3>
        <p className="text-fg-muted-strong">
          Pengguna dapat mengajukan pembaruan atau penghapusan data pribadi
          melalui admin. Riwayat aduan fasilitas umum tetap dipertahankan
          dalam bentuk anonim untuk akuntabilitas layanan publik.
        </p>
      </section>
      <section className="space-y-1.5">
        <h3 className="font-semibold text-fg">4. Penyimpanan Data</h3>
        <p className="text-fg-muted-strong">
          Data disimpan di server Supabase wilayah Singapura. Data disimpan
          selama akun Anda aktif dan selama diperlukan untuk menindaklanjuti
          laporan. Anda dapat meminta admin menghapus akun Anda.
        </p>
      </section>
      <section className="space-y-1.5">
        <h3 className="font-semibold text-fg">5. Kontak</h3>
        <p className="text-fg-muted-strong">
          Pertanyaan seputar privasi dapat disampaikan melalui halaman Bantuan
          di /bantuan.
        </p>
      </section>
    </div>
  );
}
