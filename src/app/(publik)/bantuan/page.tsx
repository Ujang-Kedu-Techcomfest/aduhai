import type { Metadata } from "next";
import { BantuanPublikClient } from "@/components/publik";

export const metadata: Metadata = {
  title: "Bantuan & Panduan — ADUHAI",
  description:
    "Panduan memotret kerusakan, pemeriksaan AI, penggabungan laporan ganda radius 20 m, arti status, dan cara menilai hasil perbaikan di ADUHAI.",
};

export default function HalamanBantuanPublik() {
  return <BantuanPublikClient />;
}
