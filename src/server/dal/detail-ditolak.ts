import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { aduan, laporan } from "@/db/schema";
import { tingkatPrioritas } from "@/domain/prioritas";
import type { SesiPengguna } from "@/server/auth";
import type { AduanRingkas } from "@/server/dal/aduan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import type { DetailAduanPublik } from "@/server/dal/publik";
import { urlFotoLaporan } from "@/server/foto";

/**
 * Aduan ditolak tidak tampil di data publik, tetapi pelapornya tetap boleh melihat. Isinya hanya dari laporan
 * milik pengguna ini sendiri (foto, deskripsi, hasil analisis); laporan warga lain tidak ikut. `null` bila bukan pelapor.
 */
export async function getDetailDitolakPelapor(sesi: SesiPengguna, a: AduanRingkas): Promise<DetailAduanPublik | null> {
  const [[l], { ambang }] = await Promise.all([
    db
      .select({
        deskripsi: laporan.deskripsi,
        fotoPath: laporan.fotoPath,
        hasilAi: laporan.hasilAi,
        lokasi: aduan.lokasi,
        keparahan: aduan.keparahan,
      })
      .from(laporan)
      .innerJoin(aduan, eq(aduan.id, laporan.aduanId))
      .where(and(eq(laporan.aduanId, a.id), eq(laporan.pelaporId, sesi.id)))
      .orderBy(asc(laporan.dibuatPada))
      .limit(1),
    bacaPengaturan(),
  ]);
  if (!l) return null;
  const ai = l.hasilAi && typeof l.hasilAi === "object" ? (l.hasilAi as Record<string, unknown>) : {};
  const jenis = ai.jenisKerusakan ?? ai.jenis_kerusakan;
  const urls: Record<string, string> = l.fotoPath ? await urlFotoLaporan([l.fotoPath]).catch(() => ({})) : {};
  return {
    kode: a.kode,
    status: a.status,
    label: "Ditolak",
    belumTerverifikasi: false,
    kategoriNama: a.kategoriNama,
    jenisKerusakan: typeof jenis === "string" ? jenis : null,
    alamat: a.alamat,
    titik: { lat: l.lokasi.y, lng: l.lokasi.x },
    opd: null,
    keparahan: l.keparahan,
    skorPrioritas: a.skorPrioritas,
    faktorSkor: null,
    dianalisisAi: typeof ai.relevan === "boolean",
    fotoRelevan: ai.relevan === true,
    tingkat: tingkatPrioritas(a.skorPrioritas, ambang),
    jumlahPelapor: 1,
    deskripsi: l.deskripsi,
    pendukung: [],
    dibuatPada: a.dibuatPada,
    timeline: [],
    fotoSebelumUrl: l.fotoPath ? (urls[l.fotoPath] ?? null) : null,
    fotoSesudahUrl: null,
    buktiDiambilPada: null,
    skorAi: null,
    ringkasanTanggapan: { beres: 0, belumBeres: 0, rataBintang: null },
    aduanAsal: null,
    laporanUlang: [],
  };
}
