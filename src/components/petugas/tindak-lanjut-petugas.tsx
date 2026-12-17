"use client";

import * as React from "react";
import Link from "next/link";
import { Camera, CheckCircle2, Search } from "lucide-react";
import { Thumbnail } from "@/components/admin/thumbnail";
import { formatJenisKerusakan } from "@/components/opd/halaman-opd";
import { EmptyState, TombolFotoZoom } from "@/components/ui";
import type { TugasPetugas } from "@/server/dal/petugas";
import type { InfoTampilanPetugas } from "@/server/dal/petugas-tampilan";
import {
  BadgeStatusPetugas,
  HeaderUtamaHp,
  PilPrioritasPetugas,
  TeksSisaHariPetugas,
  formatTanggalPenuh,
} from "./halaman-petugas";

export type ItemTindakLanjutPetugas = TugasPetugas & {
  catatanAdmin: string | null;
};

export function TindakLanjutPetugasClient({
  daftar,
  infoAduan,
}: {
  daftar: ItemTindakLanjutPetugas[];
  infoAduan: Record<string, InfoTampilanPetugas>;
}) {
  const [cari, setCari] = React.useState("");
  const q = cari.trim().toLowerCase();

  const tersaring = React.useMemo(() => {
    if (!q) return daftar;
    return daftar.filter((t) => {
      const info = infoAduan[t.id];
      return [t.kode, t.kategoriNama, info?.jenisKerusakan, t.alamat, info?.kecamatanNama]
        .some((v) => v?.toLowerCase().includes(q));
    });
  }, [daftar, q, infoAduan]);

  return (
    <div>
      {/* App Bar HP sesuai Figma M13 ("Foto ulang") */}
      <HeaderUtamaHp judul="Foto ulang" />

      <div className="space-y-4 px-4 pt-4 lg:space-y-5 lg:px-0 lg:pt-0">
        {/* Judul Desktop (D04 Perlu Tindak Lanjut) */}
        <div className="hidden lg:block">
          <h1 className="text-[28px] font-bold tracking-tight text-fg">Perlu Tindak Lanjut</h1>
          <p className="mt-1 text-[14px] text-fg-muted">
            Aduan yang foto buktinya diminta ulang oleh admin dan perlu segera dikerjakan.
          </p>
        </div>

        {/* Toolbar pencarian + pil Minta foto ulang (Desktop D04) */}
        <div className="hidden items-center gap-3 lg:flex">
          <div className="relative w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
              strokeWidth={2}
              aria-hidden="true"
            />
            <input
              type="search"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari nomor aduan atau alamat…"
              aria-label="Cari nomor aduan atau alamat"
              className="h-10 w-full rounded-control border border-border bg-card pl-10 pr-3.5 text-[14px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>
          <span className="inline-flex h-10 items-center rounded-full bg-brand px-4 text-[13px] font-semibold text-fg-inverse">
            Minta foto ulang ({daftar.length})
          </span>
        </div>

        {/* Banner penjelasan sesuai M13 & D04 */}
        <div className="rounded-card border border-[#FCD34D] bg-attention-bg px-4 py-3 text-[13px] leading-relaxed text-attention-fg lg:px-5">
          <span className="lg:hidden">
            Foto bukti yang diminta ulang admin. Ambil foto baru dari lokasi sebelum batas waktu.
          </span>
          <span className="hidden lg:inline">
            Admin meminta foto ulang karena bukti belum cukup jelas. Ambil foto baru dari HP di titik yang sama.
          </span>
        </div>

        {tersaring.length === 0 ? (
          <div className="rounded-card border border-border bg-card p-8 shadow-card">
            <EmptyState
              ikon={<CheckCircle2 className="h-6 w-6" strokeWidth={1.8} />}
              judul="Tidak ada permintaan foto ulang"
              deskripsi={
                q
                  ? "Tidak ada tugas foto ulang yang cocok dengan kata kunci pencarian."
                  : "Semua bukti perbaikan Anda sudah lolos atau sedang menunggu tinjauan."
              }
            />
          </div>
        ) : (
          <ul className="space-y-4">
            {tersaring.map((t) => {
              const info = infoAduan[t.id];
              const judul = formatJenisKerusakan(info?.jenisKerusakan, t.kategoriNama);
              const lokasi = [t.alamat, info?.kecamatanNama].filter(Boolean).join(", ");
              const catatan =
                t.catatanAdmin?.trim() || "Sudut foto berbeda dari foto warga, ulangi dari arah yang sama.";

              return (
                <li
                  key={t.id}
                  className="rounded-card border border-border bg-card p-4 shadow-card lg:p-5"
                >
                  {/* ── Tata letak HP (M13): thumbnail + judul + pil + kotak alasan + 2 tombol ── */}
                  <div className="lg:hidden">
                    <div className="flex items-start gap-3.5">
                      {info?.fotoUrl ? (
                        <TombolFotoZoom
                          foto={[{ src: info.fotoUrl, label: `Foto laporan ${t.kode}` }]}
                          ariaLabel={`Perbesar foto ${t.kode}`}
                          className="inline-flex shrink-0 rounded-control"
                        >
                          <Thumbnail url={info.fotoUrl} ukuran="besar" />
                        </TombolFotoZoom>
                      ) : (
                        <Thumbnail url={null} ukuran="besar" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[16px] font-bold text-fg">{judul}</p>
                        <p className="mt-0.5 truncate text-[13px] text-fg-muted">{lokasi || t.kode}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <BadgeStatusPetugas status="foto_ulang" />
                          <span className="inline-flex items-center rounded-full bg-[#FFEDD5] px-2.5 py-0.5">
                            <TeksSisaHariPetugas sisaHari={t.sisaHari} />
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3.5 rounded-[10px] bg-subtle px-3.5 py-2.5 text-[13px] leading-relaxed text-fg-muted-strong">
                      Admin: {catatan}
                    </div>

                    <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                      <Link
                        href={`/petugas/aduan/${t.id}?dari=tindak-lanjut`}
                        className="inline-flex h-11 items-center justify-center rounded-[10px] border border-border bg-card px-3 text-[14px] font-semibold text-fg transition-colors hover:bg-subtle"
                      >
                        Lihat detail
                      </Link>
                      <Link
                        href={`/petugas/bukti/${t.id}`}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-brand px-3 text-[14px] font-semibold text-fg-inverse transition-colors hover:bg-brand/92"
                      >
                        <Camera className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        Foto Ulang
                      </Link>
                    </div>
                  </div>

                  {/* ── Tata letak Desktop (D04) ── */}
                  <div className="hidden items-center justify-between gap-5 lg:flex">
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      {info?.fotoUrl ? (
                        <TombolFotoZoom
                          foto={[{ src: info.fotoUrl, label: `Foto laporan ${t.kode}` }]}
                          ariaLabel={`Perbesar foto ${t.kode}`}
                          className="inline-flex shrink-0 rounded-control"
                        >
                          <Thumbnail url={info.fotoUrl} ukuran="besar" />
                        </TombolFotoZoom>
                      ) : (
                        <Thumbnail url={null} ukuran="besar" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold tracking-wider text-status-bahaya-fg uppercase">
                          Minta Foto Ulang
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2.5">
                          <p className="text-[16px] font-bold text-fg">
                            {t.kode} · {judul}
                          </p>
                          <PilPrioritasPetugas skor={t.skorPrioritas} />
                        </div>
                        <p className="mt-1 text-[13px] text-fg-muted-strong">Admin: {catatan}</p>
                        <p className="mt-1 text-[12.5px] text-fg-muted">
                          {lokasi ? `${lokasi} · ` : ""}
                          {t.targetSelesai
                            ? `Foto ulang sebelum ${formatTanggalPenuh(t.targetSelesai)}`
                            : "Segera ambil foto ulang di lokasi"}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={`/petugas/aduan/${t.id}?dari=tindak-lanjut`}
                      className="inline-flex h-10 shrink-0 items-center justify-center rounded-control bg-brand px-4 text-[13.5px] font-semibold text-fg-inverse transition-colors hover:bg-brand/92"
                    >
                      Lihat Detail
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
