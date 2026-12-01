"use client";

import * as React from "react";
import { startTransition, useActionState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  HardHat,
  LogIn,
  ShieldCheck,
  User,
  UserCheck,
} from "lucide-react";
import { masuk, masukCepat } from "./actions";
import type { Role } from "@/lib/role";
import { Button, Card, FormField, Input } from "@/components/ui";

const TOMBOL_CEPAT: {
  role: Role;
  label: string;
  keterangan: string;
  ikon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  {
    role: "warga",
    label: "Warga",
    keterangan: "Lapor & nilai hasil",
    ikon: User,
  },
  {
    role: "admin",
    label: "Admin Kota",
    keterangan: "Verifikasi & disposisi",
    ikon: UserCheck,
  },
  {
    role: "operator",
    label: "Operator OPD",
    keterangan: "Terima & tugaskan",
    ikon: Building2,
  },
  {
    role: "petugas",
    label: "Petugas Lapangan",
    keterangan: "Foto bukti kamera",
    ikon: HardHat,
  },
];

export function FormMasuk({ demo }: { demo: boolean }) {
  const [state, aksi, pending] = useActionState(masuk, null);
  const [stateCepat, aksiCepat, pendingCepat] = useActionState(
    (_s: Awaited<ReturnType<typeof masukCepat>>, role: Role) => masukCepat(role),
    null,
  );
  const [tampilSandi, setTampilSandi] = React.useState(false);
  const [roleAktif, setRoleAktif] = React.useState<Role | null>(null);

  const pesan = state?.pesan ?? stateCepat?.pesan;

  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-7">
        <div className="mb-5">
          <h1 className="text-[22px] font-bold tracking-tight text-fg sm:text-[24px]">
            Masuk ke ADUHAI
          </h1>
          <p className="mt-1 text-[13px] text-fg-muted">
            Gunakan akun terdaftar untuk memantau atau menindaklanjuti aduan.
          </p>
        </div>

        {pesan && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-control border border-status-bahaya-fg/30 bg-status-bahaya-bg px-3.5 py-2.5 text-[13px] font-medium text-status-bahaya-fg"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>{pesan}</span>
          </div>
        )}

        <form action={aksi} className="space-y-4">
          <FormField label="Email" htmlFor="masuk-email" required>
            <Input
              id="masuk-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="nama@semarangkota.go.id"
              required
            />
          </FormField>

          <FormField label="Kata sandi" htmlFor="masuk-password" required>
            <div className="relative">
              <Input
                id="masuk-password"
                name="password"
                type={tampilSandi ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                required
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setTampilSandi((v) => !v)}
                aria-label={
                  tampilSandi ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
                }
                className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-control text-fg-muted hover:bg-subtle hover:text-fg"
              >
                {tampilSandi ? (
                  <EyeOff className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                )}
              </button>
            </div>
          </FormField>

          <Button
            type="submit"
            variant="utama"
            loading={pending}
            disabled={pending || pendingCepat}
            className="w-full"
          >
            <LogIn className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>{pending ? "Memproses…" : "Masuk"}</span>
          </Button>
        </form>

        <p className="mt-5 border-t border-border pt-4 text-center text-[13px] text-fg-muted">
          Warga baru?{" "}
          <Link
            href="/daftar"
            className="font-semibold text-brand hover:underline"
          >
            Daftar akun warga
          </Link>
        </p>
      </Card>

      {demo && (
        <Card variant="subtle" className="p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 text-brand"
              strokeWidth={2}
              aria-hidden="true"
            />
            <h2 className="text-[13px] font-semibold text-fg">
              Masuk Cepat Akun Demo (Untuk Juri)
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TOMBOL_CEPAT.map((t) => {
              const Ikon = t.ikon;
              const sedangIni = pendingCepat && roleAktif === t.role;
              return (
                <button
                  key={t.role}
                  type="button"
                  disabled={pending || pendingCepat}
                  onClick={() => {
                    setRoleAktif(t.role);
                    startTransition(() => aksiCepat(t.role));
                  }}
                  className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control border border-border-control bg-card px-3 py-2 text-left transition-colors duration-[var(--duration-cepat)] hover:border-brand hover:bg-selection-bg/50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand">
                    <Ikon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-fg">
                      {sedangIni ? "Membuka…" : t.label}
                    </span>
                    <span className="block truncate text-[11px] text-fg-muted">
                      {t.keterangan}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
