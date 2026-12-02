"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Search, SearchX, ShieldCheck, Users } from "lucide-react";
import { aturTangguhWargaAksi } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { AvatarInisial, Badge, EmptyState, ModalKonfirmasi, Pagination, ResponsiveDialog, Select, useToast } from "@/components/ui";
import type { WargaAdmin } from "@/server/dal/admin-kelola";
import { HalamanAdmin, KELAS_BARIS, KELAS_KARTU, KepalaHalaman, gayaBarisMasuk } from "./halaman-admin";

type Status = "semua" | "aktif" | "ditangguhkan";
type Kolom = "nama" | "kecamatanNama" | "aktif" | "laporan" | "ditolak" | "bergabung";

const TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

export function DaftarWarga({ warga }: { warga: WargaAdmin[] }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [cari, setCari] = React.useState("");
  const [status, setStatus] = React.useState<Status>("semua");
  const [kecamatan, setKecamatan] = React.useState("");
  const [per, setPer] = React.useState(10);
  const [hal, setHal] = React.useState(1);
  const [urut, setUrut] = React.useState<{ kolom: Kolom; arah: "asc" | "desc" }>({ kolom: "bergabung", arah: "desc" });
  const [dilihat, setDilihat] = React.useState<WargaAdmin | null>(null);
  const [tangguh, setTangguh] = React.useState<WargaAdmin | null>(null);

  const daftarKecamatan = React.useMemo(
    () => [...new Set(warga.map((w) => w.kecamatanNama).filter((k): k is string => !!k))].sort((a, b) => a.localeCompare(b, "id")),
    [warga],
  );
  const jumlah = React.useMemo(
    () => ({ semua: warga.length, aktif: warga.filter((w) => w.aktif).length, ditangguhkan: warga.filter((w) => !w.aktif).length }),
    [warga],
  );

  const tampil = React.useMemo(() => {
    const q = cari.trim().toLowerCase();
    const hasil = warga.filter(
      (w) =>
        (status === "semua" || (status === "aktif") === w.aktif) &&
        (!kecamatan || w.kecamatanNama === kecamatan) &&
        (!q || [w.nama, w.email, w.hp, w.kelurahan].some((x) => x?.toLowerCase().includes(q))),
    );
    const k = urut.arah === "asc" ? 1 : -1;
    return hasil.sort((a, b) => {
      const x = a[urut.kolom];
      const y = b[urut.kolom];
      if (typeof x === "number" && typeof y === "number") return k * (x - y);
      if (typeof x === "boolean" && typeof y === "boolean") return k * (Number(x) - Number(y));
      return k * String(x ?? "").localeCompare(String(y ?? ""), "id");
    });
  }, [warga, cari, status, kecamatan, urut]);

  const totalHal = Math.max(1, Math.ceil(tampil.length / per));
  const halAman = Math.min(hal, totalHal);
  const mulaiIdx = (halAman - 1) * per;
  const ubah = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setHal(1);
  };
  const ubahUrut = (kolom: Kolom) =>
    setUrut((u) => (u.kolom === kolom ? { kolom, arah: u.arah === "asc" ? "desc" : "asc" } : { kolom, arah: kolom === "nama" || kolom === "kecamatanNama" ? "asc" : "desc" }));

  return (
    <HalamanAdmin>
      <KepalaHalaman judul="Warga" deskripsi="Pantau akun warga pelapor. Data pribadi disamarkan dan tidak dapat diubah oleh admin." />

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
        <div role="group" aria-label="Status akun" className="flex gap-1.5">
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-[14px]">
                <thead className="border-b border-border bg-subtle/60 text-[12.5px] text-fg-muted-strong">
                  <tr>
                    {(
                      [
                        ["nama", "Warga"],
                        ["kecamatanNama", "Kecamatan"],
                        ["aktif", "Status akun"],
                        ["laporan", "Laporan"],
                        ["ditolak", "Ditolak"],
                        ["bergabung", "Bergabung"],
                      ] as const
                    ).map(([k, label]) => (
                      <th key={k} scope="col" className="px-4 py-3 font-semibold whitespace-nowrap" aria-sort={urut.kolom === k ? (urut.arah === "asc" ? "ascending" : "descending") : "none"}>
                        <button type="button" onClick={() => ubahUrut(k)} className={cn("inline-flex cursor-pointer items-center gap-1 hover:text-fg", urut.kolom === k && "text-fg")}>
                          {label}
                          <span aria-hidden="true" className={cn("text-[11px]", urut.kolom === k ? "text-brand" : "text-fg-muted")}>
                            {urut.kolom === k ? (urut.arah === "asc" ? "↑" : "↓") : "↕"}
                          </span>
                        </button>
                      </th>
                    ))}
                    <th scope="col" className="px-4 py-3 font-semibold"><span className="sr-only">Aksi</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tampil.slice(mulaiIdx, mulaiIdx + per).map((w, i) => (
                    <tr key={w.id} className={KELAS_BARIS} style={gayaBarisMasuk(i)}>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-3">
                          <AvatarInisial nama={w.nama} />
                          <span className="min-w-0">
                            <span className="block font-medium text-fg">{w.nama}</span>
                            <span className="block text-[12.5px] text-fg-muted">{w.email ?? w.hp ?? "–"}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-fg-muted-strong">{w.kecamatanNama ? `Kec. ${w.kecamatanNama}` : "–"}</td>
                      <td className="px-4 py-3">
                        <Badge tone={w.aktif ? "sukses" : "bahaya"}>{w.aktif ? "Terverifikasi" : "Ditangguhkan"}</Badge>
                      </td>
                      <td className="px-4 py-3 tabular-nums">{w.laporan}</td>
                      <td className={cn("px-4 py-3 tabular-nums", w.ditolak >= 3 && "font-semibold text-status-bahaya-fg")}>{w.ditolak}</td>
                      <td className="px-4 py-3 tabular-nums text-fg-muted-strong">{TANGGAL.format(new Date(w.bergabung))}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button type="button" onClick={() => setDilihat(w)} className="cursor-pointer rounded-control px-2 py-1 font-semibold text-brand transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-brand-soft active:scale-[0.96]">
                          Lihat
                        </button>
                        <button
                          type="button"
                          onClick={() => setTangguh(w)}
                          className={cn(
                            "ml-1 cursor-pointer rounded-control px-2 py-1 font-semibold transition-[background-color,transform] duration-[var(--duration-cepat)] active:scale-[0.96]",
                            w.aktif ? "text-status-bahaya-fg hover:bg-status-bahaya-bg" : "text-status-sukses-fg hover:bg-status-sukses-bg",
                          )}
                        >
                          {w.aktif ? "Tangguhkan" : "Pulihkan"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination halaman={halAman} totalHalaman={totalHal} mulai={mulaiIdx + 1} selesai={Math.min(mulaiIdx + per, tampil.length)} totalItem={tampil.length} onPindah={setHal} />
          </>
        )}
      </section>

      <ResponsiveDialog terbuka={dilihat !== null} onTutup={() => setDilihat(null)} judul={dilihat?.nama ?? ""} deskripsi="Data pribadi disamarkan sesuai kebijakan privasi.">
        {dilihat && (
          <dl className="divide-y divide-border text-[14px]">
            {(
              [
                ["Status akun", <Badge key="s" tone={dilihat.aktif ? "sukses" : "bahaya"}>{dilihat.aktif ? "Terverifikasi" : "Ditangguhkan"}</Badge>],
                ["NIK", dilihat.nik ?? "–"],
                ["Nomor HP", dilihat.hp ?? "–"],
                ["Email", dilihat.email ?? "–"],
                ["Kelurahan", dilihat.kelurahan ?? "–"],
                ["Kecamatan", dilihat.kecamatanNama ?? "–"],
                ["Laporan dikirim", `${dilihat.laporan} laporan (${dilihat.ditolak} ditolak)`],
                ["Bergabung", TANGGAL.format(new Date(dilihat.bergabung))],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[140px_1fr] gap-3 py-2.5">
                <dt className="text-fg-muted">{k}</dt>
                <dd className="font-medium tabular-nums text-fg">{v}</dd>
              </div>
            ))}
            <p className="flex items-center gap-2 pt-3 text-[12.5px] text-fg-muted">
              <ShieldCheck className="h-4 w-4 text-status-sukses-fg" strokeWidth={2} aria-hidden="true" />
              Admin tidak dapat mengubah data pribadi warga.
            </p>
          </dl>
        )}
      </ResponsiveDialog>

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
