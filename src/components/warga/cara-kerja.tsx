import { Activity, Camera, ShieldCheck } from "lucide-react";
import { Muncul } from "@/components/gerak";

const LANGKAH = [
  {
    judul: "Temukan & Laporkan",
    deskripsi:
      "Ada fasilitas umum yang rusak? Ambil foto dan kirim laporan langsung dari lokasi. Lengkapi informasi singkat agar petugas tahu apa yang perlu diperbaiki.",
    ikon: Camera,
  },
  {
    judul: "Pantau Prosesnya",
    deskripsi:
      "Ikuti perkembangan laporanmu, mulai dari diverifikasi, ditangani dinas, hingga perbaikan selesai.",
    ikon: Activity,
  },
  {
    judul: "Pastikan Hasilnya",
    deskripsi:
      "Lihat foto sebelum dan sesudah, lalu nilai hasilnya. Jika belum beres, laporkan lagi dan laporan baru otomatis tertaut ke aduan lama.",
    ikon: ShieldCheck,
  },
];

/** Seksi "Cara Kerja ADUHAI": tiga langkah dengan aksen oranye. */
export function CaraKerjaAduhai() {
  return (
    <section className="bg-page py-16 sm:py-20">
      <div className="wadah">
        <Muncul className="max-w-2xl">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-oranye-strong">
            Bersama awasi, bersama perbaiki
          </p>
          <h2 className="mt-1.5 text-[26px] font-bold tracking-tight text-fg sm:text-[32px]">
            Cara Kerja ADUHAI
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-fg-muted-strong">
            Temukan kerusakan, sampaikan laporan, dan ikut pantau proses perbaikannya. Semudah itu ikut
            menjaga fasilitas umum di sekitar kita.
          </p>
        </Muncul>

        <ol className="relative mt-10 grid gap-5 md:grid-cols-3">
          {LANGKAH.map(({ judul, deskripsi, ikon: Ikon }, i) => (
            <Muncul as="li" key={judul} tunda={i * 0.08}>
              <div className="group relative h-full overflow-hidden rounded-large border border-border bg-card p-6 shadow-card transition-[transform,box-shadow] duration-[var(--duration-sedang)] ease-[var(--ease-out)] hover:-translate-y-1 hover:shadow-[0_16px_32px_-12px_rgb(217_72_15/0.25)] sm:p-7">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-4 top-3 text-[72px] font-black leading-none text-oranye/[0.07] transition-colors duration-[var(--duration-lambat)] group-hover:text-oranye/[0.13]"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="relative flex h-14 w-14 items-center justify-center rounded-large bg-oranye text-white shadow-[0_8px_20px_-6px_rgb(217_72_15/0.55)] transition-transform duration-[var(--duration-lambat)] ease-[var(--ease-out)] group-hover:-rotate-6 group-hover:scale-105">
                  <Ikon className="h-7 w-7" strokeWidth={2} aria-hidden="true" />
                </span>
                <h3 className="relative mt-5 text-[18px] font-bold text-fg">
                  <span className="text-oranye-strong">{String(i + 1).padStart(2, "0")}.</span> {judul}
                </h3>
                <p className="relative mt-2 text-[14px] leading-relaxed text-fg-muted-strong">{deskripsi}</p>
              </div>
            </Muncul>
          ))}
        </ol>
      </div>
    </section>
  );
}
