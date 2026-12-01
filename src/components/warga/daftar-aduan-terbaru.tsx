import type { AduanPublik } from "@/server/dal/publik";
import { EmptyState } from "@/components/ui";
import { Muncul } from "@/components/gerak";
import { KartuAduan } from "./kartu-aduan";

export interface DaftarAduanTerbaruProps {
  /** `null` = data gagal dimuat (tampilkan keadaan error). */
  aduan: AduanPublik[] | null;
}

/** Seksi "Aduan terbaru": daftar aduan publik asli beserta tahapnya. */
export function DaftarAduanTerbaru({ aduan }: DaftarAduanTerbaruProps) {
  return (
    <section id="aduan-terbaru" className="relative scroll-mt-24 bg-page pb-16 pt-6 sm:pb-20">
      <div className="wadah">
        <h2 className="text-[26px] font-bold tracking-tight text-fg sm:text-[30px]">Aduan terbaru</h2>
        <p className="mt-2 max-w-xl text-[16px] text-fg-muted-strong">
          Laporan warga yang masuk dan sampai tahap mana penanganannya sekarang.
        </p>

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
                />
              </Muncul>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
