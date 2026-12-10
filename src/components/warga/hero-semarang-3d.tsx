import { listPetaPublik } from "@/server/dal/publik";
import { Semarang3d } from "./semarang-3d";

/** Mengambil titik aduan publik lalu merender Semarang 3D (gagal muat = peta tetap tampil tanpa pilar). */
export async function HeroSemarang3d() {
  const titik = await listPetaPublik().catch(() => []);
  return (
    <Semarang3d
      titik={titik.map((t) => ({ lat: t.titik.lat, lng: t.titik.lng, status: t.status, jumlahPelapor: t.jumlahPelapor }))}
    />
  );
}
