import Link from "next/link";
import { Clock, MapPin, Phone, ShieldCheck } from "lucide-react";
import { MENU_PUBLIK, MENU_WARGA } from "./navigasi-role";
import { KembaliKeAtas } from "./kembali-ke-atas";

const LAYANAN = {
  publik: [
    { label: "Lacak kode aduan", href: "/aduan" },
    { label: "Peta sebaran aduan", href: "/peta" },
    { label: "Statistik & transparansi", href: "/statistik" },
    { label: "Daftar akun warga", href: "/daftar" },
  ],
  warga: [
    { label: "Buat laporan baru", href: "/warga/lapor" },
    { label: "Semua laporan kota", href: "/warga/semua-laporan" },
    { label: "Notifikasi", href: "/warga/notifikasi" },
    { label: "Profil saya", href: "/warga/profil" },
  ],
} as const;

/** Tautan footer dengan garis bawah yang tumbuh dari kiri saat disorot. */
function TautanFooter({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="group relative inline-flex min-h-9 items-center text-[13.5px] text-white/70 transition-colors duration-200 hover:text-white md:min-h-0 md:py-1"
    >
      <span className="relative">
        {children}
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 left-0 h-px w-full origin-left scale-x-0 bg-white/80 transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-x-100"
        />
      </span>
    </Link>
  );
}

function JudulKolom({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-white/50">{children}</p>;
}

/** Footer bersama tamu & warga: identitas, menu sesuai peran, layanan, kontak, dan baris legal. */
export function FooterSitus({ mode }: { mode: "publik" | "warga" }) {
  const menu = mode === "warga" ? MENU_WARGA : MENU_PUBLIK;
  const beranda = mode === "warga" ? "/warga" : "/";
  return (
    <footer className="bg-[#0F2C59] text-white">
      <div className="wadah grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
        <div className="space-y-4 sm:col-span-2 lg:col-span-4">
          <Link href={beranda} className="inline-flex items-center gap-2.5" aria-label="Beranda ADUHAI">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white text-[#0F2C59]">
              <ShieldCheck className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-[17px] font-bold tracking-tight">ADUHAI</span>
              <span className="block text-[11px] text-white/60">Aduan &amp; Hasil Analisis Infrastruktur</span>
            </span>
          </Link>
          <p className="max-w-sm text-[13.5px] leading-relaxed text-white/70">
            Warga melapor kerusakan fasilitas umum, dinas memperbaiki, dan setiap penyelesaian wajib disertai bukti
            foto dari lokasi.
          </p>
        </div>

        <nav aria-label="Menu footer" className="lg:col-span-2">
          <JudulKolom>Menu</JudulKolom>
          <ul className="space-y-1">
            {menu
              .filter((m) => !m.segera)
              .map((m) => (
                <li key={m.id}>
                  <TautanFooter href={m.href}>{m.label}</TautanFooter>
                </li>
              ))}
          </ul>
        </nav>

        <nav aria-label="Layanan" className="lg:col-span-3">
          <JudulKolom>Layanan</JudulKolom>
          <ul className="space-y-1">
            {LAYANAN[mode].map((l) => (
              <li key={l.href}>
                <TautanFooter href={l.href}>{l.label}</TautanFooter>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sm:col-span-2 lg:col-span-3">
          <JudulKolom>Hubungi kami</JudulKolom>
          <ul className="space-y-2.5 text-[13.5px] text-white/70">
            <li className="flex gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-white/50" aria-hidden="true" />
              Jl. Prof. H. Soedarto, S.H., Tembalang, Semarang 50275
            </li>
            <li className="flex gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-white/50" aria-hidden="true" />
              <a href="tel:+62880922322321" className="transition-colors hover:text-white">
                +62-8809-2232-2321
              </a>
            </li>
            <li className="flex gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-white/50" aria-hidden="true" />
              Senin–Jumat, 08.00–16.00 WIB
            </li>
          </ul>
          <a
            href="tel:112"
            className="mt-4 flex items-center justify-between gap-3 rounded-control border border-white/15 px-3.5 py-2.5 text-[13px] transition-colors hover:border-white/35 hover:bg-white/5"
          >
            <span className="text-white/70">Darurat (pohon tumbang, banjir)</span>
            <span className="font-bold tabular-nums text-[#FDBA74]">112</span>
          </a>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="wadah flex flex-col gap-3 py-5 text-[12.5px] text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© ADUHAI · Pemerintah Kota Semarang</p>
          <div className="flex items-center gap-5">
            <Link href="/ketentuan" className="transition-colors hover:text-white">
              Ketentuan Layanan
            </Link>
            <Link href="/privasi" className="transition-colors hover:text-white">
              Kebijakan Privasi
            </Link>
            <KembaliKeAtas />
          </div>
        </div>
      </div>
    </footer>
  );
}
