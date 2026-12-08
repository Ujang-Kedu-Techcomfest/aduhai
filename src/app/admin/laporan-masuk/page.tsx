import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { z } from "zod";
import { requireRole } from "@/server/auth";
import { getDetailAduan, listLaporanMasuk } from "@/server/dal/admin-aduan";
import { listAduanAdmin } from "@/server/dal/admin-daftar";
import { listOpd } from "@/server/dal/opd";
import { listKategoriAdmin } from "@/server/dal/admin-kelola";
import { LaporanMasuk } from "@/components/admin/laporan-masuk";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Laporan Masuk | ADUHAI" };

const idSchema = z.string().uuid();

async function Isi({ searchParams }: { searchParams: Promise<{ id?: string; tab?: string }> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { id, tab } = await searchParams;

  const [antrean, opd, semua, kategori] = await Promise.all([
    listLaporanMasuk(sesi, { limit: 200 }),
    listOpd(sesi).catch(() => []),
    listAduanAdmin(sesi).catch(() => []),
    listKategoriAdmin(sesi).catch(() => []),
  ]);
  // Pilihan "Jenis kerusakan" saat koreksi = daftar yang diatur admin di Pengaturan › Kategori.
  const jenisPerKategori = Object.fromEntries(
    kategori.map((k) => [k.kode, (k.deskripsi ?? "").split(",").map((j) => j.trim()).filter(Boolean)]),
  );
  // Thumbnail antrean: foto laporan utama tiap aduan (null bila belum ada file).
  const fotoAduan = Object.fromEntries(semua.map((a) => [a.id, a.fotoUrl]));

  const idSah = idSchema.safeParse(id).success && antrean.some((a) => a.id === id) ? id! : antrean[0]?.id;
  const detail = idSah ? await getDetailAduan(sesi, idSah) : null;

  return (
      <LaporanMasuk
        antrean={antrean}
        fotoAduan={fotoAduan}
        detail={detail}
        jenisPerKategori={jenisPerKategori}
        key={tab ?? "semua"}
        tabAwal={tab === "kemungkinan_duplikat" || tab === "serupa" ? "serupa" : tab === "tinggi" ? "tinggi" : "semua"}
        opdAktif={opd.filter((o) => o.aktif).map((o) => ({ id: o.id, nama: o.nama, singkatan: o.singkatan }))}
      />
  );
}

export default function HalamanLaporanMasuk(props: { searchParams: Promise<{ id?: string; tab?: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-6 p-4 md:p-6 lg:grid-cols-[380px_1fr] lg:p-8">
          <Skeleton className="h-[560px] rounded-card" />
          <Skeleton className="h-[560px] rounded-card" />
        </div>
      }
    >
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
