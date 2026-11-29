import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { KODE_KATEGORI } from "@/domain/kategori";
import type { bandingkanFotoLaporan } from "@/server/ai/bandingkan-foto";
import type { SesiPengguna } from "@/server/auth";
import {
  MAKS_PANGGILAN_AI_PER_JAM,
  hitungPanggilanAi,
  listCekKemiripanBerlaku,
  listKandidatSerupa,
  simpanCekKemiripan,
} from "@/server/dal/duplikat";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { type FotoValid, validasiFoto } from "@/server/foto";

export const MAKS_KANDIDAT_AI = 3;
export const PESAN_BANDING_MATI = "Perbandingan foto otomatis sedang tidak tersedia.";
export const PESAN_BATAS_AI = "Batas perbandingan foto otomatis tercapai. Coba lagi nanti.";

export type InputCekDuplikat = {
  foto: File | null;
  lat: number;
  lng: number;
  kategoriKode: string;
};

export type KandidatCek = {
  aduanId: string;
  kode: string;
  status: string;
  alamat: string | null;
  jarakM: number;
  jumlahPelapor: number;
  fotoUrl: string | null;
  ai: { sama: boolean; keyakinan: number; alasan: string } | null;
};

export type HasilCekDuplikat =
  | { ok: true; kandidat: KandidatCek[]; pesanAi: string | null }
  | { ok: false; pesan: string };

export type DepsCekDuplikat = {
  bandingkan: typeof bandingkanFotoLaporan;
  unduhFoto: (path: string) => Promise<FotoValid>;
  urlFoto: (paths: string[]) => Promise<Record<string, string>>;
};

const skema = z.object({
  lat: z.number("Lokasi tidak valid.").min(-90, "Lokasi tidak valid.").max(90, "Lokasi tidak valid."),
  lng: z.number("Lokasi tidak valid.").min(-180, "Lokasi tidak valid.").max(180, "Lokasi tidak valid."),
  kategoriKode: z.enum(KODE_KATEGORI, "Kategori tidak dikenal."),
});

export function sha256Foto(foto: FotoValid): string {
  return createHash("sha256").update(foto.data).digest("hex");
}

/**
 * Cari aduan serupa (sekategori, dalam radius) lalu minta AI membandingkan foto warga dengan
 * foto aduan itu. Hasil AI disimpan di server (`cek_kemiripan`, berkunci hash foto); klien tidak
 * pernah mengirim penilaian AI. AI tidak tersedia: kandidat tetap dikembalikan dengan `ai: null`.
 *
 * Penghematan AI: (1) penilaian tersimpan untuk (pelapor, hash foto) dalam 60 menit dipakai ulang;
 * AI hanya dipanggil (satu batch) untuk kandidat yang belum punya penilaian. (2) Maks.
 * `MAKS_PANGGILAN_AI_PER_JAM` panggilan AI per pelapor per 60 menit; di atas itu tidak ada panggilan
 * dan semua kandidat `ai: null` dengan `PESAN_BATAS_AI`. Batas dicek sebelum panggilan (balapan
 * permintaan bersamaan boleh melampaui sedikit).
 */
export async function prosesCekDuplikat(
  sesi: SesiPengguna,
  input: InputCekDuplikat,
  deps: DepsCekDuplikat,
): Promise<HasilCekDuplikat> {
  const v = skema.safeParse(input);
  if (!v.success) return { ok: false, pesan: v.error.issues[0].message };
  const fv = await validasiFoto(input.foto);
  if (!fv.ok) return { ok: false, pesan: fv.pesan };

  const { radiusDuplikatM } = await bacaPengaturan();
  const daftar = await listKandidatSerupa(
    { lat: v.data.lat, lng: v.data.lng },
    v.data.kategoriKode,
    radiusDuplikatM,
    MAKS_KANDIDAT_AI,
  );
  if (daftar.length === 0) return { ok: true, kandidat: [], pesanAi: null };

  let urls: Record<string, string> = {};
  try {
    urls = await deps.urlFoto(daftar.flatMap((d) => (d.fotoPath ? [d.fotoPath] : [])));
  } catch (e) {
    // Gagal membuat signed URL tidak boleh menggagalkan pengecekan: kandidat tampil tanpa foto.
    console.error(`[cekDuplikat] gagal membuat URL foto: ${e instanceof Error ? e.name : typeof e}`);
  }

  // Pemakaian ulang: penilaian AI untuk (pelapor, foto) dalam 60 menit terakhir tidak diminta lagi.
  // Hanya kandidat yang belum punya penilaian yang dibandingkan (dan dihitung ke batas).
  const sha = sha256Foto(fv.foto);
  const ai = new Map<string, { sama: boolean; keyakinan: number; alasan: string }>();
  const cache = await listCekKemiripanBerlaku(sesi.id, sha);
  for (const d of daftar) {
    const c = cache.get(d.aduanId);
    if (c) ai.set(d.aduanId, { sama: c.sama, keyakinan: c.keyakinan, alasan: c.alasan });
  }
  const belum = daftar.filter((d) => !ai.has(d.aduanId) && d.fotoPath);

  let pesanAi: string | null = null;
  if (belum.length > 0) {
    if ((await hitungPanggilanAi(sesi.id)) >= MAKS_PANGGILAN_AI_PER_JAM) {
      // Batas tercapai: tidak ada panggilan AI dan tidak ada penilaian yang ditampilkan.
      ai.clear();
      pesanAi = PESAN_BATAS_AI;
    } else {
      // Kandidat yang fotonya gagal diunduh tidak ikut dibandingkan (tetap ditampilkan tanpa AI).
      const dibandingkan: Array<{ aduanId: string; foto: FotoValid }> = [];
      for (const d of belum) {
        try {
          dibandingkan.push({ aduanId: d.aduanId, foto: await deps.unduhFoto(d.fotoPath as string) });
        } catch (e) {
          console.warn(`[cekDuplikat] foto kandidat dilewati: ${e instanceof Error ? e.name : typeof e}`);
        }
      }
      if (dibandingkan.length === 0) {
        pesanAi = PESAN_BANDING_MATI;
      } else {
        const b = await deps.bandingkan(fv.foto, dibandingkan);
        if (b.status === "ok") {
          try {
            await simpanCekKemiripan(sesi.id, sha, b.hasil);
            for (const h of b.hasil) ai.set(h.aduanId, { sama: h.sama, keyakinan: h.keyakinan, alasan: h.alasan });
          } catch (e) {
            // Tanpa catatan, kandidat duplikat tidak bisa dicatat nanti; jangan tampilkan penilaian yang tidak tercatat.
            console.error(`[cekDuplikat] gagal menyimpan cek kemiripan: ${e instanceof Error ? e.name : typeof e}`);
            pesanAi = PESAN_BANDING_MATI;
          }
        } else {
          pesanAi = PESAN_BANDING_MATI;
        }
      }
    }
  } else if (ai.size === 0) {
    pesanAi = PESAN_BANDING_MATI; // tidak ada kandidat berfoto untuk dibandingkan
  }

  return {
    ok: true,
    pesanAi,
    kandidat: daftar.map((d) => ({
      aduanId: d.aduanId,
      kode: d.kode,
      status: d.status,
      alamat: d.alamat,
      jarakM: d.jarakM,
      jumlahPelapor: d.jumlahPelapor,
      fotoUrl: d.fotoPath ? (urls[d.fotoPath] ?? null) : null,
      ai: ai.get(d.aduanId) ?? null,
    })),
  };
}
