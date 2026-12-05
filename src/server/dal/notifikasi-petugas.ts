import "server-only";
import type { KategoriNotifikasi } from "@/domain/notifikasi";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import {
  type ItemNotifikasi,
  type OpsiListNotifikasi,
  bacaPrefNotifikasi,
  hitungBelumDibaca,
  listNotifikasi,
  simpanPrefNotifikasi,
  tandaiDibaca,
  tandaiSemuaDibaca,
} from "@/server/dal/notifikasi";

/* Pembungkus `src/server/dal/notifikasi.ts` untuk petugas lapangan (halaman /petugas/notifikasi belum ada). */

function hanyaPetugas(sesi: SesiPengguna) {
  if (sesi.role !== "petugas") throw new AksesDitolakError("Hanya petugas");
}

export type KategoriNotifPetugas = KategoriNotifikasi<"petugas">;
export type PrefNotifPetugas = { tugasBaru: boolean; fotoUlang: boolean; hasilCek: boolean; batasWaktu: boolean };
export type DaftarNotifPetugas = { item: ItemNotifikasi[]; total: number; belumDibaca: number };

/** Satu halaman notifikasi petugas + jumlah belum dibaca (badge), dua query paralel. */
export async function muatNotifikasiPetugas(sesi: SesiPengguna, opsi: OpsiListNotifikasi): Promise<DaftarNotifPetugas> {
  hanyaPetugas(sesi);
  const [daftar, belumDibaca] = await Promise.all([listNotifikasi(sesi, opsi), hitungBelumDibaca(sesi)]);
  return { ...daftar, belumDibaca };
}

export async function tandaiDibacaPetugas(sesi: SesiPengguna, id: string): Promise<boolean> {
  hanyaPetugas(sesi);
  return tandaiDibaca(sesi, id);
}

export async function tandaiSemuaDibacaPetugas(sesi: SesiPengguna, kategori?: KategoriNotifPetugas): Promise<number> {
  hanyaPetugas(sesi);
  return tandaiSemuaDibaca(sesi, kategori);
}

/** Preferensi petugas; tugas baru dan foto ulang wajib (selalu `true`). */
export async function bacaPrefNotifPetugas(sesi: SesiPengguna): Promise<PrefNotifPetugas> {
  hanyaPetugas(sesi);
  return (await bacaPrefNotifikasi(sesi)) as PrefNotifPetugas;
}

export async function simpanPrefNotifPetugas(sesi: SesiPengguna, pref: Partial<PrefNotifPetugas>): Promise<PrefNotifPetugas> {
  hanyaPetugas(sesi);
  return (await simpanPrefNotifikasi(sesi, pref as Record<string, boolean>)) as PrefNotifPetugas;
}
