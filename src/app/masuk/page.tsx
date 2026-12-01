import Link from "next/link";
import { ArrowLeft, Camera, CheckCircle2, ShieldCheck } from "lucide-react";
import { serverEnv } from "@/lib/env";
import { FormMasuk } from "./form-masuk";

export default function HalamanMasuk() {
  return (
    <div className="min-h-screen bg-page">
      <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-control px-2 text-[13px] font-medium text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Kembali ke Beranda Publik</span>
          </Link>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Panel Info Brand */}
          <section className="rounded-large bg-gradient-to-br from-brand-hover via-brand to-brand-dark p-6 text-fg-inverse shadow-card sm:p-8 lg:col-span-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-control bg-white/15">
                <ShieldCheck className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[18px] font-bold tracking-tight leading-none">
                  ADUHAI
                </p>
                <p className="mt-1 text-[11px] text-white/75">
                  Kota Semarang · Smart Governance
                </p>
              </div>
            </div>

            <h2 className="mt-6 text-[22px] font-bold leading-snug sm:text-[24px]">
              Kawal Perbaikan Fasilitas Umum Sampai Terbukti Tuntas
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-white/80">
              Setiap laporan tercatat di jejak audit yang tidak dapat dihapus,
              dengan bukti foto langsung dari lokasi.
            </p>

            <ul className="mt-6 space-y-3 text-[13px] text-white/90">
              <li className="flex items-start gap-2.5">
                <Camera
                  className="mt-0.5 h-4 w-4 shrink-0 text-badge-champagne-bg"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>
                  Verifikasi bukti <strong>[Sistem]</strong> (kamera langsung,
                  GPS ≤ 30 m, waktu server)
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-badge-champagne-bg"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>
                  Penilaian <strong>[AI]</strong> sebelum–sesudah dan kontrol
                  hasil oleh warga
                </span>
              </li>
            </ul>
          </section>

          {/* Form Masuk */}
          <main className="lg:col-span-7">
            <FormMasuk demo={serverEnv.DEMO_LOGIN_ENABLED} />
          </main>
        </div>
      </div>
    </div>
  );
}
