import { KerangkaAuth } from "@/components/auth/kerangka-auth";

/** Layout bersama Masuk, Daftar & Lupa sandi: panel kiri tidak dirender ulang saat berpindah halaman. */
export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return <KerangkaAuth>{children}</KerangkaAuth>;
}
