import * as React from "react";
import Link from "next/link";
import { MapPin, Phone } from "lucide-react";

/**
 * Komponen Footer Khusus Warga:
 * - Ukuran proporsional & sleek
 * - 3 Kolom informasi, menu warga, dan kontak darurat 112
 */
export function FooterWarga() {
  return (
    <footer className="border-t border-[#0F2C59] bg-[#0F2C59] text-[#F8FAFC]">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {/* Kolom 1: Profil ADUHAI & Alamat */}
          <div className="space-y-3">
            <div>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-none">
                ADUHAI
              </h3>
              <p className="mt-1 text-xs text-[#F8FAFC]/80 font-normal">
                Aduan &amp; Hasil Analisis Infrastruktur
              </p>
            </div>

            <p className="text-xs leading-relaxed text-[#F8FAFC]/85">
              ADUHAI membantu warga melaporkan kerusakan fasilitas umum, memantau
              proses perbaikan, dan memastikan setiap laporan mendapat tindak lanjut.
            </p>

            <div className="flex items-start gap-2 pt-1 text-xs leading-relaxed text-[#F8FAFC]/85">
              <MapPin className="h-4 w-4 shrink-0 text-white mt-0.5" aria-hidden="true" />
              <span>
                Jl. Prof. H. Soedarto, S.H., Tembalang, Semarang, Jawa Tengah 50275
              </span>
            </div>
          </div>

          {/* Kolom 2: Menu Warga & Telepon */}
          <div className="space-y-3 md:pl-6">
            <h3 className="text-base sm:text-lg font-bold tracking-tight text-white leading-none">
              Menu Warga
            </h3>

            <ul className="space-y-2 text-xs text-[#F8FAFC]/85 pt-1">
              <li>
                <Link href="/warga" className="transition-colors hover:text-white hover:underline">
                  Beranda
                </Link>
              </li>
              <li>
                <Link href="/warga/laporanku" className="transition-colors hover:text-white hover:underline">
                  Laporanku
                </Link>
              </li>
              <li>
                <Link href="/warga/verifikasi" className="transition-colors hover:text-white hover:underline">
                  Verifikasi Perbaikan
                </Link>
              </li>
              <li>
                <Link href="/warga/bantuan" className="transition-colors hover:text-white hover:underline">
                  Bantuan
                </Link>
              </li>
            </ul>

            <div className="flex items-center gap-2 pt-1 text-xs font-normal text-[#F8FAFC]">
              <Phone className="h-3.5 w-3.5 shrink-0 text-white" aria-hidden="true" />
              <span>+62-8809-2232-2321</span>
            </div>
          </div>

          {/* Kolom 3: Hubungi Kami & Layanan Darurat */}
          <div className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold tracking-tight text-white leading-none">
              Hubungi Kami
            </h3>

            <div className="rounded-lg border border-white/20 bg-white/5 p-3.5 text-xs leading-relaxed text-[#C7D2E3]">
              <p className="font-semibold text-white">
                Aduan darurat (pohon tumbang, banjir):
              </p>
              <p className="mt-0.5 text-sm font-bold text-amber-300">
                Hubungi 112 (Bebas Pulsa)
              </p>
              <p className="mt-2 text-[11px] text-slate-300">
                Jam layanan admin: Senin–Jumat, 08.00–16.00 WIB.
              </p>
            </div>
          </div>
        </div>

        {/* Baris Hak Cipta */}
        <div className="mt-8 border-t border-white/10 pt-5 text-center text-[11px] text-slate-400">
          <p>© {new Date().getFullYear()} ADUHAI Kota Semarang. Hak Cipta Dilindungi.</p>
        </div>
      </div>
    </footer>
  );
}
