"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { bacaRuteSebelum } from "./rekam-rute";

/** Label sesuai halaman asal. */
function labelDari(rute: string): string | null {
  if (rute === "/" || rute === "/warga") return "Kembali ke Beranda";
  if (rute === "/aduan" || rute === "/warga/semua-laporan") return "Kembali ke Daftar Aduan";
  if (rute === "/peta" || rute === "/warga/peta") return "Kembali ke Peta";
  if (rute.startsWith("/warga/laporanku")) return "Kembali ke Laporanku";
  if (rute === "/warga/lapor") return "Kembali ke Buat Laporan";
  
  if (rute.startsWith("/warga/notifikasi")) return "Kembali ke Notifikasi";
  if (rute === "/statistik") return "Kembali ke Statistik";
  return null;
}

const tanpaLangganan = () => () => {};

/**
 * "Kembali" yang benar-benar kembali ke halaman asal (beranda, daftar, peta, …) beserta posisi gulirnya,
 * lewat riwayat browser. Bila halaman dibuka langsung (tanpa asal dalam situs), menuju `cadangan`.
 */
export function TombolKembali({ cadangan, labelCadangan }: { cadangan: string; labelCadangan: string }) {
  const router = useRouter();
  const sebelum = React.useSyncExternalStore(tanpaLangganan, bacaRuteSebelum, () => null);
  const label = sebelum ? labelDari(sebelum) : null;
  return (
    <Link
      href={cadangan}
      onClick={(e) => {
        if (!label || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        router.back();
      }}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      <span>{label ?? labelCadangan}</span>
    </Link>
  );
}
