import { Suspense } from "react";
import { getSesi } from "@/server/auth";
import { keluar } from "@/app/masuk/actions";

async function Sapaan() {
  const sesi = await getSesi();
  return <p>Selamat datang, {sesi?.nama}</p>;
}

export default function BerandaPetugas() {
  return (
    <main>
      <Suspense fallback={null}>
        <Sapaan />
      </Suspense>
      <form action={keluar}>
        <button type="submit">Keluar</button>
      </form>
    </main>
  );
}
