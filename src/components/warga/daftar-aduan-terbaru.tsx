import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { AduanPublik } from "@/server/dal/publik";
import { EmptyState } from "@/components/ui";
import { Muncul } from "@/components/gerak";
import { KartuAduan } from "./kartu-aduan";

export interface DaftarAduanTerbaruProps {
  aduan: AduanPublik[];
  mode?: "warga" | "publik";
}

/** Seksi "Pengaduan Terbaru": grid kartu aduan publik terbaru (data asli). */
export function DaftarAduanTerbaru({ aduan, mode = "publik" }: DaftarAduanTerbaruProps) {
  const hrefSemua = mode === "publik" ? "/peta" : "/warga/laporanku";

  return (
    <section className="relative bg-[#EEF4FC] pb-16 pt-4 sm:pb-20">
      <div className="wadah">
        <Muncul className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-oranye-strong">
              Laporan warga
            </p>
            <h2 className="mt-1.5 text-[26px] font-bold tracking-tight text-fg sm:text-[32px]">
              Pengaduan Terbaru
            </h2>
            <p className="mt-1.5 max-w-xl text-[15px] text-fg-muted-strong">
              Laporan terkini dari masyarakat sekitar dan progres perbaikannya.
            </p>
          </div>
          <Link
            href={hrefSemua}
            className="group inline-flex h-10 shrink-0 items-center gap-1.5 self-start rounded-control border border-border-control bg-card px-4 text-[14px] font-semibold text-brand transition-colors hover:bg-subtle sm:self-auto"
          >
            Lihat semua laporan
            <ArrowRight
              className="h-4 w-4 transition-transform duration-[var(--duration-sedang)] group-hover:translate-x-0.5"
              strokeWidth={2}
              aria-hidden="true"
            />
          </Link>
        </Muncul>

        {aduan.length === 0 ? (
          <EmptyState
            className="mt-8"
            judul="Belum ada laporan"
            deskripsi="Laporan warga yang sudah diverifikasi akan tampil di sini."
          />
        ) : (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {aduan.map((a, i) => (
              <Muncul as="li" key={a.kode} tunda={Math.min(i, 5) * 0.06}>
                <KartuAduan
                  kode={a.kode}
                  kategori={a.kategoriNama}
                  status={a.status}
                  dibuatPada={a.dibuatPada}
                  alamat={a.alamat}
                  href={`/peta?q=${encodeURIComponent(a.kode)}`}
                />
              </Muncul>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
