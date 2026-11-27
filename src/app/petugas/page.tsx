import { Suspense } from "react";
import { requireRole } from "@/server/auth";
import { keluar } from "@/app/masuk/actions";

// Guard ada di page (bukan hanya layout): layout tidak mengontrol render segmen page.
// Komponen yang membaca sesi harus di dalam Suspense (Cache Components).
async function Isi() {
  const sesi = await requireRole("petugas");
  return (
    <>
      <p>Selamat datang, {sesi.nama}</p>
      <form action={keluar}>
        <button type="submit">Keluar</button>
      </form>
    </>
  );
}

export default function BerandaPetugas() {
  return (
    <main>
      <Suspense fallback={null}>
        <Isi />
      </Suspense>
    </main>
  );
}
