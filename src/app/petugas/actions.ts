"use server";

import { headers } from "next/headers";
import { adalahPerangkatMobile } from "@/lib/perangkat";
import { requireRole } from "@/server/auth";
import { type HasilAksi, jalankanAksi } from "@/server/aksi";
import { mulaiKerjakan } from "@/server/dal/petugas";
import { type HasilCekAwal, cekAwalBukti } from "@/server/bukti/kirim";
import { skemaCekAwalBukti, skemaMulaiKerjakan } from "@/server/skema-aksi";

/** Catat mulai kerja. Tidak mengubah field publik, jadi tanpa `revalidateTag`. */
export async function mulaiKerjakanAksi(input: { aduanId: string }): Promise<HasilAksi> {
  const sesi = await requireRole("petugas");
  const p = skemaMulaiKerjakan.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => mulaiKerjakan(sesi, p.data.aduanId));
  if (!h.ok) return h;
  return h.data;
}

function angka(v: FormDataEntryValue | null): number {
  return typeof v === "string" && v.trim() !== "" ? Number(v) : Number.NaN;
}

/** Cek awal bukti di HP. Tidak menyimpan apa pun, jadi tanpa `revalidateTag`. */
export async function cekAwalBuktiAksi(formData: FormData): Promise<HasilCekAwal> {
  const sesi = await requireRole("petugas");
  const p = skemaCekAwalBukti.safeParse({
    aduanId: formData.get("aduanId"),
    lat: angka(formData.get("lat")),
    lng: angka(formData.get("lng")),
    akurasiM: angka(formData.get("akurasiM")),
  });
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const foto = formData.get("foto");
  const mobile = adalahPerangkatMobile(await headers());
  const h = await jalankanAksi(() =>
    cekAwalBukti(sesi, { ...p.data, foto: foto instanceof File ? foto : null, mobile }),
  );
  if (!h.ok) return h;
  return h.data;
}
