import type { Metadata } from "next";
import { Suspense } from "react";
import { KerangkaStatistikPublik, KontenStatistikPublik } from "@/components/publik/halaman-statistik";

export const metadata: Metadata = {
  title: "Tentang & Statistik — ADUHAI",
  description:
    "Mengenal sistem akuntabilitas ADUHAI serta statistik transparansi penanganan aduan infrastruktur Kota Semarang.",
};

export default function HalamanStatistikPublik() {
  return (
    <Suspense fallback={<KerangkaStatistikPublik />}>
      <KontenStatistikPublik mode="tamu" />
    </Suspense>
  );
}
