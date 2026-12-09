import type { Metadata } from "next";
import { Suspense } from "react";
import { KerangkaAuth } from "@/components/auth/kerangka-auth";
import { bacaGalatMasuk, PESAN_GALAT_MASUK } from "@/domain/oauth";
import { FormMasuk } from "./form-masuk";

export const metadata: Metadata = { title: "Masuk | ADUHAI" };

type Params = { galat?: string | string[] };

/** Bagian dinamis: membaca `?galat=` (mis. kembali dari Google) lalu meneruskannya ke form. */
async function Isi({ searchParams }: { searchParams: Promise<Params> }) {
  const kode = bacaGalatMasuk((await searchParams).galat);
  return <FormMasuk galatAwal={kode ? PESAN_GALAT_MASUK[kode] : undefined} />;
}

export default function HalamanMasuk(props: { searchParams: Promise<Params> }) {
  return (
    <KerangkaAuth catatan="Butuh bantuan? Hubungi admin: Senin–Jumat, 08.00–16.00 WIB">
      <Suspense fallback={<FormMasuk />}>
        <Isi searchParams={props.searchParams} />
      </Suspense>
    </KerangkaAuth>
  );
}
