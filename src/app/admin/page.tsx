import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listAduan } from "@/server/dal/aduan";
import { statusTanpaSisa } from "@/domain/status";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { listLaporanMasuk } from "@/server/dal/admin-aduan";
import { listAduanAdmin } from "@/server/dal/admin-daftar";
import { listPerpanjangan } from "@/server/dal/perpanjangan";
import { listVerifikasiBukti } from "@/server/dal/verifikasi-bukti";
import { getDashboardAdmin } from "@/server/dal/dashboard-admin";
import { listOpd } from "@/server/dal/opd";
import {
  DashboardAdmin,
  type StatistikDashboardAdmin,
} from "@/components/admin/dashboard-admin";
import { Skeleton } from "@/components/ui";

function formatTanggalHariIni(now: Date): string {
  return now.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

function sapaanWaktuWib(now: Date): string {
  const jam = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Jakarta",
    }).format(now),
  );
  if (jam >= 4 && jam < 11) return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 19) return "Selamat sore";
  return "Selamat malam";
}

async function IsiDashboard() {
  await connection();
  const sesi = await requireRole("admin");
  const sekarang = new Date();

  const [semuaAduan, duplikat, verifikasiBukti, perpanjangan, petaAduan, atur, dataAwal, opd] = await Promise.all([
    listAduan(sesi, { limit: 200 }).catch(() => []),
    listLaporanMasuk(sesi, { tab: "kemungkinan_duplikat", limit: 100 }).catch(() => []),
    listVerifikasiBukti(sesi, { status: "terbuka" }).catch(() => []),
    listPerpanjangan(sesi, { status: "diajukan" }).catch(() => []),
    // Peta hanya butuh titik & status: lewati pembuatan signed URL foto (~0,7 dtk).
    listAduanAdmin(sesi, { limit: 200 }, { urlFoto: async () => ({}) }).catch(() => []),
    bacaPengaturan(),
    // Data per periode (KPI + pembanding, tren, kinerja); bawaan 7 hari, sama dengan PilihPeriode.
    getDashboardAdmin(sesi, { hari: 7 }).catch(() => null),
    listOpd(sesi).catch(() => []),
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
  const laporanUlang = semuaAduan.filter((a) => a.status === "dibuka_kembali");
  const perluTinjauAduan = semuaAduan.filter(
    (a) => a.status === "perlu_tinjau_bukti",
  );

  // Lewat batas = target_selesai terlewati (sama dengan Notifikasi & Kinerja), mengikuti saklar jam berhenti.
  const tanpaLewat = statusTanpaSisa(atur.jamBerhentiSaatCek);
  const hariIni = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(sekarang);
  const hariMs = 24 * 60 * 60 * 1000;
  const aduanTerlambat = semuaAduan.filter(
    (a) => !!a.targetSelesai && a.targetSelesai < hariIni && !tanpaLewat.includes(a.status),
  );
  const hariTerlambatTerlama =
    aduanTerlambat.length > 0
      ? Math.max(
          ...aduanTerlambat.map((a) =>
            Math.round((Date.parse(`${hariIni}T00:00:00Z`) - Date.parse(`${a.targetSelesai}T00:00:00Z`)) / hariMs),
          ),
        )
      : null;

  const skorTertinggiMasuk =
    menungguVerifikasi.length > 0
      ? Math.max(...menungguVerifikasi.map((a) => a.skorPrioritas))
      : null;

  const buktiPerluDitinjau = Math.max(
    verifikasiBukti.length,
    perluTinjauAduan.length,
  );

  const statistik: StatistikDashboardAdmin = {
    totalAduan: semuaAduan.length,
    menungguVerifikasi: menungguVerifikasi.length,
    dikerjakanOpd: dikerjakanOpd.length,
    selesai: selesai.length,
    laporanUlang: laporanUlang.length,
    buktiPerluDitinjau,
    lewatBatasWaktu: aduanTerlambat.length,
    hariTerlambatTerlama,
    laporanGanda: duplikat.length,
    perpanjanganMenunggu: perpanjangan.length,
    skorTertinggiMasuk,
    sapaan: sapaanWaktuWib(sekarang),
    tanggalHariIni: formatTanggalHariIni(sekarang),
  };

  return (
          <DashboardAdmin
        namaAdmin={sesi.nama}
        statistik={statistik}
        daftarAduan={semuaAduan}
        petaAduan={petaAduan}
        dataAwal={dataAwal}
        opd={opd.filter((o) => o.aktif).map((o) => ({ id: o.id, nama: o.nama }))}
      />
  );
}

export default function BerandaAdmin() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 p-4 md:p-6 lg:px-8 lg:pt-6 lg:pb-8">
          <Skeleton className="h-36 w-full rounded-large" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28 rounded-card" />
            ))}
          </div>
          <Skeleton className="h-96 w-full rounded-card" />
        </div>
      }
    >
      <IsiDashboard />
    </Suspense>
  );
}
