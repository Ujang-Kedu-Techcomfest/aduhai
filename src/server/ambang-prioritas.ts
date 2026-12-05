import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import type { AmbangTingkat } from "@/domain/prioritas";

/**
 * Ambang tingkat prioritas tersimpan, untuk sinkronisasi ke komponen klien. Ter-cache; disegarkan
 * `revalidateTag("pengaturan")` saat admin menyimpan. Galat DB dilempar (bukan bawaan): hasil gagal tidak
 * boleh tersimpan di cache. Pemanggil yang butuh nilai selalu (layout) menangkap galat sendiri.
 */
export async function bacaAmbangTersimpan(): Promise<AmbangTingkat> {
  "use cache";
  cacheTag("pengaturan");
  cacheLife("hours");
  return (await bacaPengaturan()).ambang;
}
