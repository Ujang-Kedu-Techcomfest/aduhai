import Link from "next/link";
import { Suspense } from "react";
import { listAduanPublik } from "@/server/dal/publik";

async function DaftarAduan() {
  const daftar = await listAduanPublik(5);
  return (
    <ul>
      {daftar.map((a) => (
        <li key={a.kode}>
          {a.kode} | {a.kategoriNama} | {a.status} | {a.alamat ?? "-"}
        </li>
      ))}
    </ul>
  );
}

export default function Beranda() {
  return (
    <main>
      <h1>ADUHAI</h1>
      <Link href="/masuk">Masuk</Link>
      <h2>Aduan terbaru</h2>
      <Suspense fallback={<p>Memuat...</p>}>
        <DaftarAduan />
      </Suspense>
    </main>
  );
}
