import "server-only";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import {
  bacaPrefNotifikasi,
  hitungBelumDibaca,
  listNotifikasi,
  simpanPrefNotifikasi,
  tandaiDibaca,
  tandaiSemuaDibaca,
} from "@/server/dal/notifikasi";

/*
 * Pembungkus tipis `src/server/dal/notifikasi.ts` untuk halaman Notifikasi Warga. Sejak 07A semua item adalah
 * baris `notifikasi` yang ditulis saat kejadian (tidak ada lagi item turunan status aduan atau baris "dibaca" palsu).
 */

function hanyaWarga(sesi: SesiPengguna) {
  if (sesi.role !== "warga") throw new AksesDitolakError("Hanya warga");
}

export type NotifWargaItem = {
  id: string;
  jenis: string;
  /** Tab warga: status | penilaian. Opsional di tipe agar data contoh lama tetap sah; DAL selalu mengisinya. */
  kategori?: string;
  judul: string;
  isi: string | null;
  tautan: string | null;
  kodeAduan: string | null;
  dibaca: boolean;
  waktu: string;
  /** Selalu `true` sejak 07A (dipertahankan untuk kompatibilitas komponen). */
  tersimpanDb: boolean;
};

const KODE = /\((ADH-\d+)\)/i;

/** 50 notifikasi terbaru milik warga (terbaru dulu). */
export async function muatNotifikasiWarga(sesi: SesiPengguna): Promise<NotifWargaItem[]> {
  hanyaWarga(sesi);
  const { item } = await listNotifikasi(sesi, { tab: "semua", halaman: 1, ukuran: 50 });
  return item.map(({ dibuatPada, ...n }) => ({
    ...n,
    kodeAduan: n.judul.match(KODE)?.[1].toUpperCase() ?? null,
    waktu: dibuatPada,
    tersimpanDb: true,
  }));
}

/** Jumlah notifikasi warga yang belum dibaca (= badge lonceng). */
export async function hitungNotifikasiBelumDibacaWarga(sesi: SesiPengguna): Promise<number> {
  hanyaWarga(sesi);
  return hitungBelumDibaca(sesi);
}

/** Tandai semua notifikasi warga dibaca; mengembalikan jumlah baris yang berubah. */
export async function tandaiSemuaDibacaWarga(sesi: SesiPengguna): Promise<number> {
  hanyaWarga(sesi);
  return tandaiSemuaDibaca(sesi);
}

/** Tandai satu notifikasi milik warga dibaca; `false` bila bukan miliknya, tidak ada, atau id lama turunan status. */
export async function tandaiSatuDibacaWarga(sesi: SesiPengguna, notifId: string): Promise<boolean> {
  hanyaWarga(sesi);
  return tandaiDibaca(sesi, notifId);
}

export type PrefNotifWarga = { statusLaporan: boolean; penilaian: boolean };

export async function bacaPrefNotifWarga(sesi: SesiPengguna): Promise<PrefNotifWarga> {
  hanyaWarga(sesi);
  return (await bacaPrefNotifikasi(sesi)) as PrefNotifWarga;
}

export async function simpanPrefNotifWarga(sesi: SesiPengguna, pref: Partial<PrefNotifWarga>): Promise<PrefNotifWarga> {
  hanyaWarga(sesi);
  return (await simpanPrefNotifikasi(sesi, pref as Record<string, boolean>)) as PrefNotifWarga;
}
