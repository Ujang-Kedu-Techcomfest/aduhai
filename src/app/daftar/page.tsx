import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { KerangkaAuth, KartuAuth } from "@/components/auth/kerangka-auth";
import { Skeleton } from "@/components/ui";
import { bacaAkunGoogleTertunda } from "@/server/akun-google";
import { FormDaftar } from "./form-daftar";

export const metadata: Metadata = { title: "Daftar warga | ADUHAI" };

type Params = { mode?: string | string[] };

/** Bagian dinamis: `?mode=google` = layar "Lengkapi data" untuk akun Google yang belum punya profil. */
async function Isi({ searchParams }: { searchParams: Promise<Params> }) {
  // `key` beda per mode: "Ganti akun" (navigasi klien ke /daftar) memulai form baru tanpa sisa data Google.
  if ((await searchParams).mode !== "google") return <FormDaftar key="biasa" />;
  const akunGoogle = await bacaAkunGoogleTertunda();
  if (!akunGoogle) redirect("/masuk?galat=google");
  return <FormDaftar key="google" akunGoogle={akunGoogle} />;
}

export default function HalamanDaftar(props: { searchParams: Promise<Params> }) {
  return (
    <KerangkaAuth catatan="Kesulitan mendaftar? Datang ke kantor kelurahan, admin bisa membantu mendaftarkan.">
      <Suspense
        fallback={
          <KartuAuth>
            <div className="space-y-5">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </KartuAuth>
        }
      >
        <Isi searchParams={props.searchParams} />
      </Suspense>
    </KerangkaAuth>
  );
}
