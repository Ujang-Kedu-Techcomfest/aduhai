import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { AduanPublik } from "@/server/dal/publik";
import { EmptyState } from "@/components/ui";
import { Muncul } from "@/components/gerak";
import { KartuAduan } from "./kartu-aduan";

export interface DaftarAduanTerbaruProps {
  /** `null` = data gagal dimuat (tampilkan keadaan error). */
  aduan: AduanPublik[] | null;
  tautanSemua?: string;
  denganTautanDetail?: boolean;
  /** Awalan URL detail saat `denganTautanDetail` aktif (bawaan `/warga/aduan`). */
  awalanDetail?: string;
}

/** Seksi "Aduan terbaru": daftar aduan publik asli beserta tahapnya. */
export function DaftarAduanTerbaru({
  aduan,
  tautanSemua,
  denganTautanDetail = false,
  awalanDetail = "/warga/aduan",
}: DaftarAduanTerbaruProps) {
  return (
    <section id="aduan-terbaru" className="relative scroll-mt-24 bg-page pb-16 pt-6 sm:pb-20">
      <div className="wadah">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[26px] font-bold tracking-tight text-fg sm:text-[30px]">Aduan terbaru</h2>
            <p className="mt-2 max-w-xl text-[16px] text-fg-muted-strong">
              Laporan warga yang masuk dan sampai tahap mana penanganannya sekarang.
            </p>
          </div>

          {tautanSemua && (
            <Link
              href={tautanSemua}
              className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-control border border-border bg-card px-4 text-[14px] font-semibold text-brand transition-colors hover:border-selection-border hover:bg-subtle sm:self-auto"
            >
              <span>Lihat semua aduan</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>

        {aduan === null ? (
          <div role="alert" className="mt-8 rounded-card border border-status-bahaya-fg/30 bg-status-bahaya-bg px-5 py-4 text-[14px] text-status-bahaya-fg">
            Daftar aduan tidak dapat dimuat saat ini. Muat ulang halaman beberapa saat lagi.
          </div>
        ) : aduan.length === 0 ? (
          <EmptyState
            className="mt-8"
            judul="Belum ada aduan"
            deskripsi="Aduan yang masuk dari warga akan tampil di sini beserta tahap penanganannya."
          />
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {aduan.map((a, i) => (
              <Muncul as="li" key={a.kode} tunda={(i % 3) * 0.08}>
                <KartuAduan
                  kode={a.kode}
                  kategori={a.kategoriNama}
                  status={a.status}
                  dibuatPada={a.dibuatPada}
                  alamat={a.alamat}
                  href={
                    denganTautanDetail
                      ? `${awalanDetail}/${encodeURIComponent(a.kode)}${
                          awalanDetail === "/warga/aduan" ? "?dari=semua" : ""
                        }`
                      : undefined
                  }
                />
              </Muncul>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
