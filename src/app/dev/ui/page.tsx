import { notFound } from "next/navigation";
import { ShowcaseUi } from "./showcase";

// Halaman katalog komponen untuk pengembangan saja; disembunyikan di build produksi.
export default function HalamanDevUi() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="min-h-screen bg-page">
      <ShowcaseUi />
    </main>
  );
}
