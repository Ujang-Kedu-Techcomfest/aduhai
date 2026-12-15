import "server-only";
import { z } from "zod";
import { KODE_KATEGORI } from "@/domain/kategori";
import {
  ALASAN_TOLAK_BAWAAN,
  type HasilAi,
  type analisisFotoLaporan,
} from "@/server/ai/analisis-laporan";
import type { SesiPengguna } from "@/server/auth";
import { catatKandidatDuplikat } from "@/server/dal/duplikat";
import { buatLaporanBaru, dukungAduan, hitungLaporanSejak, type IsianPelapor } from "@/server/dal/laporan";
import { type FotoValid, validasiFoto } from "@/server/foto";
import { sha256Foto } from "@/server/lapor/cek-duplikat";
import { bacaPengaturan } from "@/server/dal/pengaturan";

export const BATAS_LAPORAN_PER_JAM = 10;

export type InputKirimLaporan = {
  foto: File | null;
  lat: number;
  lng: number;
  alamat: string;
  deskripsi: string;
  kategoriKode: string;
  keparahan: number;
  /** Jenis kerusakan pilihan warga (sudah dicocokkan ke daftar resmi); null bila tidak ada. */
  jenisKerusakan?: string | null;
  dukungAduanId: string | null;
  dariAi: boolean;
};

export type HasilKirimLaporan =
  | { ok: true; laporanKode: string; aduanKode: string | null; menungguAi: boolean }
  | { ok: false; pesan: string };

export type DepsKirimLaporan = {
  analisis: typeof analisisFotoLaporan;
  simpanFoto: (foto: FotoValid) => Promise<string>;
  hapusFoto: (path: string) => Promise<void>;
  sekarang?: () => Date;
  /** Pengaturan › Verifikasi: tolak otomatis foto yang dinilai AI tidak relevan. Bawaan: dibaca dari DB. */
  tolakTidakRelevan?: () => Promise<boolean>;
};

const skema = z.object({
  lat: z.number("Lokasi tidak valid.").min(-90, "Lokasi tidak valid.").max(90, "Lokasi tidak valid."),
  lng: z.number("Lokasi tidak valid.").min(-180, "Lokasi tidak valid.").max(180, "Lokasi tidak valid."),
  alamat: z.string().trim().max(300, "Alamat maksimal 300 karakter."),
  deskripsi: z.string().trim().min(10, "Deskripsi 10–500 karakter.").max(500, "Deskripsi 10–500 karakter."),
  kategoriKode: z.enum(KODE_KATEGORI, "Kategori tidak dikenal."),
  keparahan: z.literal([1, 2, 3, 4, 5], "Keparahan harus 1–5."),
  dukungAduanId: z.uuid("Aduan yang dipilih tidak valid.").nullable(),
});

// Jalur dukung memakai kategori aduan yang didukung; keparahan isian pelapor disimpan bila sah, selain itu null.
const skemaDukung = skema.extend({
  kategoriKode: z.unknown(),
  keparahan: z.literal([1, 2, 3, 4, 5]).nullable().catch(null),
});

/** Hapus foto tanpa pernah melempar, supaya pesan asli tetap sampai ke pengguna. */
async function hapusFotoAman(deps: DepsKirimLaporan, path: string): Promise<void> {
  try {
    await deps.hapusFoto(path);
  } catch (e) {
    console.error(`[kirim-laporan] gagal menghapus foto: ${e instanceof Error ? e.name : typeof e}`);
  }
}

