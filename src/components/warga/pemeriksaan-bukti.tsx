import { Muncul } from "@/components/gerak";

/** Pemeriksaan yang harus dilalui sebelum aduan dinyatakan selesai (DESIGN.md §4.2). */
const PEMERIKSAAN = [
  { oleh: "Sistem", isi: "Foto bukti diambil maksimal 30 meter dari titik laporan, dicek dari GPS ponsel petugas." },
  { oleh: "Sistem", isi: "Foto diambil langsung dari kamera, bukan dari galeri. Waktunya dari jam server, bukan jam ponsel." },
  { oleh: "AI", isi: "Foto sebelum dan sesudah dibandingkan. Bila hasilnya meragukan, admin kota yang memutuskan." },
  { oleh: "Warga", isi: "Pelapor punya 14 hari untuk menilai. Bila belum beres, laporan baru tertaut ke aduan lama." },
] as const;

const WARNA_LABEL: Record<(typeof PEMERIKSAAN)[number]["oleh"], string> = {
  Sistem: "bg-status-info-bg text-status-info-fg",
  AI: "bg-status-dikerjakan-bg text-status-dikerjakan-fg",
  Warga: "bg-oranye-soft text-oranye-strong",
};

/** Seksi pembeda ADUHAI: kenapa status "Selesai" bisa dipercaya. */
export function PemeriksaanBukti() {
  return (
    <section className="border-y border-border bg-card py-14 sm:py-20">
      <div className="wadah grid gap-10 lg:grid-cols-12 lg:gap-16">
        <Muncul className="lg:col-span-5">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#2F57C2]">Jaminan bukti</p>
          <h2 className="mt-2 text-balance text-[24px] font-bold leading-tight tracking-tight text-fg sm:text-[30px]">
            Dinas tidak bisa menyatakan selesai tanpa bukti
          </h2>
          <p className="mt-3 text-[16px] leading-relaxed text-fg-muted-strong">
            Status Selesai hanya muncul setelah bukti perbaikan lolos pemeriksaan berikut. Semua tercatat di
            riwayat aduan dan tidak bisa diubah.
          </p>
          <p className="mt-4 text-[13px] text-fg-muted">
            AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto.
          </p>
        </Muncul>

        <ol className="divide-y divide-border border-y border-border lg:col-span-7">
          {PEMERIKSAAN.map((p, i) => (
            <Muncul as="li" tunda={i * 0.08} key={p.isi} className="group grid grid-cols-[28px_72px_1fr] items-start gap-3 py-5 transition-colors duration-200 hover:bg-page sm:grid-cols-[32px_88px_1fr] sm:gap-4 sm:px-2">
              <span className="pt-1 text-[13px] font-semibold tabular-nums text-fg-muted transition-colors group-hover:text-brand">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className={`inline-flex h-7 w-fit items-center rounded-full px-2.5 text-[12px] font-semibold ${WARNA_LABEL[p.oleh]}`}>
                {p.oleh}
              </span>
              <p className="text-[15px] leading-relaxed text-fg">{p.isi}</p>
            </Muncul>
          ))}
        </ol>
      </div>
    </section>
  );
}
