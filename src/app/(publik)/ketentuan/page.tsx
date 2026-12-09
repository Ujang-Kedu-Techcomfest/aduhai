import type { Metadata } from "next";
import { IsiKetentuanLayanan } from "@/components/auth/dokumen-legal";

export const metadata: Metadata = {
  title: "Ketentuan Layanan — ADUHAI",
  description:
    "Aturan pemakaian ADUHAI: akun pengguna, keabsahan laporan, penggunaan yang dilarang, dan jejak audit aduan.",
};

export default function HalamanKetentuan() {
  return (
    <div className="wadah space-y-7 py-7 sm:py-9 text-fg">
      <div className="space-y-1.5">
        <h1 className="text-[28px] sm:text-[36px] font-bold tracking-tight text-fg leading-tight">
          Ketentuan Layanan ADUHAI
        </h1>
        <p className="w-full text-sm sm:text-[17px] text-fg-muted-strong">
          ADUHAI · Layanan Pengaduan Infrastruktur Publik
        </p>
      </div>
      <article className="max-w-3xl rounded-card border border-border bg-card p-6 shadow-card sm:p-8">
        <IsiKetentuanLayanan />
      </article>
    </div>
  );
}
