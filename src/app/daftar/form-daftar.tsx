"use client";

import Link from "next/link";
import { useActionState } from "react";
import { daftar } from "./actions";

// Placeholder polos: tim frontend yang akan mendesain ulang.
export function FormDaftar() {
  const [state, aksi, pending] = useActionState(daftar, null);
  return (
    <>
      <form action={aksi}>
        <input name="nama" placeholder="Nama" required minLength={2} maxLength={80} />
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password (min. 8 karakter)" required minLength={8} />
        <button type="submit" disabled={pending}>Daftar</button>
      </form>
      {state?.ok === false && <p role="alert">{state.pesan}</p>}
      {state?.ok === true && <p>Pendaftaran berhasil. Cek email Anda untuk konfirmasi, lalu masuk.</p>}
      <p>
        Sudah punya akun? <Link href="/masuk">Masuk</Link>
      </p>
    </>
  );
}
