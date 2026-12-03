"use server";

import { revalidatePath } from "next/cache";
import { jalankanAksi, type HasilAksi } from "@/server/aksi";
import { requireRole } from "@/server/auth";
import {
  tandaiSatuDibacaWarga,
  tandaiSemuaDibacaWarga,
} from "@/server/dal/notifikasi-warga";

export async function tandaiSemuaDibacaWargaAksi(): Promise<
  HasilAksi<{ data: { jumlah: number } }>
> {
  const sesi = await requireRole("warga");
  return jalankanAksi(async () => {
    const jumlah = await tandaiSemuaDibacaWarga(sesi);
    revalidatePath("/warga", "layout");
    revalidatePath("/warga/notifikasi");
    return { jumlah };
  });
}

export async function tandaiSatuDibacaWargaAksi(
  notifId: string,
): Promise<HasilAksi<{ data: { selesai: boolean } }>> {
  const sesi = await requireRole("warga");
  return jalankanAksi(async () => {
    const selesai = await tandaiSatuDibacaWarga(sesi, notifId);
    revalidatePath("/warga", "layout");
    revalidatePath("/warga/notifikasi");
    return { selesai };
  });
}
