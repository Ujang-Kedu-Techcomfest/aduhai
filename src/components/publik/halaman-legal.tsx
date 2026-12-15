"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, FileText, LifeBuoy, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { IsiKebijakanPrivasi, IsiKetentuanLayanan, type JenisDokumenLegal } from "@/components/auth/dokumen-legal";
import { PitaKepala } from "./header-halaman";

const DOKUMEN: Record<JenisDokumenLegal, { judul: string; ringkas: string; href: string }> = {
  ketentuan: {
    judul: "Ketentuan Layanan",
    ringkas: "Aturan pemakaian ADUHAI: akun, keabsahan laporan, larangan, dan jejak audit aduan.",
    href: "/ketentuan",
  },
  privasi: {
    judul: "Kebijakan Privasi",
    ringkas: "Data apa yang dikumpulkan, cara identitas Anda dilindungi, dan hak Anda sebagai pemilik data.",
    href: "/privasi",
  },
};

type Bagian = { id: string; judul: string };

/**
 * Halaman dokumen legal publik (Ketentuan Layanan & Kebijakan Privasi) dengan kerangka yang sama:
 * pita navy, daftar isi lengket di kiri (otomatis dari judul bagian), isi dokumen selebar baca di kanan.
 * Isi dokumennya sama dengan dialog di form daftar (`dokumen-legal.tsx`).
 */
export function HalamanLegal({ jenis }: { jenis: JenisDokumenLegal }) {
  const dok = DOKUMEN[jenis];
  const lain = DOKUMEN[jenis === "ketentuan" ? "privasi" : "ketentuan"];
  const refIsi = React.useRef<HTMLDivElement>(null);
  const [bagian, setBagian] = React.useState<Bagian[]>([]);
  const [aktif, setAktif] = React.useState<string | null>(null);
  const kunciSorot = React.useRef(false);

  // Beri id pada setiap judul bagian lalu susun daftar isinya; sorot bagian yang sedang dibaca.
  React.useEffect(() => {
    const judul = Array.from(refIsi.current?.querySelectorAll("h3") ?? []);
    const daftar = judul.map((h, i) => {
      h.id ||= `bagian-${i + 1}`;
      h.classList.add("scroll-mt-28", "rounded-[6px]");
      return { id: h.id, judul: (h.textContent ?? "").replace(/^\d+\.\s*/, "") };
    });
    setBagian(daftar);
    setAktif(daftar[0]?.id ?? null);
    const pengamat = new IntersectionObserver(
      (masuk) => {
        const terlihat = masuk.filter((m) => m.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (terlihat && !kunciSorot.current) setAktif(terlihat.target.id);
      },
      { rootMargin: "-96px 0px -60% 0px" },
    );
    judul.forEach((h) => pengamat.observe(h));
    return () => pengamat.disconnect();
  }, [jenis]);

  /** Gulir halus ke bagian (jarak di bawah header lengket), sorot langsung, dan beri kilasan pada judulnya. */
  function lompatKe(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    setAktif(id);
    const halus = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tujuan = el.getBoundingClientRect().top + window.scrollY - 104;
    // Kunci sorot sampai gulir selesai agar pengamat tidak meloncat ke bagian yang dilewati.
    kunciSorot.current = true;
    const lepas = () => {
      kunciSorot.current = false;
      window.removeEventListener("scrollend", lepas);
    };
    window.addEventListener("scrollend", lepas);
    window.setTimeout(lepas, 1200); // cadangan bila browser tidak mengirim scrollend
    window.scrollTo({ top: Math.max(0, tujuan), behavior: halus ? "smooth" : "auto" });
    history.replaceState(null, "", `#${id}`);
    el.classList.remove("legal-kilas");
    void el.offsetWidth; // mulai ulang animasi bila bagian yang sama diklik lagi
    el.classList.add("legal-kilas");
  }

  return (
    <>
      <PitaKepala>
        <div className="auth-muncul space-y-1.5">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">Dokumen layanan</p>
          <h1 className="text-balance text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px]">
            {dok.judul} ADUHAI
          </h1>
          <p className="max-w-[60ch] text-[15px] leading-relaxed text-white/80">{dok.ringkas}</p>
        </div>
      </PitaKepala>

      <div className="wadah grid gap-6 py-7 sm:py-9 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
        <aside className="auth-muncul space-y-4 lg:sticky lg:top-24 lg:self-start" style={{ animationDelay: "80ms" }}>
          <nav aria-label="Daftar isi" className="rounded-card border border-border bg-card p-2 shadow-card">
            <p className="px-3 pb-1.5 pt-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-fg-muted">Daftar isi</p>
            <ol className="relative isolate space-y-0.5">
              {bagian.map((b, i) => (
                <li key={b.id}>
                  <a
                    href={`#${b.id}`}
                    aria-current={aktif === b.id ? "location" : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      lompatKe(b.id);
                    }}
                    className={cn(
                      "relative flex gap-2 rounded-control px-3 py-2 text-[13.5px] leading-snug transition-colors",
                      aktif === b.id ? "font-semibold text-brand" : "text-fg-muted-strong hover:bg-subtle hover:text-fg",
                    )}
                  >
                    {aktif === b.id && (
                      <motion.span
                        layoutId="sorot-daftar-isi"
                        aria-hidden="true"
                        className="absolute inset-0 -z-10 rounded-control bg-selection-bg"
                        transition={{ type: "spring", stiffness: 420, damping: 36 }}
                      />
                    )}
                    <span className="tabular-nums text-fg-muted">{i + 1}.</span>
                    {b.judul}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div className="hidden space-y-2 lg:block">
            <TautanDokumen href={lain.href} ikon={jenis === "ketentuan" ? ShieldCheck : FileText} judul={lain.judul} />
            <TautanDokumen href="/bantuan" ikon={LifeBuoy} judul="Pusat Bantuan" />
          </div>
        </aside>

        <article
          className="auth-muncul rounded-card border border-border bg-card p-6 shadow-card sm:p-9"
          style={{ animationDelay: "140ms" }}
        >
          {/* Lebar baris dibatasi agar nyaman dibaca; kartunya tetap mengisi kolom. */}
          <div ref={refIsi} className="max-w-[72ch] text-[15px] [&_h3]:text-[16.5px] [&_p]:leading-relaxed">
            {jenis === "ketentuan" ? <IsiKetentuanLayanan /> : <IsiKebijakanPrivasi />}
          </div>
          <div className="mt-8 grid gap-2 border-t border-border pt-6 sm:grid-cols-2 lg:hidden">
            <TautanDokumen href={lain.href} ikon={jenis === "ketentuan" ? ShieldCheck : FileText} judul={lain.judul} />
            <TautanDokumen href="/bantuan" ikon={LifeBuoy} judul="Pusat Bantuan" />
          </div>
        </article>
      </div>
    </>
  );
}

function TautanDokumen({ href, ikon: Ikon, judul }: { href: string; ikon: typeof FileText; judul: string }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-card border border-border bg-card px-4 py-3 text-[13.5px] font-semibold text-fg shadow-card transition-colors hover:border-brand/40 hover:text-brand"
    >
      <Ikon className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
      <span className="flex-1">{judul}</span>
      <ArrowRight className="h-3.5 w-3.5 text-fg-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </Link>
  );
}
