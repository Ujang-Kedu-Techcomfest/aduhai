import "server-only";
import type { analisisFotoLaporan } from "@/server/ai/analisis-laporan";
import {
  catatPercobaanAiGagal,
  denganKunciCronAi,
  jadikanAduanDariLaporan,
  listLaporanMenungguAi,
  tolakLaporanMenungguAi,
} from "@/server/dal/laporan";
import { FotoTidakDapatDibacaError, type FotoValid } from "@/server/foto";

export const ALASAN_FOTO_TIDAK_DAPAT_DIBACA = "Foto laporan tidak dapat dibaca.";

export const ALASAN_GAGAL_ANALISIS =
  "Foto tidak dapat dianalisis otomatis. Silakan kirim ulang laporan dengan foto lain.";
export const BATAS_PERCOBAAN_AI = 3;

export type HasilProsesAi = { diproses: number; jadiAduan: number; ditolak: number; tertunda: number; gagal: number };

/**
 * Proses ulang laporan `menunggu_ai`. Berhenti di laporan pertama yang tertunda karena kuota atau
 * tanpa kunci. `waktu_habis` dihitung tertunda lalu lanjut ke laporan berikutnya (foto yang selalu lambat
 * tidak menahan antrean). Keduanya tidak menaikkan `percobaan_ai`. Loop juga berhenti, tanpa menghitung
 * laporan itu, bila `masihSempat()` false sebelum unduh atau tepat sebelum analisis (tenggat run cron). Kegagalan `format`/`error` dan error tak terduga dihitung `gagal` dan
 * menambah `percobaan_ai`; di 3 kali laporan ditolak otomatis agar tidak menyumbat antrean.
 * Run yang tumpang tindih dilewati lewat kunci advisory, jadi Gemini tidak dipanggil ganda.
 */
export async function prosesLaporanMenungguAi(
  limit: number,
  deps: {
    analisis: typeof analisisFotoLaporan;
    unduhFoto: (path: string) => Promise<FotoValid>;
    /** Tenggat run; false -> hentikan loop tanpa menyentuh laporan tersisa. Bawaan: selalu true. */
    masihSempat?: () => boolean;
  },
): Promise<HasilProsesAi> {
  const hasil = await denganKunciCronAi(async () => {
    const r: HasilProsesAi = { diproses: 0, jadiAduan: 0, ditolak: 0, tertunda: 0, gagal: 0 };
    for (const l of await listLaporanMenungguAi(limit)) {
      if (deps.masihSempat && !deps.masihSempat()) break;
      // Satu laporan bermasalah tidak boleh menahan antrean: isolasi per item.
      try {
        const foto = await deps.unduhFoto(l.fotoPath);
        // Unduhan lambat bisa menghabiskan tenggat: cek lagi tepat sebelum memanggil Gemini.
        if (deps.masihSempat && !deps.masihSempat()) break;
        const a = await deps.analisis(foto);
        if (a.status === "tidak_tersedia") {
          if (a.alasan === "waktu_habis") {
            r.tertunda += 1;
            continue;
          }
          if (a.alasan === "kuota" || a.alasan === "tanpa_kunci") {
            r.tertunda += 1;
            break;
          }
          await catatGagal(l, r);
          continue;
        }
        const j = await jadikanAduanDariLaporan(l.id, a.hasil);
        r.diproses += 1;
        if ("aduanKode" in j) r.jadiAduan += 1;
        else r.ditolak += 1;
      } catch (e) {
        if (e instanceof FotoTidakDapatDibacaError) {
          try {
            if (await tolakLaporanMenungguAi(l.id, ALASAN_FOTO_TIDAK_DAPAT_DIBACA)) {
              r.diproses += 1;
              r.ditolak += 1;
              continue;
            }
          } catch (e2) {
            console.error(`[proses-ai] gagal menolak laporan ${l.kode}: ${e2 instanceof Error ? e2.name : typeof e2}`);
          }
        }
        console.error(`[proses-ai] laporan ${l.kode} gagal: ${e instanceof Error ? e.name : typeof e}`);
        await catatGagal(l, r);
      }
    }
    return r;
  });
  return hasil ?? { diproses: 0, jadiAduan: 0, ditolak: 0, tertunda: 0, gagal: 0 };
}

/** Tambah percobaan gagal; di batas, tolak laporan. Tidak pernah melempar. */
async function catatGagal(l: { id: string; kode: string }, r: HasilProsesAi): Promise<void> {
  try {
    const n = await catatPercobaanAiGagal(l.id);
    if (n !== null && n >= BATAS_PERCOBAAN_AI && (await tolakLaporanMenungguAi(l.id, ALASAN_GAGAL_ANALISIS))) {
      r.diproses += 1;
      r.ditolak += 1;
      return;
    }
  } catch (e) {
    console.error(`[proses-ai] gagal mencatat percobaan ${l.kode}: ${e instanceof Error ? e.name : typeof e}`);
  }
  r.gagal += 1;
}
