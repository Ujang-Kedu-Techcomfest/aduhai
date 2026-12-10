import { Muncul } from "@/components/gerak/muncul";

/**
 * Kepala seksi seragam untuk halaman tamu & warga: eyebrow kecil, judul, deskripsi, dan aksi opsional
 * di kanan (turun ke bawah judul di layar sempit).
 */
export function JudulSeksi({
  eyebrow,
  judul,
  deskripsi,
  aksi,
  id,
}: {
  eyebrow: string;
  judul: string;
  deskripsi?: React.ReactNode;
  aksi?: React.ReactNode;
  id?: string;
}) {
  return (
    <Muncul className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#2F57C2]">{eyebrow}</p>
        <h2 id={id} className="mt-2 text-[24px] font-bold leading-tight tracking-tight text-fg sm:text-[30px]">
          {judul}
        </h2>
        {deskripsi && <p className="mt-2 text-[15px] leading-relaxed text-fg-muted-strong">{deskripsi}</p>}
      </div>
      {aksi && <div className="shrink-0">{aksi}</div>}
    </Muncul>
  );
}

/** Tombol aksi sekunder untuk JudulSeksi; panah bergeser saat disorot. */
export { TautanAksiSeksi } from "./tautan-aksi-seksi";
