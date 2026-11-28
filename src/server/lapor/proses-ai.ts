import "server-only";
import type { analisisFotoLaporan } from "@/server/ai/analisis-laporan";
import {
  denganKunciCronAi,
  jadikanAduanDariLaporan,
  listLaporanMenungguAi,
} from "@/server/dal/laporan";
import type { FotoValid } from "@/server/foto";

export type HasilProsesAi = { diproses: number; jadiAduan: number; ditolak: number; tertunda: number };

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
    const r: HasilProsesAi = { diproses: 0, jadiAduan: 0, ditolak: 0, tertunda: 0 };
    for (const l of await listLaporanMenungguAi(limit)) {
      const a = await deps.analisis(await deps.unduhFoto(l.fotoPath));
      if (a.status === "tidak_tersedia") {
        r.tertunda += 1;
        break;
      }
      const j = await jadikanAduanDariLaporan(l.id, a.hasil);
      r.diproses += 1;
      if ("aduanKode" in j) r.jadiAduan += 1;
      else r.ditolak += 1;
    }
    return r;
  });
  return hasil ?? { diproses: 0, jadiAduan: 0, ditolak: 0, tertunda: 0 };
}
