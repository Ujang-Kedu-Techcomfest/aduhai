"use server";

import { requireRole } from "@/server/auth";
import { type HasilAksi, jalankanAksi } from "@/server/aksi";
import { mulaiKerjakan } from "@/server/dal/petugas";
import { skemaMulaiKerjakan } from "@/server/skema-aksi";

/** Catat mulai kerja. Tidak mengubah field publik, jadi tanpa `revalidateTag`. */
export async function mulaiKerjakanAksi(input: { aduanId: string }): Promise<HasilAksi> {
  const sesi = await requireRole("petugas");
  const p = skemaMulaiKerjakan.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => mulaiKerjakan(sesi, p.data.aduanId));
  if (!h.ok) return h;
  return h.data;
}
