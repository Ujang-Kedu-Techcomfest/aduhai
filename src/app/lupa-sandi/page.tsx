import type { Metadata } from "next";
import { KerangkaAuth } from "@/components/auth/kerangka-auth";
import { FormLupaSandi } from "./form-lupa-sandi";

export const metadata: Metadata = { title: "Lupa kata sandi | ADUHAI" };

export default function HalamanLupaSandi() {
  return (
    <KerangkaAuth catatan="Butuh bantuan? Hubungi admin: Senin–Jumat, 08.00–16.00 WIB">
      <FormLupaSandi />
    </KerangkaAuth>
  );
}
