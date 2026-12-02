import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import {
  bacaPengaturanLengkap,
  listKategoriAdmin,
  listKecamatanAdmin,
  listLokasiPenting,
} from "@/server/dal/admin-kelola";
import { PengaturanAdmin, type TabPengaturan } from "@/components/admin/pengaturan-admin";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Pengaturan | ADUHAI" };

const TAB: TabPengaturan[] = ["prioritas", "kategori", "wilayah", "lokasi", "verifikasi"];

async function Isi({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { tab } = await searchParams;
  const [pengaturan, kategori, kecamatan, lokasi] = await Promise.all([
    bacaPengaturanLengkap(sesi),
    listKategoriAdmin(sesi),
    listKecamatanAdmin(sesi),
    listLokasiPenting(sesi),
  ]);
  return (
    <PengaturanAdmin
      tabAwal={TAB.find((t) => t === tab) ?? "prioritas"}
      pengaturan={pengaturan}
      kategori={kategori}
      kecamatan={kecamatan}
      lokasi={lokasi}
    />
  );
}

export default function HalamanPengaturan(props: { searchParams: Promise<{ tab?: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-96" />
          <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
            <Skeleton className="h-80 rounded-card" />
            <Skeleton className="h-[520px] rounded-card" />
          </div>
        </div>
      }
    >
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
