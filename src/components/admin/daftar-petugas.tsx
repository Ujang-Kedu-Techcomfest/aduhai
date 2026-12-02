"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search, SearchX, Users } from "lucide-react";
import { aturAktifAkunAksi } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { AvatarInisial, EmptyState, LencanaOpd, ModalKonfirmasi, Pagination, Select, useToast } from "@/components/ui";
import type { PetugasOpd } from "@/server/dal/akun-dinas";
import { HalamanAdmin, KELAS_BARIS, KELAS_KARTU, KepalaHalaman, gayaBarisMasuk } from "./halaman-admin";

/** 08b Petugas Lapangan: semua petugas lintas OPD. Admin hanya bisa (non)aktifkan. */
export function DaftarPetugas({ petugas }: { petugas: PetugasOpd[] }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [cari, setCari] = React.useState("");
  const [opd, setOpd] = React.useState("");
  const [per, setPer] = React.useState(10);
  const [hal, setHal] = React.useState(1);
  const [target, setTarget] = React.useState<PetugasOpd | null>(null);

  const daftarOpd = React.useMemo(
    () => [...new Set(petugas.map((p) => p.opdSingkatan).filter((s): s is string => !!s))].sort(),
    [petugas],
  );
  const q = cari.trim().toLowerCase();
  const tampil = petugas.filter(
    (p) =>
      (!opd || p.opdSingkatan === opd) &&
      (!q ||
        p.nama.toLowerCase().includes(q) ||
        (p.opdSingkatan ?? "").toLowerCase().includes(q) ||
        (p.kecamatanNama ?? "").toLowerCase().includes(q)),
  );
  const totalHal = Math.max(1, Math.ceil(tampil.length / per));
  const halAman = Math.min(hal, totalHal);
  const mulaiIdx = (halAman - 1) * per;
  const ubah = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setHal(1);
  };

  const ubahAktif = (p: PetugasOpd) =>
    mulai(async () => {
      const h = await aturAktifAkunAksi({ akunId: p.id, aktif: !p.aktif });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: p.aktif ? `${p.nama} dinonaktifkan.` : `${p.nama} diaktifkan kembali.` });
      setTarget(null);
      router.refresh();
    });

  return (
    <HalamanAdmin>
      <KepalaHalaman
        sebelumJudul={
          <Link href="/admin/opd" className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-fg-muted transition-colors hover:text-brand">
            <ArrowLeft className="h-4 w-4 transition-transform duration-[var(--duration-cepat)] group-hover:-translate-x-0.5" aria-hidden="true" />
            OPD & Petugas
          </Link>
        }
        judul="Petugas Lapangan"
        deskripsi="Semua petugas lapangan dari setiap dinas. Petugas ditambah oleh Operator OPD; admin dapat menonaktifkan bila diperlukan."
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" strokeWidth={2} aria-hidden="true" />
          <input
            type="search"
            value={cari}
            onChange={(e) => ubah(setCari)(e.target.value)}
            placeholder="Cari nama, wilayah, atau OPD…"
            aria-label="Cari petugas"
            className="h-10 w-full rounded-control border border-border-control bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-fg-muted focus:border-brand focus:outline-none"
          />
        </div>
        <div className="w-40">
          <Select
            value={opd}
            onValueChange={ubah(setOpd)}
            options={[{ value: "", label: "OPD: Semua" }, ...daftarOpd.map((s) => ({ value: s, label: `OPD: ${s}` }))]}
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

      <section aria-label="Daftar petugas" className={KELAS_KARTU}>
        {tampil.length === 0 ? (
          <EmptyState
            ikon={
              petugas.length === 0 ? (
                <Users className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <SearchX className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
              )
            }
            judul={petugas.length === 0 ? "Belum ada petugas" : "Tidak ada petugas yang cocok"}
            deskripsi={petugas.length === 0 ? "Petugas ditambahkan oleh Operator OPD masing-masing." : "Coba kata kunci lain atau ubah filter OPD."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-[14px]">
                <thead className="border-b border-border bg-subtle/60 text-[12.5px] text-fg-muted-strong">
                  <tr>
                    {["Petugas", "OPD", "Wilayah", "Tugas aktif", "Lewat batas", "Status", "Aksi"].map((h) => (
                      <th key={h} scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tampil.slice(mulaiIdx, mulaiIdx + per).map((p, i) => (
                    <tr key={p.id} className={cn(KELAS_BARIS, !p.aktif && "text-fg-muted")} style={gayaBarisMasuk(i)}>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-3">
                          <AvatarInisial nama={p.nama} ukuran="sm" className={cn(!p.aktif && "grayscale")} />
                          <span className="min-w-0">
                            <span className="block font-semibold text-fg">{p.nama}</span>
                            <span className="block text-[12px] text-fg-muted">{p.email ?? "—"}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {p.opdSingkatan ? (
                          <span className="inline-flex items-center gap-2">
                            <LencanaOpd singkatan={p.opdSingkatan} ukuran="sm" />
                            {p.opdSingkatan}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-fg">{p.kecamatanNama ?? "—"}</td>
                      <td className="px-4 py-3 tabular-nums">{p.tugasAktif}</td>
                      <td className={cn("px-4 py-3 tabular-nums", p.lewatBatas > 0 && "font-semibold text-status-bahaya-fg")}>{p.lewatBatas}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold",
                            p.aktif ? "bg-status-sukses-bg text-status-sukses-fg" : "bg-subtle text-fg-muted-strong",
                          )}
                        >
                          {p.aktif ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => (p.aktif ? setTarget(p) : ubahAktif(p))}
                          disabled={memproses}
                          className={cn(
                            "cursor-pointer rounded-control px-1 text-[13.5px] font-semibold transition-[color,transform] duration-[var(--duration-cepat)] hover:underline active:scale-[0.97] disabled:cursor-wait disabled:opacity-60",
                            p.aktif ? "text-status-bahaya-fg" : "text-brand",
                          )}
                        >
                          {p.aktif ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              halaman={halAman}
              totalHalaman={totalHal}
              mulai={mulaiIdx + 1}
              selesai={Math.min(mulaiIdx + per, tampil.length)}
              totalItem={tampil.length}
              onPindah={setHal}
            />
          </>
        )}
      </section>

      <ModalKonfirmasi
        terbuka={!!target}
        onTutup={() => setTarget(null)}
        judul={`Nonaktifkan ${target?.nama ?? "petugas"}?`}
        konsekuensi="Petugas tidak bisa masuk sampai diaktifkan kembali. Tugas aktifnya tetap tercatat dan bisa dialihkan oleh Operator OPD."
        labelKonfirmasi="Nonaktifkan"
        varian="bahaya"
        sedangMemproses={memproses}
        onKonfirmasi={() => {
          if (target) ubahAktif(target);
        }}
      />
    </HalamanAdmin>
  );
}
