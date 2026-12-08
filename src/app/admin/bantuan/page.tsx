import type { Metadata } from "next";
import { HalamanAdmin, KepalaHalaman } from "@/components/admin/halaman-admin";
import { BantuanAdmin } from "@/components/admin/bantuan-admin";

export const metadata: Metadata = { title: "Bantuan & Panduan | ADUHAI" };

/** Bantuan & Panduan admin: alur kerja, arti status, pintasan, dan tanya-jawab yang bisa dicari. */
export default function HalamanBantuan() {
  return (
    <HalamanAdmin>
      <KepalaHalaman judul="Bantuan & Panduan" deskripsi="Panduan singkat untuk pekerjaan admin sehari-hari." />
      <BantuanAdmin />
    </HalamanAdmin>
  );
}
