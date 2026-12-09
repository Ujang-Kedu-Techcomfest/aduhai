import type { Metadata } from "next";
import { IsiKebijakanPrivasi } from "@/components/auth/dokumen-legal";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — ADUHAI",
  description:
    "Data yang dikumpulkan ADUHAI, cara identitas pelapor dilindungi di papan publik, dan hak Anda sebagai pemilik data.",
};

export default function HalamanPrivasi() {
  return (
    <div className="wadah space-y-7 py-7 sm:py-9 text-fg">
      <div className="space-y-1.5">
        <h1 className="text-[28px] sm:text-[36px] font-bold tracking-tight text-fg leading-tight">
          Kebijakan Privasi ADUHAI
        </h1>
        <p className="w-full text-sm sm:text-[17px] text-fg-muted-strong">
          Pemerintah Kota Semarang · Layanan Pengaduan Infrastruktur Publik
        </p>
      </div>
      <article className="max-w-3xl rounded-card border border-border bg-card p-6 shadow-card sm:p-8">
        <IsiKebijakanPrivasi />
      </article>
    </div>
  );
}
