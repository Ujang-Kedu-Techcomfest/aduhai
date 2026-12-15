import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { KerangkaStatistikPublik, KontenStatistikPublik } from "@/components/publik/halaman-statistik";

export const metadata: Metadata = {
  title: "Tentang & Statistik — ADUHAI",
  description:
    "Mengenal sistem akuntabilitas ADUHAI serta statistik transparansi penanganan aduan infrastruktur Kota Semarang.",
};

async function KontenStatistikWarga() {
  await connection();
  await requireRole("warga");
  return <KontenStatistikPublik mode="warga" />;
}

export default function HalamanStatistikWarga() {
  return (
    <Suspense fallback={<KerangkaStatistikPublik />}>
      <KontenStatistikWarga />
    </Suspense>
  );
}
