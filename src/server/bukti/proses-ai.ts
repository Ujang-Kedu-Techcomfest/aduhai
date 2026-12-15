import "server-only";
import type { HasilBandingBukti } from "@/server/ai/bandingkan-bukti";
import {
  catatPercobaanAiBuktiGagal,
  denganKunciCronBukti,
  listBuktiMenungguAi,
  pathFotoSebelumBukti,
  putuskanBukti,
} from "@/server/dal/bukti";
import { FotoTidakDapatDibacaError, type FotoValid } from "@/server/foto";

export const BATAS_PERCOBAAN_AI_BUKTI = 3;

export type HasilProsesBukti = {
  /** Bukti yang diputuskan run ini (selesai + perluTinjau). */
  diproses: number;
  selesai: number;
  perluTinjau: number;
  tertunda: number;
  gagal: number;
};

export type DepsProsesBukti = {
  bandingkan: (sebelum: FotoValid, sesudah: FotoValid) => Promise<HasilBandingBukti>;
  /** Foto bukti (bucket `bukti`). */
  unduhFotoBukti: (path: string) => Promise<FotoValid>;
  /** Foto laporan utama (bucket `laporan`). */
  unduhFotoSebelum: (path: string) => Promise<FotoValid>;
  /** Tenggat run; false -> hentikan loop AI tanpa menyentuh bukti tersisa. Bawaan: selalu true. */
  masihSempat?: () => boolean;
};

const kosong = (): HasilProsesBukti => ({ diproses: 0, selesai: 0, perluTinjau: 0, tertunda: 0, gagal: 0 });
const nama = (e: unknown) => (e instanceof Error ? e.name : typeof e);

/**
 * Proses ulang bukti yang `keputusan`-nya null (AI tidak tersedia saat kirim). Pola `prosesLaporanMenungguAi`:
 * kunci advisory terpisah, isolasi per item, berhenti hanya pada `kuota`/`tanpa_kunci`; `waktu_habis`
 * dihitung tertunda lalu lanjut (tidak menahan antrean). Keduanya tidak menaikkan `percobaan_ai`. Loop AI juga
 * berhenti, tanpa menghitung bukti itu, bila `masihSempat()` false sebelum unduh atau tepat sebelum bandingkan. `format`/`error`, foto bukti hilang, dan error tak terduga menaikkan `percobaan_ai`; ke-3
 * memutuskan bukti `perlu_tinjau` (alasan "Analisis AI gagal 3 kali; perlu ditinjau admin."). Foto sebelum
 * hilang/tidak ada → `tanpaFotoSebelum`. Bukti ber-`percobaan_ai` ≥ 3 langsung `putuskanBukti({ gagalAi: true })` lebih dulu
 * (tanpa unduh/AI, tidak terhalang berhenti kuota). Bukti lebih muda dari 2 menit dilewati (lihat `listBuktiMenungguAi`).
 * Panggilan AI di luar transaksi DB.
 */
export async function prosesBuktiMenungguAi(limit: number, deps: DepsProsesBukti): Promise<HasilProsesBukti> {
  const hasil = await denganKunciCronBukti(async () => {
    const r = kosong();
    // Percobaan habis: putuskan dulu tanpa unduh/AI, di luar loop AI (tidak terhalang berhenti kuota dan
    // tidak tersingkir limit karena urut terakhir).
    for (const b of await listBuktiMenungguAi(limit, { habis: true, batasPercobaan: BATAS_PERCOBAAN_AI_BUKTI })) {
      try {
        // Percobaan habis → "gagal 3 kali"; selain itu bukti terpilih karena terlalu lama menunggu AI.
        const p = await putuskanBukti(
          b.id,
          b.percobaanAi >= BATAS_PERCOBAAN_AI_BUKTI ? { gagalAi: true } : { terlaluLama: true },
        );
        if (p.diputuskan) hitung(r, p);
      } catch (e) {
        console.error(`[proses-bukti] bukti ${b.id} gagal diputuskan: ${nama(e)}`);
        r.gagal += 1;
      }
    }
    for (const b of await listBuktiMenungguAi(limit)) {
      if (b.percobaanAi >= BATAS_PERCOBAAN_AI_BUKTI) continue; // sudah ditangani di atas
      if (deps.masihSempat && !deps.masihSempat()) break;
      try {
        const sesudah = await deps.unduhFotoBukti(b.fotoPath);
        const pathSebelum = await pathFotoSebelumBukti(b.id);
        let sebelum: FotoValid | null = null;
        if (pathSebelum) {
          try {
            sebelum = await deps.unduhFotoSebelum(pathSebelum);
          } catch (e) {
            if (!(e instanceof FotoTidakDapatDibacaError)) throw e;
          }
        }
        if (!sebelum) {
          hitung(r, await putuskanBukti(b.id, { tanpaFotoSebelum: true }));
          continue;
        }
        // Unduhan lambat bisa menghabiskan tenggat: cek lagi tepat sebelum memanggil Gemini.
        if (deps.masihSempat && !deps.masihSempat()) break;
        const a = await deps.bandingkan(sebelum, sesudah);
        if (a.status === "tidak_tersedia") {
          if (a.alasan === "waktu_habis") {
            r.tertunda += 1;
            continue;
          }
          if (a.alasan === "kuota" || a.alasan === "tanpa_kunci") {
            r.tertunda += 1;
            break;
          }
          await catatGagal(b.id, r);
          continue;
        }
        hitung(r, await putuskanBukti(b.id, { hasil: a.hasil }));
      } catch (e) {
        console.error(`[proses-bukti] bukti ${b.id} gagal: ${nama(e)}`);
        await catatGagal(b.id, r);
      }
    }
    return r;
  });
  return hasil ?? kosong();
}

function hitung(r: HasilProsesBukti, p: Awaited<ReturnType<typeof putuskanBukti>>): void {
  if (!p.diputuskan) return; // pihak lain sudah memutuskan
  r.diproses += 1;
  if (p.keputusan === "lolos") r.selesai += 1;
  else r.perluTinjau += 1;
}

/** Tambah percobaan gagal; di batas, putuskan perlu tinjau. Tidak pernah melempar. */
async function catatGagal(buktiId: string, r: HasilProsesBukti): Promise<void> {
  try {
    const n = await catatPercobaanAiBuktiGagal(buktiId);
    if (n !== null && n >= BATAS_PERCOBAAN_AI_BUKTI) {
      const p = await putuskanBukti(buktiId, { gagalAi: true });
      if (p.diputuskan) {
        hitung(r, p);
        return;
      }
    }
  } catch (e) {
    console.error(`[proses-bukti] gagal mencatat percobaan ${buktiId}: ${nama(e)}`);
  }
  r.gagal += 1;
}
