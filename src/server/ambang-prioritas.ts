import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { AMBANG_BAWAAN, type AmbangTingkat } from "@/domain/prioritas";

/** Ambang tingkat prioritas tersimpan. Ter-cache; disegarkan `revalidateTag("pengaturan")` saat admin menyimpan. */
export async function bacaAmbangTersimpan(): Promise<AmbangTingkat> {
  "use cache";
  cacheTag("pengaturan");
  cacheLife("hours");
  try {
    return (await bacaPengaturan()).ambang;
  } catch {
    return AMBANG_BAWAAN;
  }
}
