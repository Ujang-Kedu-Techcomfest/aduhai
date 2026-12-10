import { Activity, Camera, Map as IkonPeta, ShieldCheck, Star } from "lucide-react";
import { Peta3dAuth } from "./peta-3d-auth";

const POIN = [
  { ikon: Camera, teks: "Laporan dengan foto dan GPS asli" },
  { ikon: IkonPeta, teks: "Peta interaktif: titik aduan, prioritas & fasilitas penting" },
  { ikon: Activity, teks: "Pantau status dari diterima sampai selesai" },
  { ikon: Star, teks: "Nilai hasil, laporkan lagi bila belum beres" },
];

/**
 * Angka contoh sesuai Figma (keputusan pemilik produk, 1 Des 2026: tampilkan sebagai contoh).
 * TODO: ganti dengan statistik publik asli (sub-rencana 06).
 */
const ANGKA_CONTOH = [
  { nilai: "318", label: "terbukti selesai" },
  { nilai: "82%", label: "lolos cek pertama" },
  { nilai: "2,5 hari", label: "rata-rata respons" },
];

/** Panel kiri halaman Masuk & Daftar (desktop). */
export function PanelAuth() {
  return (
    <aside className="relative isolate hidden overflow-hidden bg-gradient-to-b from-[#1A3D78] to-[#050F24] text-fg-inverse lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:p-10 xl:p-12">
      {/* Cahaya lembut di belakang ilustrasi */}
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#3B82F6]/20 blur-[110px]" />

      <div className="auth-muncul flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-control bg-white text-brand">
          <ShieldCheck className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="leading-tight">
          <span className="block text-[20px] font-bold tracking-tight">ADUHAI</span>
          <span className="block text-[12px] text-white/70">Aduan &amp; Hasil Analisis Infrastruktur</span>
        </span>
      </div>

      <div className="max-w-xl">
        <h2 className="auth-muncul text-balance text-[34px] font-bold leading-[1.12] tracking-tight [animation-delay:80ms] xl:text-[40px]">
          Lapor kerusakan, pantau sampai beres.
        </h2>
        <p className="auth-muncul mt-3 text-[15px] leading-relaxed text-white/75 [animation-delay:140ms]">
          Foto langsung dari lokasi, AI membantu memeriksa, dinas memperbaiki, dan Anda yang menilai hasilnya.
        </p>
      </div>

      <div className="auth-muncul min-h-0 flex-1 [animation-delay:200ms]">
        <Peta3dAuth />
      </div>

      <ul className="grid grid-cols-2 gap-x-5 gap-y-3">
        {POIN.map(({ ikon: Ikon, teks }, i) => (
          <li
            key={teks}
            className="auth-muncul flex items-center gap-2.5 text-[13.5px] leading-snug text-white/90"
            style={{ animationDelay: `${260 + i * 60}ms` }}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-white/10 ring-1 ring-inset ring-white/10">
              <Ikon className="h-4 w-4 text-[#FDE68A]" strokeWidth={2} aria-hidden="true" />
            </span>
            {teks}
          </li>
        ))}
      </ul>

      <dl className="auth-muncul flex gap-10 border-t border-white/10 pt-5 [animation-delay:480ms]">
        {ANGKA_CONTOH.map((a) => (
          <div key={a.label} className="flex flex-col-reverse">
            <dt className="text-[12px] text-white/65">{a.label}</dt>
            <dd className="text-[22px] font-bold tabular-nums">{a.nilai}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
