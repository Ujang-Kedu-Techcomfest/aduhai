import { ScanSearch, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import { Muncul } from "@/components/gerak";

type Pelaku = "Sistem" | "AI" | "Warga";

/** Ikon pelaku pemeriksaan; satu gaya netral (warna tidak bermakna di sini, jadi tidak dibedakan). */
const IKON_PELAKU: Record<Pelaku, LucideIcon> = { Sistem: ShieldCheck, AI: ScanSearch, Warga: Users };

/** Pemeriksaan yang harus dilalui sebelum aduan dinyatakan selesai (DESIGN.md §4.2). */
const PEMERIKSAAN: { oleh: Pelaku; judul: string; isi: string; catatan?: string }[] = [
  {
    oleh: "Sistem",
    judul: "Lokasi terkunci ≤ 30 m",
    isi: "Foto bukti diambil maksimal 30 meter dari titik laporan, dicek dari GPS ponsel petugas.",
  },
  {
    oleh: "Sistem",
    judul: "Langsung dari kamera",
    isi: "Bukan dari galeri. Waktunya dari jam server, bukan jam ponsel.",
  },
  {
    oleh: "AI",
    judul: "Dibandingkan AI, diputus admin",
    isi: "Foto sebelum dan sesudah dibandingkan. Bila hasilnya meragukan, admin kota yang memutuskan.",
    catatan: "AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto.",
  },
  {
    oleh: "Warga",
    judul: "Warga yang menilai",
    isi: "Pelapor punya 14 hari untuk menilai. Bila belum beres, laporan baru tertaut ke aduan lama.",
  },
];

/** Seksi pembeda ADUHAI: kenapa status "Selesai" bisa dipercaya. */
export function PemeriksaanBukti() {
  return (
    <section className="border-y border-border bg-card py-14 sm:py-20">
      <div className="wadah grid gap-10 lg:grid-cols-12 lg:gap-16">
        {/* Judul tetap menempel saat daftar digulir (desktop), agar kolom kiri tidak kosong. */}
        <Muncul className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#2F57C2]">Jaminan bukti</p>
            <h2 className="mt-2 text-balance text-[24px] font-bold leading-tight tracking-tight text-fg sm:text-[30px]">
              Dinas tidak bisa menyatakan selesai tanpa bukti
            </h2>
            <p className="mt-3 text-[16px] leading-relaxed text-fg-muted-strong">
              Status Selesai hanya muncul setelah bukti perbaikan lolos empat pemeriksaan ini. Semua tercatat di
              riwayat aduan dan tidak bisa diubah.
            </p>
          </div>
        </Muncul>

        <ol className="divide-y divide-border border-y border-border lg:col-span-7">
          {PEMERIKSAAN.map((p, i) => {
            const Ikon = IKON_PELAKU[p.oleh];
            return (
              <Muncul
                as="li"
                tunda={i * 0.08}
                key={p.judul}
                className="group grid grid-cols-[28px_1fr] items-start gap-3 py-5 transition-colors duration-200 hover:bg-page sm:grid-cols-[36px_1fr] sm:gap-4 sm:px-2"
              >
                <span className="pt-0.5 text-[13px] font-semibold tabular-nums text-fg-muted transition-colors group-hover:text-brand">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                    <h3 className="text-[16px] font-semibold leading-snug text-fg">{p.judul}</h3>
                    <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-border bg-page px-2.5 text-[12px] font-medium text-fg-muted-strong">
                      <Ikon className="h-3.5 w-3.5 text-brand/70" aria-hidden="true" />
                      {p.oleh}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-fg-muted-strong">{p.isi}</p>
                  {p.catatan && (
                    <p className="mt-2 border-l-2 border-border pl-3 text-[13px] leading-relaxed text-fg-muted">{p.catatan}</p>
                  )}
                </div>
              </Muncul>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
