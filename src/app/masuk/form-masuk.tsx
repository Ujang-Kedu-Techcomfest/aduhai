"use client";

import { startTransition, useActionState } from "react";
import { masuk, masukCepat } from "./actions";
import type { Role } from "@/lib/role";

const TOMBOL_CEPAT: { role: Role; label: string }[] = [
  { role: "warga", label: "Masuk sebagai Warga" },
  { role: "admin", label: "Masuk sebagai Admin" },
  { role: "operator", label: "Masuk sebagai Operator OPD" },
  { role: "petugas", label: "Masuk sebagai Petugas" },
];

// Placeholder polos: tim frontend yang akan mendesain ulang.
export function FormMasuk({ demo }: { demo: boolean }) {
  const [state, aksi, pending] = useActionState(masuk, null);
  const [stateCepat, aksiCepat, pendingCepat] = useActionState(
    (_s: Awaited<ReturnType<typeof masukCepat>>, role: Role) => masukCepat(role),
    null,
  );
  const pesan = state?.pesan ?? stateCepat?.pesan;

  return (
    <>
      <form action={aksi}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required />
        <button type="submit" disabled={pending}>Masuk</button>
      </form>
      {pesan && <p role="alert">{pesan}</p>}
      {demo &&
        TOMBOL_CEPAT.map((t) => (
          <button
            key={t.role}
            type="button"
            disabled={pendingCepat}
            onClick={() => startTransition(() => aksiCepat(t.role))}
          >
            {t.label}
          </button>
        ))}
    </>
  );
}
