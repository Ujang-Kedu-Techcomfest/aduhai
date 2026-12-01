import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { getVerifikasiBukti, listVerifikasiBukti } from "@/server/dal/verifikasi-bukti";
import { AdminShell } from "@/components/admin/admin-shell";
import { VerifikasiBukti } from "@/components/admin/verifikasi-bukti";
import { Skeleton } from "@/components/ui";
import { ambilBadgeAdmin } from "../badge-admin";

export const metadata: Metadata = { title: "Verifikasi Bukti | ADUHAI" };

type Params = { tab?: string; id?: string };

async function Isi({ searchParams }: { searchParams: Promise<Params> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { tab: tabMentah, id } = await searchParams;
  const tab = tabMentah === "diputuskan" ? "diputuskan" : "terbuka";

  const [terbuka, diputuskan, badge] = await Promise.all([
    listVerifikasiBukti(sesi, { status: "terbuka" }),
    listVerifikasiBukti(sesi, { status: "diputuskan" }),
    ambilBadgeAdmin(sesi),
  ]);
  const daftar = tab === "terbuka" ? terbuka : diputuskan;
  const idPilih = daftar.some((x) => x.sengketaId === id) ? id! : daftar[0]?.sengketaId;
  const detail = idPilih ? await getVerifikasiBukti(sesi, idPilih) : null;

  return (
    <AdminShell nama={sesi.nama} badge={badge.badge} jumlahNotifikasi={badge.jumlahNotifikasi}>
      <VerifikasiBukti
        tab={tab}
        daftar={daftar}
        jumlah={{ terbuka: terbuka.length, diputuskan: diputuskan.length }}
        detail={detail}
      />
    </AdminShell>
  );
}

export default function HalamanVerifikasiBukti(props: { searchParams: Promise<Params> }) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-6 p-4 md:p-6 lg:grid-cols-[380px_1fr] lg:p-8">
          <Skeleton className="h-[480px] rounded-card" />
          <Skeleton className="h-[480px] rounded-card" />
        </div>
      }
    >
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
