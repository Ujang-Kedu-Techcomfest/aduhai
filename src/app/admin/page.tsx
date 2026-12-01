import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listAduan } from "@/server/dal/aduan";
import { listLaporanMasuk } from "@/server/dal/admin-aduan";
import { listPerpanjangan } from "@/server/dal/perpanjangan";
import { listVerifikasiBukti } from "@/server/dal/verifikasi-bukti";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  DashboardAdmin,
  type StatistikDashboardAdmin,
} from "@/components/admin/dashboard-admin";
import { Skeleton } from "@/components/ui";

function formatTanggalHariIni(): string {
  return new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

async function IsiDashboard() {
  await connection();
  const sesi = await requireRole("admin");

  const [semuaAduan, duplikat, verifikasiBukti, perpanjangan] = await Promise.all([
    listAduan(sesi, { limit: 200 }).catch(() => []),
    listLaporanMasuk(sesi, { tab: "kemungkinan_duplikat", limit: 100 }).catch(() => []),
    listVerifikasiBukti(sesi, { status: "terbuka" }).catch(() => []),
    listPerpanjangan(sesi, { status: "diajukan" }).catch(() => []),
  ]);

  const menungguVerifikasi = semuaAduan.filter(
    (a) => a.status === "menunggu_verifikasi",
  );
  const dikerjakanOpd = semuaAduan.filter((a) =>
    ["didisposisikan", "dikerjakan", "menunggu_cek_bukti", "foto_ulang"].includes(
      a.status,
    ),
  );
  const selesai = semuaAduan.filter(
    (a) => a.status === "selesai" || a.status === "selesai_terverifikasi",
  );

  const skorTertinggiMasuk =
    menungguVerifikasi.length > 0
      ? Math.max(...menungguVerifikasi.map((a) => a.skorPrioritas))
      : null;

  const statistik: StatistikDashboardAdmin = {
    totalAduan: semuaAduan.length,
    menungguVerifikasi: menungguVerifikasi.length,
    dikerjakanOpd: dikerjakanOpd.length,
    selesai: selesai.length,
    buktiPerluDitinjau: verifikasiBukti.length,
    laporanGanda: duplikat.length,
    perpanjanganMenunggu: perpanjangan.length,
    skorTertinggiMasuk,
    tanggalHariIni: formatTanggalHariIni(),
  };

  return (
    <AdminShell
      nama={sesi.nama}
      badge={{
        laporanMasuk: statistik.menungguVerifikasi,
        verifikasiBukti: statistik.buktiPerluDitinjau,
      }}
      jumlahNotifikasi={statistik.perpanjanganMenunggu}
    >
      <DashboardAdmin
        namaAdmin={sesi.nama}
        statistik={statistik}
        daftarAduan={semuaAduan}
      />
    </AdminShell>
  );
}

export default function BerandaAdmin() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 p-4 md:p-6 lg:p-8">
          <Skeleton className="h-36 w-full rounded-large" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28 rounded-card" />
            ))}
          </div>
          <Skeleton className="h-80 w-full rounded-card" />
        </div>
      }
    >
      <IsiDashboard />
    </Suspense>
  );
}
