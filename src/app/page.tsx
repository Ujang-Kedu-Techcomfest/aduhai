import { Suspense } from "react";
import { listAduanPublik, type AduanPublik } from "@/server/dal/publik";
import { ShellPublik } from "@/components/layout";
import { Skeleton } from "@/components/ui";
import { AjakanMasuk, DaftarAduanTerbaru, HeroBeranda, PemeriksaanBukti } from "@/components/warga";

async function BagianAduanTerbaru() {
  let aduan: AduanPublik[] | null;
  try {
    aduan = await listAduanPublik(6);
  } catch (e) {
    console.error("Gagal memuat aduan publik", e);
    aduan = null;
  }
  return <DaftarAduanTerbaru aduan={aduan} />;
}

function KerangkaAduanTerbaru() {
  return (
    <section className="relative bg-page pb-16 pt-6" aria-busy="true" aria-label="Memuat aduan terbaru">
      <div className="wadah">
        <Skeleton className="h-9 w-56" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 rounded-card" />
          ))}
        </div>
      </div>
    </section>
  );
}

export default function BerandaTamu() {
  return (
    <ShellPublik>
      <HeroBeranda mode="publik" />
      <Suspense fallback={<KerangkaAduanTerbaru />}>
        <BagianAduanTerbaru />
      </Suspense>
      <PemeriksaanBukti />
      <AjakanMasuk />
    </ShellPublik>
  );
}
