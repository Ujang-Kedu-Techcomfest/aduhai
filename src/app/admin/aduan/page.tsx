import { listAduan } from "@/server/dal/aduan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { STATUS_ADUAN, statusTanpaSisa } from "@/domain/status";
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listAduanAdmin, listLaporanAdmin } from "@/server/dal/admin-daftar";
import { listOpd } from "@/server/dal/opd";
import { DaftarAduan } from "@/components/admin/daftar-aduan";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Daftar Aduan | ADUHAI" };

async function Isi({ searchParams }: { searchParams: Promise<{ opd?: string; status?: string; filter?: string }> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { opd: opdAwal, status: statusParam, filter } = await searchParams;
  const [aduan, laporan, opd, atur] = await Promise.all([
    listAduanAdmin(sesi),
    listLaporanAdmin(sesi),
    listOpd(sesi).catch(() => []),
    bacaPengaturan(),
  ]);
  // listAduanAdmin tidak memuat target_selesai: ambil dari daftar aduan yang sama dengan Dashboard.
  const semua = await listAduan(sesi, { limit: 200 });
  // Lewat batas: definisi sama dengan Dashboard (target_selesai terlewati, mengikuti saklar jam berhenti).
  const tanpaLewat = statusTanpaSisa(atur.jamBerhentiSaatCek);
  const hariIni = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const idTerlambat = semua
    .filter((a) => !!a.targetSelesai && a.targetSelesai < hariIni && !tanpaLewat.includes(a.status))
    .map((a) => a.id);
  const statusAwal =
    filter === "terlambat" ? "terlambat" : STATUS_ADUAN.includes(statusParam as never) ? (statusParam as string) : "";
  return (
    <DaftarAduan
      key={`${statusAwal}|${opdAwal ?? ""}`}
      aduan={aduan}
      laporan={laporan}
      opd={opd.map((o) => ({ id: o.id, nama: o.nama, singkatan: o.singkatan }))}
      statusAwal={statusAwal}
      idTerlambat={idTerlambat}
      opdAwal={opd.some((o) => o.id === opdAwal) ? opdAwal : ""}
    />
  );
}

export default function HalamanDaftarAduan(props: { searchParams: Promise<{ opd?: string; status?: string; filter?: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 p-4 md:p-6 lg:p-8">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-[520px] rounded-card" />
        </div>
      }
    >
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
