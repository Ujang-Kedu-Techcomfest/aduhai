import type { Metadata } from "next";
import { KerangkaAuth } from "@/components/auth/kerangka-auth";
import { FormDaftar } from "./form-daftar";

export const metadata: Metadata = { title: "Daftar warga | ADUHAI" };

export default function HalamanDaftar() {
  return (
    <KerangkaAuth catatan="Kesulitan mendaftar? Datang ke kantor kelurahan, admin bisa membantu mendaftarkan.">
      <FormDaftar />
    </KerangkaAuth>
  );
}
