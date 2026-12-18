"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImagePlus, ThumbsUp } from "lucide-react";
import { KartuAksi, KELAS_AKSI_UTAMA } from "@/components/aduan/kartu-aksi";
import { Button, ResponsiveDialog, Textarea, useToast } from "@/components/ui";
import { siapkanFileFoto } from "@/components/warga/kompres-foto";
import { dukungAduanWargaAksi } from "./actions";

/** "Saya juga mengalami": warga lain mendukung aduan ini dengan foto dan keterangan singkat. */
export function DukungAduan({
  kode,
  sebutan,
  alamat,
  titik,
}: {
  kode: string;
  /** Jenis kerusakan atau kategori, untuk isian awal keterangan. */
  sebutan: string;
  alamat: string;
  titik: { lat: number; lng: number };
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [buka, setBuka] = React.useState(false);
  const [foto, setFoto] = React.useState<File | null>(null);
  const [pratinjau, setPratinjau] = React.useState<string | null>(null);
  const [deskripsi, setDeskripsi] = React.useState(
    `Saya juga mengalami ${sebutan.toLowerCase()} di ${alamat.split(",")[0]} dan membutuhkan penanganan segera.`,
  );
  const [sibuk, setSibuk] = React.useState(false);
  const [kodeLaporan, setKodeLaporan] = React.useState<string | null>(null);
  const isi = deskripsi.trim();
  const siapKirim = !!foto && isi.length >= 10 && isi.length <= 500;

  React.useEffect(() => () => {
    if (pratinjau) URL.revokeObjectURL(pratinjau);
  }, [pratinjau]);

  async function pilihFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const siap = await siapkanFileFoto(file);
      setFoto(siap);
      setPratinjau(URL.createObjectURL(siap));
    } catch {
      tampilkanToast({ jenis: "gagal", pesan: "Berkas gambar tidak valid. Gunakan format JPEG, PNG, atau WebP." });
    }
  }

  async function kirim() {
    if (!foto || !siapKirim) return;
    setSibuk(true);
    try {
      const fd = new FormData();
      fd.set("kode", kode);
      fd.set("foto", foto);
      fd.set("lat", String(titik.lat));
      fd.set("lng", String(titik.lng));
      fd.set("alamat", `${alamat}, Kota Semarang, Jawa Tengah`);
      fd.set("deskripsi", isi);
      const res = await dukungAduanWargaAksi(fd);
      if (!res.ok) {
        tampilkanToast({ jenis: "gagal", pesan: res.pesan });
        return;
      }
      setKodeLaporan(res.laporanKode);
      setBuka(false);
      tampilkanToast({ jenis: "sukses", pesan: `Dukungan Anda berhasil tercatat (${res.laporanKode}).` });
      router.refresh();
    } catch {
      tampilkanToast({ jenis: "gagal", pesan: "Terjadi gangguan jaringan saat mengirim dukungan." });
    } finally {
      setSibuk(false);
    }
  }

  if (kodeLaporan) {
    return (
      <KartuAksi judul="Dukungan Anda tersimpan" ket={`Tercatat dengan kode ${kodeLaporan} dan ikut menambah prioritas aduan ini.`}>
        <Link href="/warga/laporanku" className={KELAS_AKSI_UTAMA}>
          Pantau di Laporanku
        </Link>
      </KartuAksi>
    );
  }

  return (
    <>
      <KartuAksi
        judul="Anda mengalami kerusakan yang sama?"
        ket="Dukung laporan ini dengan foto dari Anda. Makin banyak pelapor, makin tinggi skor prioritasnya."
      >
        <button type="button" onClick={() => setBuka(true)} className={KELAS_AKSI_UTAMA}>
          <ThumbsUp className="h-4 w-4" aria-hidden="true" />
          Dukung laporan
        </button>
      </KartuAksi>

      <ResponsiveDialog
        terbuka={buka}
        onTutup={() => !sibuk && setBuka(false)}
        judul="Dukung laporan ini"
        deskripsi={`${kode} · ${alamat}`}
        footer={
          <>
            <Button variant="sekunder" onClick={() => setBuka(false)} disabled={sibuk}>
              Batal
            </Button>
            <Button onClick={kirim} loading={sibuk} disabled={!siapKirim}>
              Kirim dukungan
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <p className="text-[13px] font-medium text-fg-muted-strong">Foto kerusakan (wajib)</p>
            <label className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-card border border-dashed border-border-control bg-subtle text-sm font-semibold text-brand transition-colors hover:bg-selection-bg focus-within:ring-2 focus-within:ring-brand">
              {pratinjau ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pratinjau} alt="Pratinjau foto dukungan; klik untuk mengganti" className="aspect-[16/9] w-full object-cover" />
              ) : (
                <span className="flex h-28 items-center gap-2">
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                  Pilih atau ambil foto
                </span>
              )}
              <input type="file" accept="image/*" onChange={pilihFoto} className="sr-only" />
            </label>
            {pratinjau && <p className="mt-1.5 text-[12.5px] text-fg-muted">Klik foto untuk menggantinya.</p>}
          </div>
          <div>
            <label htmlFor="deskripsi-dukung" className="text-[13px] font-medium text-fg-muted-strong">
              Keterangan singkat
            </label>
            <Textarea
              id="deskripsi-dukung"
              className="mt-1.5"
              value={deskripsi}
              maxLength={500}
              rows={3}
              onChange={(e) => setDeskripsi(e.target.value)}
            />
            <p className="mt-1 text-right text-[12px] tabular-nums text-fg-muted">{isi.length}/500, minimal 10</p>
          </div>
        </div>
      </ResponsiveDialog>
    </>
  );
}