/** Urutan: anti-spam, validasi field, validasi foto, simpan foto, dukung atau buat laporan. */
export async function prosesKirimLaporan(
  sesi: SesiPengguna,
  input: InputKirimLaporan,
  deps: DepsKirimLaporan,
): Promise<HasilKirimLaporan> {
  const sekarang = (deps.sekarang ?? (() => new Date()))();
  const sejak = new Date(sekarang.getTime() - 60 * 60 * 1000);
  if ((await hitungLaporanSejak(sesi, sejak)) >= BATAS_LAPORAN_PER_JAM) {
    return { ok: false, pesan: "Batas 10 laporan per jam tercapai. Coba lagi nanti." };
  }

  const v = (input.dukungAduanId ? skemaDukung : skema).safeParse(input);
  if (!v.success) return { ok: false, pesan: v.error.issues[0].message };
  const data = v.data as z.infer<typeof skema>;

  const fv = await validasiFoto(input.foto);
  if (!fv.ok) return { ok: false, pesan: fv.pesan };

  let fotoPath: string;
  try {
    fotoPath = await deps.simpanFoto(fv.foto);
  } catch (e) {
    console.error(`[kirim-laporan] gagal menyimpan foto: ${e instanceof Error ? e.name : typeof e}`);
    return { ok: false, pesan: "Gagal menyimpan foto. Coba lagi." };
  }
  const titik = { lat: data.lat, lng: data.lng };
  const alamat = data.alamat === "" ? null : data.alamat;
  const tolakTidakRelevan = await (deps.tolakTidakRelevan ?? (async () => (await bacaPengaturan()).tolakOtomatisTidakRelevan))();
  try {
    if (data.dukungAduanId) {
      // Hasil AI dari klien tidak dipercaya; jalur dukung hanya memeriksa relevansi di server.
      if (input.dariAi) {
        const a = await deps.analisis(fv.foto);
        if (a.status === "ok" && !a.hasil.relevan && tolakTidakRelevan) {
          await hapusFotoAman(deps, fotoPath);
          return { ok: false, pesan: a.hasil.alasanTolak ?? ALASAN_TOLAK_BAWAAN };
        }
      }
      const r = await dukungAduan(sesi, data.dukungAduanId, {
        fotoPath,
        titik,
        alamat,
        deskripsi: data.deskripsi,
        keparahan: (data.keparahan as 1 | 2 | 3 | 4 | 5 | null) ?? null,
        // Isian pelapor tetap disimpan agar admin melihat jenis kerusakan yang dipilih warga.
        hasilAi: input.jenisKerusakan ? { sumber: "pelapor", jenisKerusakan: input.jenisKerusakan } : null,
      });
      if (!r.ok) {
        await hapusFotoAman(deps, fotoPath);
        return { ok: false, pesan: r.pesan };
      }
      return { ok: true, laporanKode: r.laporanKode, aduanKode: r.aduanKode, menungguAi: false };
    }

    let hasilAi: HasilAi | IsianPelapor | null = null;
    // Hasil AI dari klien tidak dipercaya: analisis diulang di server dari foto yang sama.
    if (input.dariAi) {
      const a = await deps.analisis(fv.foto);
      if (a.status === "ok") {
        // Saklar tolak otomatis mati: laporan tetap masuk, admin yang memutuskan di Laporan Masuk.
        if (!a.hasil.relevan && tolakTidakRelevan) {
          await hapusFotoAman(deps, fotoPath);
          return { ok: false, pesan: a.hasil.alasanTolak ?? ALASAN_TOLAK_BAWAAN };
        }
        // Simpan jenis pilihan/koreksi warga di form, bukan frasa mentah dari analisis ulang.
        hasilAi = input.jenisKerusakan ? { ...a.hasil, jenisKerusakan: input.jenisKerusakan } : a.hasil;
      }
    }
    // Laporan manual: tetap simpan jenis kerusakan, ditandai isian pelapor (bukan hasil AI).
    if (!hasilAi && input.jenisKerusakan) {
      hasilAi = { sumber: "pelapor", jenisKerusakan: input.jenisKerusakan };
    }
    // Tanpa hasil AI (isi manual atau AI tidak tersedia): laporan tetap langsung jadi aduan.
    const r = await buatLaporanBaru(sesi, {
      fotoPath,
      titik,
      alamat,
      deskripsi: data.deskripsi,
      kategoriKode: data.kategoriKode,
      keparahan: data.keparahan,
      hasilAi,
    });
    // Bila AI (di server, saat cekDuplikat) menilai foto ini sama dengan aduan lain tetapi warga
    // tetap membuat aduan baru, catat sebagai kandidat untuk cek silang admin.
    try {
      await catatKandidatDuplikat(sesi.id, sha256Foto(fv.foto), r.aduan.id);
    } catch (e) {
      console.error(`[kirim-laporan] gagal mencatat kandidat duplikat: ${e instanceof Error ? e.name : typeof e}`);
    }
    return { ok: true, laporanKode: r.laporanKode, aduanKode: r.aduan.kode, menungguAi: false };
  } catch (e) {
    await hapusFotoAman(deps, fotoPath);
    throw e;
  }
}
