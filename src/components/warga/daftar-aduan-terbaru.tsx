import type { AduanPublik } from "@/server/dal/publik";
import { EmptyState } from "@/components/ui";
import { Muncul } from "@/components/gerak";
import { KartuAduan } from "./kartu-aduan";
import { JudulSeksi, TautanAksiSeksi } from "@/components/publik/judul-seksi";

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
    <section id="aduan-terbaru" className="relative scroll-mt-24 bg-page pt-14 sm:pt-20">
      <div className="wadah">
        <JudulSeksi
          eyebrow="Aduan terbaru"
          judul="Laporan warga hari ini"
          deskripsi="Aduan yang baru masuk dan sampai tahap mana penanganannya sekarang."
          aksi={tautanSemua ? <TautanAksiSeksi href={tautanSemua}>Lihat semua aduan</TautanAksiSeksi> : undefined}
        />
        {aduan === null ? (
          <div role="alert" className="rounded-card border border-status-bahaya-fg/30 bg-status-bahaya-bg px-5 py-4 text-[14px] text-status-bahaya-fg">
            Daftar aduan tidak dapat dimuat saat ini. Muat ulang halaman beberapa saat lagi.
          </div>
        ) : aduan.length === 0 ? (
          <EmptyState
            className=""
            judul="Belum ada aduan"
            deskripsi="Aduan yang masuk dari warga akan tampil di sini beserta tahap penanganannya."
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
