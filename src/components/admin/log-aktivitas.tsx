"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, History, Search } from "lucide-react";
import {
  LABEL_JENIS,
  LABEL_PERAN,
  type JenisTindakan,
} from "@/domain/log-aktivitas";
import type { BarisLog, FilterLog } from "@/server/dal/log-aktivitas";
import { cn } from "@/lib/cn";
import { KELAS_BARIS, KELAS_HALAMAN_ADMIN, KELAS_KEPALA_TABEL, KELAS_TABEL, KELAS_TD, KepalaUrut, gayaBarisMasuk, useUrutan, KELAS_WADAH_TABEL } from "./halaman-admin";
import { EmptyState, Pagination, Select } from "@/components/ui";

const WAKTU = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const OPSI_HARI = [
  { value: "1", label: "Hari ini" },
  { value: "7", label: "7 hari terakhir" },
  { value: "30", label: "30 hari terakhir" },
  { value: "90", label: "3 bulan terakhir" },
  { value: "semua", label: "Semua waktu" },
];

export function LogAktivitas({
  baris,
  total,
  halaman,
  perHalaman,
  filter,
  pelaku,
}: {
  baris: BarisLog[];
  total: number;
  halaman: number;
  perHalaman: number;
  filter: FilterLog;
  pelaku: { id: string; nama: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [memuat, startTransition] = React.useTransition();
  const [cari, setCari] = React.useState(filter.cari ?? "");

  const ubah = React.useCallback(
    (perubahan: Record<string, string | null>, resetHalaman = true) => {
      const p = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(perubahan)) {
        if (v === null || v === "") p.delete(k);
        else p.set(k, v);
      }
      if (resetHalaman) p.delete("hal");
      startTransition(() =>
        router.replace(`${pathname}?${p.toString()}`, { scroll: false }),
      );
    },
    [params, pathname, router],
  );

  // Cari diketik bebas; kirim ke server setelah jeda singkat.
  React.useEffect(() => {
    if (cari === (filter.cari ?? "")) return;
    const t = setTimeout(() => ubah({ q: cari.trim() || null }), 350);
    return () => clearTimeout(t);
  }, [cari, filter.cari, ubah]);

  const { urut, ubah: ubahUrut, terurut, nomor } = useUrutan(
    baris,
    { kolom: "waktu", arah: "turun" },
    {
      waktu: (b) => new Date(b.waktu).getTime(),
      pengguna: (b) => b.pelaku.nama,
      tindakan: (b) => b.tindakan,
      objek: (b) => b.objek.label ?? "",
    },
    ["waktu"],
  );
  const totalHalaman = Math.max(1, Math.ceil(total / perHalaman));
  const mulai = total === 0 ? 0 : (halaman - 1) * perHalaman + 1;
  const adaFilter = !!(
    filter.cari ||
    filter.pengguna ||
    filter.peran ||
    filter.jenis ||
    filter.hari !== 7
  );
  const hrefCsv = `/admin/log/csv?${params.toString()}`;

  return (
    <div className={KELAS_HALAMAN_ADMIN}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-fg">
            Log Aktivitas
          </h1>
          <p className="mt-1.5 text-[15px] text-fg-muted-strong">
            Catatan semua tindakan admin dan akun OPD. Tidak dapat diubah atau
            dihapus oleh siapa pun.
          </p>
        </div>
        <a
          href={hrefCsv}
          download
          className="inline-flex h-10 items-center justify-center gap-2 rounded-control border border-border bg-card px-4 text-[14px] font-medium text-fg transition-colors hover:bg-subtle active:scale-[0.97]"
        >
          <Download className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          Unduh CSV
        </a>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-52">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
            strokeWidth={2}
            aria-hidden="true"
          />
          <input
            type="search"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari tindakan atau objek…"
            aria-label="Cari log aktivitas"
            className="h-10 w-full rounded-control border border-border-control bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-fg-muted focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </div>
        <div className="w-[calc(50%-6px)] sm:w-40">
          <Select
            cari
            value={filter.pengguna ?? ""}
            onValueChange={(v) => ubah({ pengguna: v })}
            placeholder="Pengguna: Semua"
            options={[
              { value: "", label: "Pengguna: Semua" },
              { value: "sistem", label: "Sistem" },
              ...pelaku.map((p) => ({ value: p.id, label: p.nama })),
            ]}
          />
        </div>
        <div className="w-[calc(50%-6px)] sm:w-36">
          <Select
            value={filter.peran ?? ""}
            onValueChange={(v) => ubah({ peran: v })}
            placeholder="Peran: Semua"
            options={[
              { value: "", label: "Peran: Semua" },
              ...(["admin", "operator", "petugas", "sistem"] as const).map(
                (r) => ({ value: r, label: LABEL_PERAN[r] }),
              ),
            ]}
          />
        </div>
        <div className="w-[calc(50%-6px)] sm:w-48">
          <Select
            value={filter.jenis ?? ""}
            onValueChange={(v) => ubah({ jenis: v })}
            placeholder="Jenis tindakan: Semua"
            options={[
              { value: "", label: "Jenis tindakan: Semua" },
              ...(Object.keys(LABEL_JENIS) as JenisTindakan[]).map((j) => ({
                value: j,
                label: LABEL_JENIS[j],
              })),
            ]}
          />
        </div>
        <div className="w-[calc(50%-6px)] sm:w-36">
          <Select
            value={filter.hari === null ? "semua" : String(filter.hari ?? 7)}
            onValueChange={(v) => ubah({ hari: v === "7" ? null : v })}
            options={OPSI_HARI}
          />
        </div>
        <label className="ml-auto flex items-center gap-2 text-[13px] text-fg-muted">
          Tampilkan
          <div className="w-20">
            <Select
              value={String(perHalaman)}
              onValueChange={(v) => ubah({ per: v === "10" ? null : v })}
              options={["10", "25", "50"].map((v) => ({ value: v, label: v }))}
            />
          </div>
          baris
        </label>
      </div>

      <section
        aria-label="Daftar aktivitas"
        aria-busy={memuat}
        className={cn(
          "overflow-hidden rounded-card border border-border bg-card transition-opacity",
          memuat && "opacity-60",
        )}
      >
        {baris.length === 0 ? (
          <EmptyState
            ikon={
              <History
                className="h-6 w-6"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            }
            judul={
              adaFilter
                ? "Tidak ada aktivitas yang cocok"
                : "Belum ada aktivitas"
            }
            deskripsi={
              adaFilter
                ? "Coba ubah kata kunci atau longgarkan filter."
                : "Tindakan admin dan akun OPD akan tercatat di sini."
            }
            aksi={
              adaFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setCari("");
                    startTransition(() =>
                      router.replace(pathname, { scroll: false }),
                    );
                  }}
                  className="rounded-control border border-border bg-card px-4 py-2 text-[14px] font-medium text-fg hover:bg-subtle"
                >
                  Hapus filter
                </button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div>
              <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
                <thead className={KELAS_KEPALA_TABEL}>
                  <tr>
                    <KepalaUrut label="No." kolom="no" urut={urut} onUrut={ubahUrut} className="w-16" />
                    <KepalaUrut label="Waktu" kolom="waktu" urut={urut} onUrut={ubahUrut} className="w-40" />
                    <KepalaUrut label="Pengguna" kolom="pengguna" urut={urut} onUrut={ubahUrut} className="w-52" />
                    <KepalaUrut label="Tindakan" kolom="tindakan" urut={urut} onUrut={ubahUrut} />
                    <KepalaUrut label="Objek" kolom="objek" urut={urut} onUrut={ubahUrut} className="w-36" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {terurut.map((b, i) => (
                    <tr
                      key={b.id}
                      className={cn("align-top", KELAS_BARIS)}
                      style={gayaBarisMasuk(i)}
                    >
                      <td className={cn(KELAS_TD, "tabular-nums text-fg-muted")}>{mulai - 1 + nomor(b)}</td>
                      <td className={cn(KELAS_TD, "tabular-nums text-fg")}>
                        <time dateTime={b.waktu}>
                          {WAKTU.format(new Date(b.waktu))}
                        </time>
                      </td>
                      <td className={KELAS_TD}>
                        <span className="block font-medium text-fg">
                          {b.pelaku.nama}
                        </span>
                        {b.pelaku.peran !== "sistem" && (
                          <span className="block text-[12px] text-fg-muted">
                            {LABEL_PERAN[b.pelaku.peran]}
                            {b.pelaku.opd ? ` · ${b.pelaku.opd}` : ""}
                          </span>
                        )}
                      </td>
                      <td className={KELAS_TD}>
                        <span className="block text-fg">{b.tindakan}</span>
                        {b.catatan && (
                          <span className="mt-0.5 block text-[12px] text-fg-muted">
                            “{b.catatan}”
                          </span>
                        )}
                      </td>
                      <td className={KELAS_TD}>
                        {b.aduan ? (
                          <Link
                            href={`/admin/aduan/${b.aduan.id}`}
                            className="font-medium tabular-nums text-brand hover:underline"
                          >
                            {b.aduan.kode}
                          </Link>
                        ) : (
                          <span className="text-fg">{b.objek.label ?? "-"}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
            <Pagination
              halaman={halaman}
              totalHalaman={totalHalaman}
              mulai={mulai}
              selesai={Math.min(halaman * perHalaman, total)}
              totalItem={total}
              onPindah={(h) => ubah({ hal: h === 1 ? null : String(h) }, false)}
            />
          </>
        )}
      </section>
    </div>
  );
}
