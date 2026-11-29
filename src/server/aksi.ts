import "server-only";
import { z } from "zod";
import { TransisiTidakSahError } from "@/domain/status";
import {
  AduanTidakDitemukanError,
  AksesDitolakError,
  CatatanWajibError,
} from "@/server/dal/aduan";

/** Skema id (uuid) untuk semua input action. */
export const idSchema = z.string().uuid();

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export type HasilAksi<T = {}> = ({ ok: true } & T) | { ok: false; pesan: string };

/**
 * Jalankan fungsi domain/DAL dan ubah error yang dikenal menjadi `{ ok: false, pesan }`.
 * Error lain (bug) dilempar ulang.
 */
export async function jalankanAksi<T>(fn: () => Promise<T>): Promise<HasilAksi<{ data: T }>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof TransisiTidakSahError) {
      return { ok: false, pesan: "Aksi ini tidak dapat dilakukan pada status aduan saat ini." };
    }
    if (e instanceof AksesDitolakError || e instanceof AduanTidakDitemukanError) {
      return { ok: false, pesan: "Aduan tidak ditemukan atau bukan wewenang Anda." };
    }
    if (e instanceof CatatanWajibError) {
      return { ok: false, pesan: "Catatan wajib diisi untuk aksi ini." };
    }
    throw e;
  }
}
