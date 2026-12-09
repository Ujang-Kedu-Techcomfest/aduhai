"use client";

import Link from "next/link";
import { Bell, ChevronRight, HelpCircle, History, LogOut, User, type LucideIcon } from "lucide-react";
import { FormKeluar } from "@/components/auth/form-keluar";
import { inisialPetugas } from "./halaman-petugas";

type ItemMenu = { href: string; judul: string; ket: string; ikon: LucideIcon };

const PEMANTAUAN: ItemMenu[] = [
  { href: "/petugas/riwayat", judul: "Riwayat Pekerjaan", ket: "Tugas yang sudah selesai & penilaian warga", ikon: History },
  { href: "/petugas/notifikasi", judul: "Notifikasi", ket: "Tugas baru, foto ulang, dan pengingat", ikon: Bell },
];

const AKUN: ItemMenu[] = [
  { href: "/petugas/profil", judul: "Profil & Notifikasi", ket: "Data akun dan pengaturan pemberitahuan", ikon: User },
  { href: "/petugas/bantuan", judul: "Bantuan & Panduan", ket: "Alur kerja, foto bukti, dan FAQ", ikon: HelpCircle },
];

const BARIS = "flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors";

function BarisMenu({ item }: { item: ItemMenu }) {
  const Ikon = item.ikon;
  return (
    <Link href={item.href} className={`${BARIS} hover:bg-subtle/70`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-brand">
        <Ikon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold text-fg">{item.judul}</span>
        <span className="block truncate text-[12.5px] text-fg-muted">{item.ket}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
    </Link>
  );
}

function Seksi({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-wide text-fg-muted">{judul}</h2>
      <div className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card shadow-card">{children}</div>
    </section>
  );
}

export function LainnyaPetugasClient({
  nama,
  singkatanOpd,
  wilayahNama,
}: {
  nama: string;
  singkatanOpd: string;
  wilayahNama: string | null;
}) {
  return (
    <div className="pb-28 lg:pb-0">
      {/* Header navy selebar layar di HP; di desktop menjadi kartu */}
      <section className="bg-gradient-to-b from-[#16376D] to-[#07152B] text-fg-inverse shadow-[0_12px_28px_-12px_rgb(11_31_63/0.4)] rounded-b-[24px] lg:mx-auto lg:max-w-xl lg:rounded-card">
        <div className="mx-auto max-w-xl px-5 pb-6 pt-5 lg:p-6">
          <h1 className="text-[22px] font-bold tracking-tight text-fg-inverse">Lainnya</h1>
          <div className="mt-4 flex items-center gap-3.5">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-[18px] font-bold text-white ring-2 ring-white/40">
              {inisialPetugas(nama)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[17px] font-bold text-fg-inverse">{nama}</p>
              <p className="truncate text-[13px] text-sidebar-dark-icon">
                Petugas Lapangan · {singkatanOpd}
                {wilayahNama ? ` (${wilayahNama})` : ""}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-xl space-y-5 px-4 pt-5 lg:px-0">
        <Seksi judul="Pemantauan">
          {PEMANTAUAN.map((i) => (
            <BarisMenu key={i.href} item={i} />
          ))}
        </Seksi>

        <Seksi judul="Akun">
          {AKUN.map((i) => (
            <BarisMenu key={i.href} item={i} />
          ))}
          <FormKeluar>
            <button type="submit" className={`${BARIS} cursor-pointer hover:bg-status-bahaya-bg/50`}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-status-bahaya-bg text-status-bahaya-fg">
                <LogOut className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-status-bahaya-fg">Keluar</span>
                <span className="block truncate text-[12.5px] text-fg-muted">Akhiri sesi di perangkat ini</span>
              </span>
            </button>
          </FormKeluar>
        </Seksi>
      </div>
    </div>
  );
}
