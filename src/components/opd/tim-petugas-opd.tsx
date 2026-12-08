"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Users } from "lucide-react";
import { aturAktifPetugasAksi } from "@/app/opd/actions";
import { cn } from "@/lib/cn";
import {
  AvatarInisial,
  Badge,
  EmptyState,
  ModalKonfirmasi,
  Pagination,
  Select,
  useToast,
} from "@/components/ui";
import type { PetugasOpd } from "@/server/dal/akun-dinas";
import {
  HalamanOpd,
  KELAS_BARIS,
  KELAS_KARTU,
  KELAS_KEPALA_TABEL,
  KELAS_TABEL,
  KELAS_TD,
  KELAS_TOMBOL_UTAMA,
  KELAS_WADAH_TABEL,
  KepalaHalaman,
  KepalaKolom,
  KepalaUrut,
  gayaBarisMasuk,
  navigasiBarisTabel,
  useUrutan,
} from "./halaman-opd";

/** 08 Tim Petugas Operator OPD (Figma `Hi-fi / Operator / 08 Tim Petugas`). */
export function TimPetugasOpd({
  petugas,
  kontak,
  singkatanOpd,
}: {
  petugas: PetugasOpd[];
  kontak: Record<string, { noHp: string | null }>;
  singkatanOpd: string;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [cari, setCari] = React.useState("");
  const [filterAktif, setFilterAktif] = React.useState<"semua" | "aktif" | "nonaktif">("semua");
  const [perHalaman, setPerHalaman] = React.useState(10);
  const [halaman, setHalaman] = React.useState(1);
  const [targetUbahStatus, setTargetUbahStatus] = React.useState<PetugasOpd | null>(null);
  const [sibuk, mulai] = React.useTransition();

  const jumlahAktif = React.useMemo(() => petugas.filter((p) => p.aktif).length, [petugas]);
  const jumlahNonaktif = petugas.length - jumlahAktif;

  const q = cari.trim().toLowerCase();
  const tersaring = React.useMemo(
    () =>
      petugas
        .filter((p) => (filterAktif === "aktif" ? p.aktif : filterAktif === "nonaktif" ? !p.aktif : true))
        .filter(
          (p) =>
            !q ||
            [p.nama, p.email, p.kecamatanNama, kontak[p.id]?.noHp].some((v) => v?.toLowerCase().includes(q)),
        ),
    [petugas, filterAktif, q, kontak],
  );

  const { urut, ubah: ubahUrut, terurut } = useUrutan(
    tersaring,
    { kolom: "no", arah: "naik" },
    {
      nama: (p) => p.nama,
      wilayah: (p) => p.kecamatanNama ?? "zzz",
      tugas: (p) => p.tugasAktif,
      status: (p) => (p.aktif ? 0 : 1),
    },
    ["tugas"],
    petugas,
  );

  const totalHal = Math.max(1, Math.ceil(terurut.length / perHalaman));
  const halAman = Math.min(halaman, totalHal);
  const mulaiIdx = (halAman - 1) * perHalaman;

  function konfirmasiStatus() {
    if (!targetUbahStatus) return;
    const target = targetUbahStatus;
    const keAktif = !target.aktif;
    mulai(async () => {
      const h = await aturAktifPetugasAksi({ petugasId: target.id, aktif: keAktif });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        setTargetUbahStatus(null);
        return;
      }
      setTargetUbahStatus(null);
      tampilkanToast({
        jenis: "sukses",
        pesan: keAktif ? `Akun ${target.nama} diaktifkan kembali.` : `Akun ${target.nama} dinonaktifkan.`,
      });
      router.refresh();
    });
  }

  return (
    <HalamanOpd>
      <KepalaHalaman
        judul="Tim Petugas"
        deskripsi={`Kelola akun petugas lapangan ${singkatanOpd}. Penugasan aduan dilakukan di Tugas Masuk dan Detail Tugas.`}
        aksi={
          <Link href="/opd/tim/tambah" className={KELAS_TOMBOL_UTAMA}>
            <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            Tambah Petugas
          </Link>
        }
      />

      {/* Toolbar cari + pil status + tampilkan N baris */}
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative w-full sm:w-[272px]">
          <span className="sr-only">Cari petugas</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
            strokeWidth={2}
            aria-hidden="true"
          />
          <input
            value={cari}
            onChange={(e) => {
              setCari(e.target.value);
              setHalaman(1);
            }}
            placeholder="Cari nama, email, wilayah…"
            className="h-10 w-full rounded-control border border-border bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-border-control focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </label>

        <div role="group" aria-label="Saring status petugas" className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "semua", label: `Semua (${petugas.length})` },
              { id: "aktif", label: `Aktif (${jumlahAktif})` },
              { id: "nonaktif", label: `Nonaktif (${jumlahNonaktif})` },
            ] as const
          ).map((item) => {
            const aktif = filterAktif === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={aktif}
                onClick={() => {
                  setFilterAktif(item.id);
                  setHalaman(1);
                }}
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center rounded-full border px-3.5 text-[13px] font-medium transition-colors",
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

        <div className="ml-auto flex items-center gap-2 text-[13px] text-fg-muted">
          <span>Tampilkan</span>
          <Select
            className="!w-[76px] [&>button]:h-10"
            value={String(perHalaman)}
            onValueChange={(v) => {
              setPerHalaman(Number(v));
              setHalaman(1);
            }}
            options={[
              { value: "10", label: "10" },
              { value: "25", label: "25" },
              { value: "50", label: "50" },
            ]}
          />
          <span>baris</span>
        </div>
      </div>

      {/* Tabel petugas */}
      <section className={KELAS_KARTU}>
        {terurut.length === 0 ? (
          <EmptyState
            ikon={<Users className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
            judul={petugas.length === 0 ? "Belum ada petugas lapangan" : "Petugas tidak ditemukan"}
            deskripsi={
              petugas.length === 0
                ? "Tambahkan akun petugas lapangan agar tugas dapat langsung ditugaskan ke HP petugas."
                : "Coba ubah kata kunci pencarian atau filter status."
            }
          />
        ) : (
          <>
            {/* HP: daftar kartu. */}
            <ul className="divide-y divide-border md:hidden">
              {terurut.slice(mulaiIdx, mulaiIdx + perHalaman).map((p, i) => (
                <li key={p.id} style={gayaBarisMasuk(i)} className="animate-[aduhai-muncul_320ms_var(--ease-out)_both]">
                  <Link href={`/opd/tim/${p.id}/edit`} className="flex items-start gap-3 px-4 py-3.5 transition-colors active:bg-subtle">
                    <AvatarInisial nama={p.nama} ukuran="sm" className={cn("mt-0.5 shrink-0", !p.aktif && "grayscale")} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className={cn("text-[14.5px] font-semibold leading-snug", p.aktif ? "text-fg" : "text-fg-muted")}>{p.nama}</p>
                        <Badge tone={p.aktif ? "sukses" : "netral"}>{p.aktif ? "Aktif" : "Nonaktif"}</Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[12.5px] text-fg-muted">{p.email ?? "–"}</p>
                      <p className="mt-1.5 text-[12.5px] text-fg-muted-strong">
                        {p.tugasAktif} tugas aktif
                        {p.lewatBatas > 0 && (
                          <span className="font-semibold text-status-bahaya-fg"> · {p.lewatBatas} terlambat</span>
                        )}
                        {" · "}
                        {p.kecamatanNama ? `Kec. ${p.kecamatanNama}` : "Wilayah belum diatur"}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <div className={cn(KELAS_WADAH_TABEL, "hidden md:block")}>
              <table className={KELAS_TABEL}>
                <thead className={KELAS_KEPALA_TABEL}>
                  <tr>
                    <KepalaUrut label="Petugas" kolom="nama" urut={urut} onUrut={ubahUrut} className="pl-5" />
                    <KepalaKolom>Email / Kontak</KepalaKolom>
                    <KepalaUrut label="Wilayah kerja" kolom="wilayah" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Tugas aktif" kolom="tugas" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Status" kolom="status" urut={urut} onUrut={ubahUrut} />
                    <KepalaKolom className="pr-5">Aksi</KepalaKolom>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {terurut.slice(mulaiIdx, mulaiIdx + perHalaman).map((p, i) => {
                    const hp = kontak[p.id]?.noHp;
                    return (
                      <tr
                        key={p.id}
                        style={gayaBarisMasuk(i)}
                        onClick={(e) => navigasiBarisTabel(e, () => router.push(`/opd/tim/${p.id}/edit`))}
                        className={cn(KELAS_BARIS, "cursor-pointer", !p.aktif && "text-fg-muted")}
                      >
                        <td className={cn(KELAS_TD, "pl-5")}>
                          <span className="flex items-center gap-3">
                            <AvatarInisial
                              nama={p.nama}
                              ukuran="sm"
                              className={cn("shrink-0", !p.aktif && "grayscale")}
                            />
                            <span className="font-semibold text-fg">{p.nama}</span>
                          </span>
                        </td>
                        <td className={cn(KELAS_TD, "text-fg-muted-strong")}>
                          <span className="block break-all">{p.email ?? "–"}</span>
                          {hp && <span className="block text-[12px] tabular-nums text-fg-muted">{hp}</span>}
                        </td>
                        <td className={cn(KELAS_TD, "text-fg-muted-strong")}>
                          {p.kecamatanNama ?? <span className="text-fg-muted">Belum diatur</span>}
                        </td>
                        <td className={cn(KELAS_TD, "tabular-nums")}>
                          <span className="font-medium text-fg">{p.tugasAktif}</span>
                          {p.lewatBatas > 0 && (
                            <span className="ml-2 text-[12px] font-semibold text-status-bahaya-fg">
                              ({p.lewatBatas} terlambat)
                            </span>
                          )}
                        </td>
                        <td className={KELAS_TD}>
                          <Badge tone={p.aktif ? "sukses" : "netral"}>{p.aktif ? "Aktif" : "Nonaktif"}</Badge>
                        </td>
                        <td className={cn(KELAS_TD, "whitespace-nowrap pr-5")}>
                          <Link
                            href={`/opd/tim/${p.id}/edit`}
                            className="inline-flex h-8 items-center rounded-control border border-border bg-card px-3 text-[13px] font-medium text-fg transition-[background-color,border-color,transform] duration-[var(--duration-cepat)] hover:border-border-control hover:bg-subtle active:scale-[0.97]"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => setTargetUbahStatus(p)}
                            disabled={p.aktif && p.tugasAktif > 0}
                            title={
                              p.aktif && p.tugasAktif > 0
                                ? `Alihkan ${p.tugasAktif} tugas aktif ke petugas lain dulu`
                                : undefined
                            }
                            className={cn(
                              "ml-2 inline-flex h-8 cursor-pointer items-center rounded-control border px-3 text-[13px] font-medium transition-[background-color,transform] duration-[var(--duration-cepat)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100",
                              p.aktif
                                ? "border-status-bahaya-fg/30 bg-card text-status-bahaya-fg enabled:hover:bg-status-bahaya-bg"
                                : "border-brand bg-brand text-fg-inverse hover:bg-brand-hover",
                            )}
                          >
                            {p.aktif ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {terurut.length > perHalaman ? (
              <Pagination
                halaman={halAman}
                totalHalaman={totalHal}
                mulai={mulaiIdx + 1}
                selesai={Math.min(mulaiIdx + perHalaman, terurut.length)}
                totalItem={terurut.length}
                onPindah={setHalaman}
              />
            ) : (
              <footer className="border-t border-border px-5 py-3 text-[12.5px] text-fg-muted">
                Menampilkan {terurut.length} petugas · {jumlahAktif} aktif
              </footer>
            )}
          </>
        )}
      </section>

      <ModalKonfirmasi
        terbuka={!!targetUbahStatus}
        onTutup={() => setTargetUbahStatus(null)}
        catatanWajib={false}
        varian={targetUbahStatus?.aktif ? "bahaya" : "utama"}
        sedangMemproses={sibuk}
        judul={
          targetUbahStatus?.aktif
            ? `Nonaktifkan ${targetUbahStatus.nama}?`
            : `Aktifkan kembali ${targetUbahStatus?.nama ?? "petugas"}?`
        }
        konsekuensi={
          targetUbahStatus?.aktif
            ? targetUbahStatus.tugasAktif > 0
              ? `Petugas masih memiliki ${targetUbahStatus.tugasAktif} tugas aktif. Alihkan tugasnya ke petugas lain terlebih dulu di halaman Detail Tugas sebelum menonaktifkan.`
              : "Petugas tidak bisa masuk ke aplikasi dan tidak muncul di pilihan penugasan baru. Riwayat pekerjaannya tetap tersimpan."
            : "Petugas dapat kembali masuk ke aplikasi ADUHAI di HP dan menerima penugasan baru."
        }
        labelKonfirmasi={targetUbahStatus?.aktif ? "Nonaktifkan" : "Aktifkan"}
        onKonfirmasi={konfirmasiStatus}
      />
    </HalamanOpd>
  );
}
