import "server-only";
import type { analisisFotoLaporan } from "@/server/ai/analisis-laporan";
import {
  denganKunciCronAi,
  jadikanAduanDariLaporan,
  listLaporanMenungguAi,
  tolakLaporanMenungguAi,
} from "@/server/dal/laporan";
import { FotoTidakDapatDibacaError, type FotoValid } from "@/server/foto";

export const ALASAN_FOTO_TIDAK_DAPAT_DIBACA = "Foto laporan tidak dapat dibaca.";

export type HasilProsesAi = { diproses: number; jadiAduan: number; ditolak: number; tertunda: number; gagal: number };

/**
 * Proses ulang laporan `menunggu_ai`. Berhenti di laporan pertama yang tertunda (kuota atau
 * AI mati). Run yang tumpang tindih dilewati lewat kunci advisory, jadi Gemini tidak dipanggil ganda.
 */
export async function prosesLaporanMenungguAi(
  limit: number,
  deps: {
    analisis: typeof analisisFotoLaporan;
    unduhFoto: (path: string) => Promise<FotoValid>;
  },
): Promise<HasilProsesAi> {
  const hasil = await denganKunciCronAi(async () => {
    const r: HasilProsesAi = { diproses: 0, jadiAduan: 0, ditolak: 0, tertunda: 0, gagal: 0 };
    for (const l of await listLaporanMenungguAi(limit)) {
      // Satu laporan bermasalah tidak boleh menahan antrean: isolasi per item.
      try {
        const a = await deps.analisis(await deps.unduhFoto(l.fotoPath));
        if (a.status === "tidak_tersedia") {
          r.tertunda += 1;
          break;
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
        r.gagal += 1;
      }
    }
    return r;
  });
  return hasil ?? { diproses: 0, jadiAduan: 0, ditolak: 0, tertunda: 0, gagal: 0 };
}
