"use server";

import { revalidatePath } from "next/cache";
import { jalankanAksi, type HasilAksi } from "@/server/aksi";
import { requireRole } from "@/server/auth";
import {
  type PrefNotifWarga,
  bacaPrefNotifWarga,
  simpanPrefNotifWarga,
  tandaiSatuDibacaWarga,
  tandaiSemuaDibacaWarga,
} from "@/server/dal/notifikasi-warga";
import { PESAN_NOTIF_TIDAK_ADA, skemaPrefNotifWarga } from "@/server/skema-aksi";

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

/** Tandai satu notifikasi milik warga dibaca. Id milik orang lain / tidak ada → pesan generik, tanpa perubahan. */
export async function tandaiSatuDibacaWargaAksi(
  notifId: string,
): Promise<HasilAksi<{ data: { selesai: boolean } }>> {
  const sesi = await requireRole("warga");
  const h = await jalankanAksi(() => tandaiSatuDibacaWarga(sesi, String(notifId)));
  if (!h.ok) return h;
  if (!h.data) return { ok: false, pesan: PESAN_NOTIF_TIDAK_ADA };
  revalidatePath("/warga", "layout");
  revalidatePath("/warga/notifikasi");
  return { ok: true, data: { selesai: true } };
}

/** Preferensi notifikasi warga (perubahan status, permintaan penilaian). */
export async function bacaPrefNotifWargaAksi(): Promise<HasilAksi<{ data: PrefNotifWarga }>> {
  const sesi = await requireRole("warga");
  return jalankanAksi(() => bacaPrefNotifWarga(sesi));
}

export async function simpanPrefNotifWargaAksi(input: PrefNotifWarga): Promise<HasilAksi> {
  const sesi = await requireRole("warga");
  const p = skemaPrefNotifWarga.safeParse(input);
  if (!p.success) return { ok: false, pesan: "Preferensi notifikasi tidak valid." };
  const h = await jalankanAksi(() => simpanPrefNotifWarga(sesi, p.data));
  return h.ok ? { ok: true } : h;
}
