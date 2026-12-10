import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function TautanAksiSeksi({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="group inline-flex h-10 items-center gap-2 rounded-control border border-border bg-card px-4 text-[14px] font-semibold text-brand shadow-2xs transition-[border-color,background-color,transform] duration-200 hover:border-brand/30 hover:bg-subtle active:scale-[0.97]"
    >
      {children}
      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
    </Link>
  );
}
