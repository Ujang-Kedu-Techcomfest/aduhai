import { KerangkaAuth } from "@/components/auth/kerangka-auth";
import { PanelAuth } from "@/components/auth/panel-auth";

/** Layout bersama Masuk, Daftar & Lupa sandi: panel kiri tidak dirender ulang saat berpindah halaman. */
export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return <KerangkaAuth panel={<PanelAuth />}>{children}</KerangkaAuth>;
}
