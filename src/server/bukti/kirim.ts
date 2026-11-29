import "server-only";
import { jarakKeAduan } from "@/server/dal/bukti";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import type { SesiPengguna } from "@/server/auth";
import { validasiFoto } from "@/server/foto";
import { type CekBukti, periksaSistemBukti } from "./periksa";

export type InputCekAwal = {
  aduanId: string;
  foto: File | null;
  lat: number;
  lng: number;
  akurasiM: number;
  mobile: boolean;
};

export type HasilCekAwal =
  | { ok: true; lolos: boolean; cek: CekBukti[] }
  | { ok: false; pesan: string };

/** Cek awal di HP sebelum kirim bukti. Tidak menyimpan apa pun. */
export async function cekAwalBukti(sesi: SesiPengguna, input: InputCekAwal): Promise<HasilCekAwal> {
  const jarak = await jarakKeAduan(sesi, input.aduanId, { lat: input.lat, lng: input.lng });
  if (!jarak.ok) return jarak;
  if (input.foto) {
    const f = await validasiFoto(input.foto);
    if (!f.ok) return f;
  }
  const p = await bacaPengaturan();
  const h = periksaSistemBukti({
    mobile: input.mobile,
    akurasiM: input.akurasiM,
    jarakM: jarak.jarakM,
    akurasiMaksM: p.akurasiGpsMaksM,
    radiusM: p.radiusBuktiM,
    sekarang: new Date(),
  });
  return { ok: true, ...h };
}
