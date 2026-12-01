import { Suspense } from "react";
import { listAduanPublik } from "@/server/dal/publik";
import { ShellPublik } from "@/components/layout";
import { Skeleton } from "@/components/ui";
import {
  AjakanMasuk,
  CaraKerjaAduhai,
  DaftarAduanTerbaru,
  HeroBeranda,
  TransparansiWilayah,
} from "@/components/warga";

async function BagianAduanTerbaru() {
  const aduan = await listAduanPublik(6);
  return <DaftarAduanTerbaru aduan={aduan} mode="publik" />;
}

function KerangkaAduanTerbaru() {
  return (
    <section className="bg-[#EEF4FC] pb-16 pt-4">
      <div className="wadah">
        <Skeleton className="h-10 w-64" />
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72 rounded-large" />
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
      <CaraKerjaAduhai />
      <TransparansiWilayah mode="publik" />
      <AjakanMasuk />
    </ShellPublik>
  );
}
