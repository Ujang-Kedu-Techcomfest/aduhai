import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { AjakanMasuk, HeroBeranda, PemeriksaanBukti } from "@/components/warga";
import { BagianPetaBeranda } from "@/components/publik/bagian-peta-beranda";
import { BagianDataBeranda, KerangkaBerandaPublik } from "@/components/publik/bagian-data-beranda";

export default function BerandaTamu() {
  return (
    <>
      <HeroBeranda mode="publik" />
      <Suspense fallback={<KerangkaBerandaPublik />}>
        <BagianDataBeranda />
      </Suspense>
      <Suspense fallback={<div className="wadah pb-14"><Skeleton className="h-[420px] rounded-[20px] sm:h-[490px]" /></div>}>
        <BagianPetaBeranda />
      </Suspense>
      <PemeriksaanBukti />
      <AjakanMasuk />
    </>
  );
}
