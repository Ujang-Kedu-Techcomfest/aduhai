import { Activity, Camera, ShieldCheck, Star } from "lucide-react";

const POIN = [
  { ikon: Camera, teks: "Laporan dengan foto dan GPS asli" },
  { ikon: Activity, teks: "Pantau status dari diterima sampai selesai" },
  { ikon: Star, teks: "Nilai hasil perbaikan, laporkan lagi bila belum beres" },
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
    <aside className="relative isolate hidden overflow-hidden bg-gradient-to-b from-[#1A3D78] to-[#050F24] text-fg-inverse lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:p-12 xl:p-14">
      {/* Cincin dekoratif dari desain Figma */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -right-40 -z-10 h-[520px] w-[520px] rounded-full border-[56px] border-white/[0.04]"
      />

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
        <h2 className="auth-muncul text-balance text-[40px] font-bold leading-[1.12] tracking-tight [animation-delay:80ms] xl:text-[46px]">
          Lapor kerusakan, pantau sampai beres.
        </h2>
        <p className="auth-muncul mt-4 text-[16px] leading-relaxed text-white/75 [animation-delay:140ms]">
          Foto langsung dari lokasi, AI membantu memeriksa, dinas memperbaiki, dan Anda yang menilai hasilnya.
        </p>
        <ul className="mt-7 space-y-3.5">
          {POIN.map(({ ikon: Ikon, teks }, i) => (
            <li
              key={teks}
              className="auth-muncul flex items-center gap-3 text-[15px] text-white/90"
              style={{ animationDelay: `${200 + i * 70}ms` }}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-white/10">
                <Ikon className="h-[18px] w-[18px] text-[#FDE68A]" strokeWidth={2} aria-hidden="true" />
              </span>
              {teks}
            </li>
          ))}
        </ul>
      </div>

      <dl className="auth-muncul flex gap-10 [animation-delay:420ms]">
        {ANGKA_CONTOH.map((a) => (
          <div key={a.label} className="flex flex-col-reverse">
            <dt className="text-[12px] text-white/65">{a.label}</dt>
            <dd className="text-[24px] font-bold tabular-nums">{a.nilai}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
