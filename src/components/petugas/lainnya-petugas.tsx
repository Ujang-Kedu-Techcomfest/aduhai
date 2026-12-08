"use client";

import Link from "next/link";
import { ChevronRight, HelpCircle, History, LogOut, User } from "lucide-react";
import { FormKeluar } from "@/components/auth/form-keluar";
import { inisialPetugas } from "./halaman-petugas";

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
    <div className="mx-auto max-w-xl">
      {/* Header Navy penuh di HP sesuai Figma M12 */}
      <section className="rounded-b-[24px] bg-gradient-to-b from-[#16376D] to-[#07152B] px-4 pb-6 pt-5 text-fg-inverse shadow-[0_12px_28px_-12px_rgb(11_31_63/0.4)] lg:rounded-card lg:p-6">
        <h1 className="text-[22px] font-bold tracking-tight text-fg-inverse">Lainnya</h1>
        <div className="mt-4 flex items-center gap-3.5">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-[18px] font-bold text-white ring-2 ring-white/40">
            {inisialPetugas(nama)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[17px] font-bold text-fg-inverse">{nama}</p>
            <p className="truncate text-[13px] text-sidebar-dark-icon">
              Petugas lapangan · {singkatanOpd}
              {wilayahNama ? ` (${wilayahNama})` : ""}
            </p>
          </div>
        </div>
      </section>

      <div className="space-y-5 px-4 pt-5 lg:px-0">
        {/* Seksi Pemantauan */}
        <section>
          <h2 className="mb-2 text-[12.5px] font-semibold text-fg-muted">Pemantauan</h2>
          <div className="overflow-hidden rounded-card border border-border bg-card shadow-card">
            <Link
              href="/petugas/riwayat"
              className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-subtle/70"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-brand">
                <History className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold text-fg">Riwayat Pekerjaan</p>
                <p className="text-[12.5px] text-fg-muted">Tugas yang sudah selesai</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </section>

        {/* Seksi Akun */}
        <section>
          <h2 className="mb-2 text-[12.5px] font-semibold text-fg-muted">Akun</h2>
          <div className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card shadow-card">
            <Link
              href="/petugas/profil"
              className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-subtle/70"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-brand">
                <User className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 text-[15px] font-bold text-fg">
                Profil &amp; pengaturan notifikasi
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            </Link>

            <Link
              href="/petugas/bantuan"
              className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-subtle/70"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-brand">
                <HelpCircle className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 text-[15px] font-bold text-fg">Bantuan &amp; panduan</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            </Link>

            <FormKeluar>
              <button
                type="submit"
                className="flex w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-status-bahaya-bg/50"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-status-bahaya-bg text-status-bahaya-fg">
                  <LogOut className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="text-[15px] font-bold text-status-bahaya-fg">Keluar</span>
              </button>
            </FormKeluar>
          </div>
        </section>
      </div>
    </div>
  );
}
