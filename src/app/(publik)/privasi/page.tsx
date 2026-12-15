import type { Metadata } from "next";
import { HalamanLegal } from "@/components/publik/halaman-legal";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — ADUHAI",
  description:
    "Data yang dikumpulkan ADUHAI, cara identitas pelapor dilindungi di papan publik, dan hak Anda sebagai pemilik data.",
};

export default function HalamanPrivasi() {
  return <HalamanLegal jenis="privasi" />;
}
