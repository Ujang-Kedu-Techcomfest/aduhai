import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profil } from "@/db/schema";

/** Baca satu profil berdasarkan id auth.users. `undefined` jika tidak ada. */
export async function bacaProfil(id: string) {
  const [baris] = await db.select().from(profil).where(eq(profil.id, id)).limit(1);
  return baris;
}

/** Buat profil warga untuk user auth baru. Internal; diabaikan jika profil sudah ada. */
export async function buatProfilWarga(id: string, nama: string): Promise<void> {
  await db.insert(profil).values({ id, nama, role: "warga", aktif: true }).onConflictDoNothing();
}
