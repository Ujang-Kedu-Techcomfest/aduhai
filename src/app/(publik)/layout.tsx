import { ShellPublik } from "@/components/layout";

/**
 * Layout bersama untuk semua halaman publik/tamu:
 * `/` (Beranda), `/peta` (Peta & Aduan), `/statistik` (Statistik), `/bantuan` (Bantuan).
 */
export default function PublikLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ShellPublik>{children}</ShellPublik>;
}
