import "server-only";
import { TransisiTidakSahError } from "@/domain/status";
import type { HasilBandingBukti, HasilBukti } from "@/server/ai/bandingkan-bukti";
import type { SesiPengguna } from "@/server/auth";
import { AduanTidakDitemukanError, AksesDitolakError } from "@/server/dal/aduan";
import {
  type KeputusanAi,
  catatBuktiMasuk,
  hitungBuktiSejak,
  jarakKeAduan,
  pathFotoSebelumBukti,
  periksaAduanUntukBukti,
  putuskanBukti,
} from "@/server/dal/bukti";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { FotoTidakDapatDibacaError, type FotoValid, validasiFoto } from "@/server/foto";
import { skemaKirimBukti } from "@/server/skema-aksi";
import { type CekBukti, periksaSistemBukti } from "./periksa";

export type InputCekAwal = {
  aduanId: string;
  foto: File | null;
  lat: number;
  lng: number;
  akurasiM: number;
  mobile: boolean;
};

export type HasilCekAwal =
  | { ok: true; lolos: boolean; cek: CekBukti[] }
  | { ok: false; pesan: string };

/** Cek awal di HP sebelum kirim bukti. Tidak menyimpan apa pun. */
export async function cekAwalBukti(sesi: SesiPengguna, input: InputCekAwal): Promise<HasilCekAwal> {
  const jarak = await jarakKeAduan(sesi, input.aduanId, { lat: input.lat, lng: input.lng });
  if (!jarak.ok) return jarak;
  if (input.foto) {
    const f = await validasiFoto(input.foto);
    if (!f.ok) return f;
  }
  const p = await bacaPengaturan();
  const h = periksaSistemBukti({
    mobile: input.mobile,
    akurasiM: input.akurasiM,
    jarakM: jarak.jarakM,
    akurasiMaksM: p.akurasiGpsMaksM,
    radiusM: p.radiusBuktiM,
    sekarang: new Date(),
  });
  return { ok: true, ...h };
}

export const BATAS_BUKTI_PER_JAM = 10;
export const PESAN_ANTI_SPAM_BUKTI = "Batas 10 kiriman bukti per jam tercapai. Coba lagi nanti.";
const PESAN_AKSES = "Aduan tidak ditemukan atau bukan wewenang Anda.";
const PESAN_STATUS = "Aksi ini tidak dapat dilakukan pada status aduan saat ini.";

export type InputKirimBukti = InputCekAwal & { catatan?: string };

export type HasilKirimBukti =
  | { ok: true; keputusan: "lolos" | "perlu_tinjau" | "menunggu_ai"; cek: CekBukti[]; ai: HasilBukti | null }
  | { ok: false; pesan: string; cek?: CekBukti[] };

export type DepsKirimBukti = {
  bandingkan: (sebelum: FotoValid, sesudah: FotoValid) => Promise<HasilBandingBukti>;
  /** Simpan ke bucket `bukti`; mengembalikan path. */
  simpanFoto: (foto: FotoValid) => Promise<string>;
  /** Hapus dari bucket `bukti`. */
  hapusFoto: (path: string) => Promise<void>;
  /** Unduh foto laporan utama (bucket `laporan`) dari path-nya. */
  unduhFotoSebelum: (path: string) => Promise<FotoValid>;
  sekarang?: () => Date;
};

const nama = (e: unknown) => (e instanceof Error ? e.name : typeof e);

async function hapusFotoAman(deps: DepsKirimBukti, path: string): Promise<void> {
  try {
    await deps.hapusFoto(path);
  } catch (e) {
    console.error(`[kirim-bukti] gagal menghapus foto: ${nama(e)}`);
  }
}

/** Foto sebelum + panggilan AI (di luar transaksi). Error tak terduga → tidak tersedia (cron mengulang). */
async function nilaiAi(buktiId: string, sesudah: FotoValid, deps: DepsKirimBukti): Promise<KeputusanAi> {
  try {
    const path = await pathFotoSebelumBukti(buktiId);
    if (!path) return { tanpaFotoSebelum: true };
    let sebelum: FotoValid;
    try {
      sebelum = await deps.unduhFotoSebelum(path);
    } catch (e) {
      if (e instanceof FotoTidakDapatDibacaError) return { tanpaFotoSebelum: true };
      throw e;
    }
    const a = await deps.bandingkan(sebelum, sesudah);
    return a.status === "ok" ? { hasil: a.hasil } : { tidakTersedia: true };
  } catch (e) {
    console.error(`[kirim-bukti] gagal menilai bukti ${buktiId}: ${nama(e)}`);
    return { tidakTersedia: true };
  }
}

