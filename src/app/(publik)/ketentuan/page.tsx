import type { Metadata } from "next";
import { HalamanLegal } from "@/components/publik/halaman-legal";

export const metadata: Metadata = {
  title: "Ketentuan Layanan — ADUHAI",
  description:
    "Aturan pemakaian ADUHAI: akun pengguna, keabsahan laporan, penggunaan yang dilarang, dan jejak audit aduan.",
};

export default function HalamanKetentuan() {
  return <HalamanLegal jenis="ketentuan" />;
}
