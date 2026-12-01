import Link from "next/link";
import { ArrowRight, Map } from "lucide-react";
import { Muncul } from "@/components/gerak";

/** Pin contoh di peta ilustrasi (warna = status, sesuai token status). */
const PIN = [
  { x: 48, y: 38, warna: "bg-status-bahaya-fg", label: "Jl. Pandanaran", ket: "7 pelapor" },
  { x: 27, y: 66, warna: "bg-status-dikerjakan-fg", label: "Simpang Lima", ket: "Dalam pengerjaan" },
  { x: 76, y: 24, warna: "bg-status-sukses-fg", label: "Tembalang", ket: "Selesai" },
  { x: 66, y: 72, warna: "bg-accent-gold-strong", label: "Klipang Raya", ket: "11 pelapor" },
];

const LEGENDA = [
  { warna: "bg-status-bahaya-fg", label: "Prioritas tinggi" },
  { warna: "bg-status-dikerjakan-fg", label: "Dalam pengerjaan" },
  { warna: "bg-status-sukses-fg", label: "Selesai" },
];

/** Seksi "Transparansi Wilayah": ajakan memantau kondisi sekitar + peta ilustrasi. */
export function TransparansiWilayah({ mode = "publik" }: { mode?: "warga" | "publik" }) {
  return (
    <section className="bg-page pb-16 sm:pb-20">
      <div className="wadah">
        <Muncul>
          <div className="grid items-center gap-8 overflow-hidden rounded-large border border-border bg-card p-6 shadow-card sm:p-8 lg:grid-cols-2 lg:gap-12 lg:p-10">
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-oranye-strong">
                Transparansi wilayah
              </p>
              <h2 className="mt-1.5 text-[26px] font-bold tracking-tight text-fg sm:text-[32px]">
                Pantau Kondisi Infrastruktur di Sekitarmu
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-fg-muted-strong">
                Cari tahu kondisi infrastruktur di wilayahmu melalui laporan yang masuk dan proses perbaikan
                yang sedang berjalan.{" "}
                {mode === "warga" ? (
                  <>
                    Laporan milikmu bisa dipantau lewat menu{" "}
                    <Link
                      href="/warga/laporanku"
                      className="font-semibold text-oranye-strong underline-offset-4 hover:underline"
                    >
                      Laporanku
                    </Link>
                    .
                  </>
                ) : (
                  "Semua aduan tampil di peta beserta statusnya."
                )}
              </p>
              <Link
                href="/peta"
                className="group mt-6 inline-flex h-11 items-center gap-2 rounded-control bg-brand px-5 text-[14px] font-semibold text-fg-inverse transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-brand-hover active:scale-[0.97]"
              >
                <Map className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                Lihat Peta Infrastruktur
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-[var(--duration-sedang)] group-hover:translate-x-0.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Link>
            </div>

            {/* Peta ilustrasi (bukan peta sungguhan; peta interaktif ada di halaman Peta & Aduan) */}
            <figure className="relative">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-card border border-border bg-[#EAF0F7]">
                <svg
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full"
                  viewBox="0 0 500 312"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <rect width="500" height="312" fill="#EAF0F7" />
                  <path d="M0 0H500V40C380 60 300 20 180 34C100 44 40 30 0 38Z" fill="#BFDBFE" />
                  <path d="M-10 120Q120 175 250 135T520 150" stroke="#93C5FD" strokeWidth="9" fill="none" />
                  <g stroke="#FFFFFF" strokeLinecap="round">
                    <path d="M60 -10L230 330" strokeWidth="10" />
                    <path d="M-10 200L520 92" strokeWidth="10" />
                    <path d="M330 -10L360 330" strokeWidth="6" />
                    <path d="M-10 270L520 250" strokeWidth="6" />
                  </g>
                  <path d="M150 52Q300 72 420 290" stroke="#FDBA74" strokeWidth="5" fill="none" />
                  <g fill="#DCE6F2">
                    <rect x="380" y="150" width="70" height="46" rx="6" />
                    <rect x="40" y="226" width="80" height="40" rx="6" />
                    <rect x="250" y="190" width="56" height="38" rx="6" />
                  </g>
                </svg>

                {PIN.map((p) => (
                  <div
                    key={p.label}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${p.x}%`, top: `${p.y}%` }}
                  >
                    <span className="relative flex h-4 w-4">
                      <span className={`absolute inline-flex h-full w-full rounded-full ${p.warna} animate-denyut`} />
                      <span className={`relative inline-flex h-4 w-4 rounded-full border-2 border-white ${p.warna} shadow`} />
                    </span>
                    <span className="pointer-events-none absolute left-1/2 top-6 hidden -translate-x-1/2 whitespace-nowrap rounded-control bg-card px-2.5 py-1.5 text-[11px] shadow-card ring-1 ring-black/5 sm:block">
                      <span className="block font-semibold text-fg">{p.label}</span>
                      <span className="text-fg-muted">{p.ket}</span>
                    </span>
                  </div>
                ))}
              </div>
              <figcaption className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-fg-muted-strong">
                {LEGENDA.map((l) => (
                  <span key={l.label} className="inline-flex items-center gap-1.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${l.warna}`} aria-hidden="true" />
                    {l.label}
                  </span>
                ))}
              </figcaption>
            </figure>
          </div>
        </Muncul>
      </div>
    </section>
  );
}
