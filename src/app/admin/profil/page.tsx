import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { getProfilSendiri } from "@/server/dal/profil-admin";
import { ProfilAdmin } from "@/components/admin/profil-admin";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Profil | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("admin");
  const profil = await getProfilSendiri(sesi);
  if (!profil) notFound();
  return <ProfilAdmin profil={profil} />;
}

export default function HalamanProfil() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-72" />
          <Skeleton className="h-24 rounded-card" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-card" />
            <Skeleton className="h-40 rounded-card" />
          </div>
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
