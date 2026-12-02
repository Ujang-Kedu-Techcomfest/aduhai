import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import {
  bacaPengaturanLengkap,
  bacaPrefNotifikasi,
  listKategoriAdmin,
  listKecamatanAdmin,
  listLokasiPenting,
  listTerakhirDiubah,
} from "@/server/dal/admin-kelola";
import { listOpd } from "@/server/dal/opd";
import { PengaturanAdmin, type TabPengaturan } from "@/components/admin/pengaturan-admin";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Pengaturan | ADUHAI" };

const TAB: TabPengaturan[] = ["prioritas", "kategori", "wilayah", "lokasi", "verifikasi", "notifikasi"];

async function Isi({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { tab } = await searchParams;
  const [pengaturan, kategori, kecamatan, lokasi, opd, terakhir, notifikasi] = await Promise.all([
    bacaPengaturanLengkap(sesi),
    listKategoriAdmin(sesi),
    listKecamatanAdmin(sesi),
    listLokasiPenting(sesi),
    listOpd(sesi),
    listTerakhirDiubah(sesi),
    bacaPrefNotifikasi(sesi),
  ]);
  return (
    <PengaturanAdmin
      tabAwal={TAB.find((t) => t === tab) ?? "prioritas"}
      pengaturan={pengaturan}
      kategori={kategori}
      kecamatan={kecamatan}
      lokasi={lokasi}
      opd={opd.filter((o) => o.aktif).map((o) => ({ id: o.id, singkatan: o.singkatan, nama: o.nama }))}
      terakhir={terakhir}
      notifikasi={notifikasi}
    />
  );
}

export default function HalamanPengaturan(props: { searchParams: Promise<{ tab?: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-5 w-[420px] max-w-full" />
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-[272px_1fr]">
            <Skeleton className="h-[372px] rounded-card" />
            <div className="flex flex-col gap-4">
              <Skeleton className="h-12 w-72" />
              <Skeleton className="h-[320px] rounded-card" />
              <Skeleton className="h-[220px] rounded-card" />
            </div>
          </div>
        </div>
      }
    >
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
