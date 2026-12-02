"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Star } from "lucide-react";
import { aturTangguhWargaAksi } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { AvatarInisial, Badge, ModalKonfirmasi, useToast } from "@/components/ui";
import type { DetailWarga as DataDetailWarga } from "@/server/dal/admin-kelola";
import { HalamanAdmin, KELAS_KARTU } from "./halaman-admin";

const TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[220px_1fr] sm:gap-4">
      <dt className="text-[13.5px] text-fg-muted">{label}</dt>
      <dd className="text-[14px] font-semibold tabular-nums text-fg">{children}</dd>
    </div>
  );
}

/** 10a Detail Warga: profil tersamar + ringkasan aktivitas. Admin hanya bisa tangguhkan/pulihkan. */
export function DetailWarga({ warga }: { warga: DataDetailWarga }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [konfirmasi, setKonfirmasi] = React.useState(false);
  const total = warga.laporanUtama + warga.laporanPendukung;
  const wilayah = [warga.kecamatanNama, warga.kelurahan].filter(Boolean).join(" / ");

  return (
    <HalamanAdmin>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <AvatarInisial nama={warga.nama} ukuran="lg" className={cn("h-14 w-14 shrink-0 text-[17px]", !warga.aktif && "grayscale")} />
          <div className="min-w-0">
            <Link href="/admin/warga" className="group inline-flex items-center gap-1 text-[12.5px] text-fg-muted transition-colors hover:text-brand">
              <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-[var(--duration-cepat)] group-hover:-translate-x-0.5" strokeWidth={2} aria-hidden="true" />
              Warga
            </Link>
            <h1 className="text-[28px] font-bold leading-9 tracking-tight text-fg">{warga.nama}</h1>
            <p className="text-[13.5px] text-fg-muted">
              Warga{warga.kecamatanNama ? ` · Kec. ${warga.kecamatanNama}` : ""} · terdaftar {TANGGAL.format(new Date(warga.bergabung))}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setKonfirmasi(true)}
          className={cn(
            "inline-flex h-10 cursor-pointer items-center rounded-control border bg-card px-4 text-[14px] font-semibold transition-[background-color,transform] duration-[var(--duration-cepat)] active:scale-[0.97]",
            warga.aktif
              ? "border-status-bahaya-fg/40 text-status-bahaya-fg hover:bg-status-bahaya-bg"
              : "border-status-sukses-fg/40 text-status-sukses-fg hover:bg-status-sukses-bg",
          )}
        >
          {warga.aktif ? "Tangguhkan" : "Pulihkan akun"}
        </button>
      </header>

      <section className={cn(KELAS_KARTU, "px-5 py-4")}>
        <h2 className="border-b border-border pb-3 text-[16px] font-semibold text-fg">Profil warga</h2>
        <dl className="divide-y divide-border">
          <Baris label="Nama">{warga.nama}</Baris>
          <Baris label="NIK">{warga.nik ?? "–"}</Baris>
          <Baris label="Nomor HP">{warga.hp ?? "–"}</Baris>
          <Baris label="Email">{warga.email ?? "–"}</Baris>
          <Baris label="Kota / kecamatan / kelurahan">{wilayah ? `Kota Semarang · ${wilayah}` : "Kota Semarang"}</Baris>
          <Baris label="Terdaftar">{TANGGAL.format(new Date(warga.bergabung))}</Baris>
          <Baris label="Status">
            <Badge tone={warga.aktif ? "sukses" : "bahaya"}>{warga.aktif ? "Aktif" : "Ditangguhkan"}</Badge>
          </Baris>
        </dl>
      </section>

      <section className={cn(KELAS_KARTU, "px-5 py-4")}>
        <h2 className="border-b border-border pb-3 text-[16px] font-semibold text-fg">Aktivitas laporan</h2>
        <dl className="divide-y divide-border">
          <Baris label="Total laporan">
            {total} laporan ({warga.laporanUtama} utama, {warga.laporanPendukung} pendukung)
          </Baris>
          <Baris label="Selesai">{warga.selesai}</Baris>
          <Baris label="Ditolak admin">
            <span className={cn(warga.ditolak >= 3 && "text-status-bahaya-fg")}>{warga.ditolak}</span>
          </Baris>
          <Baris label="Tanggapan diberikan">
            {warga.beres + warga.belumBeres === 0 ? "Belum ada" : `${warga.beres} sudah beres, ${warga.belumBeres} belum beres`}
          </Baris>
          <Baris label="Rata-rata penilaian">
            {warga.rataBintang === null ? (
              "–"
            ) : (
              <span className="inline-flex items-center gap-1">
                <Star className="h-4 w-4 fill-accent-gold text-accent-gold" aria-hidden="true" />
                {warga.rataBintang.toLocaleString("id-ID")}
              </span>
            )}
          </Baris>
          <Baris label="Laporan terakhir">{warga.laporanTerakhir ? TANGGAL.format(new Date(warga.laporanTerakhir)) : "–"}</Baris>
        </dl>
      </section>

      <p className="rounded-control bg-status-info-bg px-4 py-3 text-[13px] text-status-info-fg">
        Data pribadi warga hanya terlihat oleh admin dan selalu disamarkan. Di papan publik, pelapor selalu ditampilkan tanpa nama.
      </p>

      <ModalKonfirmasi
        terbuka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        varian={warga.aktif ? "bahaya" : "utama"}
        sedangMemproses={memproses}
        judul={`${warga.aktif ? "Tangguhkan" : "Pulihkan"} akun ${warga.nama}?`}
        konsekuensi={
          warga.aktif
            ? "Warga tidak dapat masuk, melapor, atau memberi tanggapan. Laporan lamanya tetap tersimpan. Alasan dikirim ke warga."
            : "Warga dapat masuk dan melapor kembali. Alasan dikirim ke warga."
        }
        labelKonfirmasi={warga.aktif ? "Tangguhkan" : "Pulihkan"}
        labelCatatan="Alasan"
        placeholderCatatan="Mis. berulang kali mengirim laporan palsu (foto tidak relevan)…"
        minCatatan={10}
        onKonfirmasi={(alasan) =>
          new Promise<void>((selesai) => {
            mulai(async () => {
              const h = await aturTangguhWargaAksi({ wargaId: warga.id, aktif: !warga.aktif, alasan });
              if (!h.ok) tampilkanToast({ jenis: "gagal", pesan: h.pesan });
              else {
                tampilkanToast({ jenis: "sukses", pesan: `Akun ${warga.nama} ${warga.aktif ? "ditangguhkan" : "dipulihkan"}.` });
                setKonfirmasi(false);
                router.refresh();
              }
              selesai();
            });
          })
        }
      />
    </HalamanAdmin>
  );
}