/**
 * Kirim bukti perbaikan. Urutan: anti-spam → validasi field → petugas pemilik + status →
 * validasi foto → cek sistem (gagal: tanpa menyimpan) → simpan foto → catat bukti + status
 * `menunggu_cek_bukti` (gagal: foto dihapus) → AI di luar transaksi → `putuskanBukti`.
 */
export async function prosesKirimBukti(
  sesi: SesiPengguna,
  input: InputKirimBukti,
  deps: DepsKirimBukti,
): Promise<HasilKirimBukti> {
  const sekarang = (deps.sekarang ?? (() => new Date()))();
  if ((await hitungBuktiSejak(sesi, new Date(sekarang.getTime() - 60 * 60 * 1000))) >= BATAS_BUKTI_PER_JAM) {
    return { ok: false, pesan: PESAN_ANTI_SPAM_BUKTI };
  }

  const v = skemaKirimBukti.safeParse(input);
  if (!v.success) return { ok: false, pesan: v.error.issues[0].message };
  const data = v.data;
  const titik = { lat: data.lat, lng: data.lng };

  const aduan = await periksaAduanUntukBukti(sesi, data.aduanId, titik);
  if (!aduan.ok) return { ok: false, pesan: aduan.alasan === "akses" ? PESAN_AKSES : PESAN_STATUS };

  const fv = await validasiFoto(input.foto);
  if (!fv.ok) return { ok: false, pesan: fv.pesan };

  const p = await bacaPengaturan();
  const sistem = periksaSistemBukti({
    mobile: input.mobile,
    akurasiM: data.akurasiM,
    jarakM: aduan.jarakM,
    akurasiMaksM: p.akurasiGpsMaksM,
    radiusM: p.radiusBuktiM,
    sekarang,
  });
  if (!sistem.lolos) {
    return { ok: false, pesan: sistem.cek.find((c) => !c.lolos)!.pesan, cek: sistem.cek };
  }

  let fotoPath: string;
  try {
    fotoPath = await deps.simpanFoto(fv.foto);
  } catch (e) {
    console.error(`[kirim-bukti] gagal menyimpan foto: ${nama(e)}`);
    return { ok: false, pesan: "Gagal menyimpan foto. Coba lagi." };
  }

  let buktiId: string;
  try {
    buktiId = await catatBuktiMasuk(sesi, {
      aduanId: data.aduanId,
      fotoPath,
      titik,
      jarakM: aduan.jarakM,
      akurasiM: data.akurasiM,
      catatan: data.catatan ?? null,
      cek: sistem.cek,
    });
  } catch (e) {
    await hapusFotoAman(deps, fotoPath);
    // Status berubah sejak pemeriksaan awal (mis. kiriman serempak) atau akses dicabut.
    if (e instanceof TransisiTidakSahError) return { ok: false, pesan: PESAN_STATUS };
    if (e instanceof AksesDitolakError || e instanceof AduanTidakDitemukanError) return { ok: false, pesan: PESAN_AKSES };
    throw e;
  }

  // Bukti sudah diterima; kegagalan setelah ini tidak membatalkan kiriman (cron memutuskan ulang).
  const k = await nilaiAi(buktiId, fv.foto, deps);
  try {
    const r = await putuskanBukti(buktiId, k);
    // `gagal` tidak pernah ditetapkan jalur otomatis; HasilKirimBukti tidak memuatnya, jadi dipetakan ke
    // perlu_tinjau (didokumentasikan). Jawaban memakai keputusan dan hasil AI yang tersimpan, bukan `k`.
    const keputusan = r.keputusan === null ? "menunggu_ai" : r.keputusan === "lolos" ? "lolos" : "perlu_tinjau";
    return { ok: true, keputusan, cek: sistem.cek, ai: r.ai };
  } catch (e) {
    console.error(`[kirim-bukti] gagal memutuskan bukti ${buktiId}: ${nama(e)}`);
    return { ok: true, keputusan: "menunggu_ai", cek: sistem.cek, ai: null };
  }
}
