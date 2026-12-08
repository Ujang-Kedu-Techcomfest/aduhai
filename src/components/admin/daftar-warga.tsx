"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Plus, Search, SearchX, Users } from "lucide-react";
import { aturTangguhWargaAksi } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { AvatarInisial, Badge, EmptyState, ModalKonfirmasi, Pagination, Select, useToast } from "@/components/ui";
import type { WargaAdmin } from "@/server/dal/admin-kelola";
import {
  HalamanAdmin,
  KELAS_BARIS,
  KELAS_KARTU,
  KELAS_KEPALA_TABEL,
  KELAS_TABEL,
  KELAS_TD,
  KELAS_TOMBOL_UTAMA,
  KepalaHalaman,
  KepalaKolom,
  KepalaUrut,
  gayaBarisMasuk,
  useUrutan, KELAS_WADAH_TABEL } from "./halaman-admin";
import { useKlikBaris } from "./klik-baris";

type Status = "semua" | "aktif" | "ditangguhkan";

const TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

export function DaftarWarga({ warga }: { warga: WargaAdmin[] }) {
  const klikBaris = useKlikBaris();
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [cari, setCari] = React.useState("");
  const [status, setStatus] = React.useState<Status>("semua");
  const [kecamatan, setKecamatan] = React.useState("");
  const [per, setPer] = React.useState(10);
  const [hal, setHal] = React.useState(1);
  const [tangguh, setTangguh] = React.useState<WargaAdmin | null>(null);

  const daftarKecamatan = React.useMemo(
    () => [...new Set(warga.map((w) => w.kecamatanNama).filter((k): k is string => !!k))].sort((a, b) => a.localeCompare(b, "id")),
    [warga],
  );
  const jumlah = React.useMemo(
    () => ({ semua: warga.length, aktif: warga.filter((w) => w.aktif).length, ditangguhkan: warga.filter((w) => !w.aktif).length }),
    [warga],
  );

  const tersaring = React.useMemo(() => {
    const q = cari.trim().toLowerCase();
    return warga.filter(
      (w) =>
        (status === "semua" || (status === "aktif") === w.aktif) &&
        (!kecamatan || w.kecamatanNama === kecamatan) &&
        (!q || [w.nama, w.email, w.hp, w.kelurahan].some((x) => x?.toLowerCase().includes(q))),
    );
  }, [warga, cari, status, kecamatan]);
  const { urut, ubah: ubahUrut, terurut: tampil, nomor } = useUrutan(
    tersaring,
    { kolom: "bergabung", arah: "turun" },
    {
      nama: (w) => w.nama,
      kecamatan: (w) => w.kecamatanNama,
      status: (w) => (w.aktif ? 0 : 1),
      laporan: (w) => w.laporan,
      ditolak: (w) => w.ditolak,
      bergabung: (w) => new Date(w.bergabung).getTime(),
    },
    ["laporan", "ditolak", "bergabung"],
    warga,
  );

  const totalHal = Math.max(1, Math.ceil(tampil.length / per));
  const halAman = Math.min(hal, totalHal);
  const mulaiIdx = (halAman - 1) * per;
  const ubah = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setHal(1);
  };

  return (
    <HalamanAdmin>
      <KepalaHalaman
        judul="Warga"
        deskripsi="Pantau akun warga pelapor. Data pribadi disamarkan dan tidak dapat diubah oleh admin."
        aksi={
          <Link href="/admin/warga/daftar" className={KELAS_TOMBOL_UTAMA}>
            <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            Daftarkan Warga
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" strokeWidth={2} aria-hidden="true" />
          <input
            type="search"
            value={cari}
            onChange={(e) => ubah(setCari)(e.target.value)}
            placeholder="Cari nama, email, atau kelurahan…"
            aria-label="Cari warga"
            className="h-10 w-full rounded-control border border-border-control bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-fg-muted focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </div>
        <div role="group" aria-label="Status akun" className="flex flex-wrap gap-1.5">
          {(
            [
              ["semua", "Semua"],
              ["aktif", "Terverifikasi"],
              ["ditangguhkan", "Ditangguhkan"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={status === v}
              onClick={() => ubah(setStatus)(v)}
              className={cn(
                "relative inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[14px] font-medium transition-[color,transform] duration-[var(--duration-cepat)] active:scale-[0.97]",
                status === v ? "text-fg-inverse" : "border border-border-control bg-card text-fg hover:bg-subtle",
              )}
            >
              {status === v && (
                <motion.span layoutId="pil-status-warga" transition={{ type: "spring", stiffness: 500, damping: 38 }} className="absolute inset-0 rounded-full bg-brand" aria-hidden="true" />
              )}
              <span className="relative">{label}</span>
              <span className={cn("relative text-[12px] tabular-nums", status === v ? "text-fg-inverse/80" : "text-fg-muted")}>{jumlah[v]}</span>
            </button>
          ))}
        </div>
        <div className="w-52">
          <Select
            cari
            value={kecamatan}
            onValueChange={ubah(setKecamatan)}
            placeholder="Kecamatan: Semua"
            options={[{ value: "", label: "Kecamatan: Semua" }, ...daftarKecamatan.map((k) => ({ value: k, label: k }))]}
          />
        </div>
        <label className="ml-auto flex items-center gap-2 text-[13px] text-fg-muted">
          Tampilkan
          <div className="w-20">
            <Select value={String(per)} onValueChange={(v) => ubah(setPer)(Number(v))} options={["10", "25", "50"].map((v) => ({ value: v, label: v }))} />
          </div>
          baris
        </label>
      </div>

      <section aria-label="Daftar warga" className={KELAS_KARTU}>
        {tampil.length === 0 ? (
          <EmptyState
            ikon={warga.length === 0 ? <Users className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" /> : <SearchX className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
            judul={warga.length === 0 ? "Belum ada warga terdaftar" : "Tidak ada warga yang cocok"}
            deskripsi={warga.length === 0 ? "Warga mendaftar sendiri dengan NIK dan OTP." : "Coba kata kunci lain atau ubah filter."}
          />
        ) : (
          <>
            <div>
              <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
                <thead className={KELAS_KEPALA_TABEL}>
                  <tr>
                    <KepalaUrut label="No." kolom="no" urut={urut} onUrut={ubahUrut} className="w-16" />
                    <KepalaUrut label="Warga" kolom="nama" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Kecamatan" kolom="kecamatan" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Status akun" kolom="status" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Laporan" kolom="laporan" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Ditolak" kolom="ditolak" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Bergabung" kolom="bergabung" urut={urut} onUrut={ubahUrut} />
                    <KepalaKolom>Aksi</KepalaKolom>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tampil.slice(mulaiIdx, mulaiIdx + per).map((w, i) => (
                    <tr key={w.id} {...klikBaris(`/admin/warga/${w.id}`)} className={cn(KELAS_BARIS, "cursor-pointer")} style={gayaBarisMasuk(i)}>
                      <td className={cn(KELAS_TD, "tabular-nums text-fg-muted")}>{nomor(w)}</td>
                      <td className={KELAS_TD}>
                        <span className="flex items-center gap-3">
                          <AvatarInisial nama={w.nama} className="shrink-0" />
                          <span className="min-w-0">
                            <span className="block font-medium text-fg">{w.nama}</span>
                            <span className="block break-all text-[12px] text-fg-muted">{w.email ?? w.hp ?? "–"}</span>
                          </span>
                        </span>
                      </td>
                      <td className={cn(KELAS_TD, "text-fg-muted-strong")}>{w.kecamatanNama ? `Kec. ${w.kecamatanNama}` : "–"}</td>
                      <td className={KELAS_TD}>
                        <Badge tone={w.aktif ? "sukses" : "bahaya"}>{w.aktif ? "Terverifikasi" : "Ditangguhkan"}</Badge>
                      </td>
                      <td className={cn(KELAS_TD, "tabular-nums")}>{w.laporan}</td>
                      <td className={cn(KELAS_TD, "tabular-nums", w.ditolak >= 3 && "font-semibold text-status-bahaya-fg")}>{w.ditolak}</td>
                      <td className={cn(KELAS_TD, "whitespace-nowrap tabular-nums text-fg-muted-strong")}>{TANGGAL.format(new Date(w.bergabung))}</td>
                      <td className={cn(KELAS_TD, "whitespace-nowrap")}>
                        <Link href={`/admin/warga/${w.id}`} className="inline-block rounded-control px-2 py-1 font-semibold text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.96]">
                          Lihat
                        </Link>
                        <button
                          type="button"
                          onClick={() => setTangguh(w)}
                          className={cn(
                            "ml-1 cursor-pointer rounded-control px-2 py-1 font-semibold transition-[background-color,transform] duration-[var(--duration-cepat)] active:scale-[0.96]",
                            w.aktif ? "text-fg hover:bg-status-bahaya-bg hover:text-status-bahaya-fg" : "text-fg hover:bg-status-sukses-bg hover:text-status-sukses-fg",
                          )}
                        >
                          {w.aktif ? "Tangguhkan" : "Pulihkan"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
            <Pagination halaman={halAman} totalHalaman={totalHal} mulai={mulaiIdx + 1} selesai={Math.min(mulaiIdx + per, tampil.length)} totalItem={tampil.length} onPindah={setHal} />
          </>
        )}
      </section>


      <ModalKonfirmasi
        terbuka={tangguh !== null}
        onTutup={() => setTangguh(null)}
        varian={tangguh?.aktif ? "bahaya" : "utama"}
        sedangMemproses={memproses}
        judul={tangguh ? `${tangguh.aktif ? "Tangguhkan" : "Pulihkan"} akun ${tangguh.nama}?` : ""}
        konsekuensi={
          tangguh?.aktif
            ? "Warga tidak dapat masuk, melapor, atau memberi tanggapan. Laporan lamanya tetap tersimpan. Alasan dikirim ke warga."
            : "Warga dapat masuk dan melapor kembali. Alasan dikirim ke warga."
        }
        labelKonfirmasi={tangguh?.aktif ? "Tangguhkan" : "Pulihkan"}
        labelCatatan="Alasan"
        placeholderCatatan="Mis. berulang kali mengirim laporan palsu (foto tidak relevan)…"
        minCatatan={10}
        onKonfirmasi={(alasan) =>
          new Promise<void>((selesai) => {
            if (!tangguh) return selesai();
            mulai(async () => {
              const h = await aturTangguhWargaAksi({ wargaId: tangguh.id, aktif: !tangguh.aktif, alasan });
              if (!h.ok) tampilkanToast({ jenis: "gagal", pesan: h.pesan });
              else {
                tampilkanToast({ jenis: "sukses", pesan: `Akun ${tangguh.nama} ${tangguh.aktif ? "ditangguhkan" : "dipulihkan"}.` });
                setTangguh(null);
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
