import type { Metadata } from "next";
import { KerangkaAuth } from "@/components/auth/kerangka-auth";
import { FormMasuk } from "./form-masuk";

export const metadata: Metadata = { title: "Masuk | ADUHAI" };

export default function HalamanMasuk() {
  return (
    <KerangkaAuth catatan="Butuh bantuan? Hubungi admin: Senin–Jumat, 08.00–16.00 WIB">
      <FormMasuk />
    </KerangkaAuth>
  );
}
