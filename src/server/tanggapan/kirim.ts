import "server-only";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { type InputTanggapan, type LaporanUlang, catatTanggapan, periksaHakMenilai } from "@/server/dal/tanggapan";
import { type FotoValid, validasiFoto } from "@/server/foto";
import { skemaTanggapan, skemaTanggapanBelumBeres, skemaTanggapanBeres } from "@/server/skema-aksi";

/** Nilai mentah dari form; divalidasi di `prosesTanggapan`. */
export type InputProsesTanggapan = {
  aduanId: string;
  /** `beres` | `belum_beres`. */
  nilai: string;
  /** Hanya `beres`; absen/null/"" = tanpa bintang. Terisi pada `belum_beres` ditolak. */
  bintang?: unknown;
  /** Hanya `beres`; diabaikan pada `belum_beres`. */
  komentar?: unknown;
  /** Wajib pada `belum_beres`; diabaikan pada `beres`. */
  alasan?: unknown;
  /** Hanya `belum_beres`; diabaikan (tidak disimpan) pada `beres`. */
  foto?: File | null;
};

export type HasilTanggapan =
  | { ok: true; status: StatusAduan; laporanUlang: LaporanUlang | null }
  | { ok: false; pesan: string };

export type DepsTanggapan = {
  /** Simpan ke bucket `laporan`; mengembalikan path. */
  simpanFoto: (foto: FotoValid) => Promise<string>;
  hapusFoto: (path: string) => Promise<void>;
  /** Dipanggil setelah commit bila status aduan berubah atau aduan baru dibuat (untuk `revalidateTag`). */
  dataPublikBerubah?: () => void;
};

const nama = (e: unknown) => (e instanceof Error ? e.name : typeof e);

/**
 * Kirim penilaian perbaikan. Urutan: zod → pra-cek hak → `validasiFoto` (bila ada) → simpan foto →
 * `catatTanggapan` (satu transaksi, semua cek diulang di bawah kunci; gagal atau melempar: foto dihapus).
 * Penolakan sebelum simpan tidak pernah meninggalkan foto.
 */
export async function prosesTanggapan(
  sesi: SesiPengguna,
  input: InputProsesTanggapan,
  deps: DepsTanggapan,
): Promise<HasilTanggapan> {
  const v = skemaTanggapan.safeParse(input);
  if (!v.success) return { ok: false, pesan: v.error.issues[0].message };
  const { aduanId, nilai } = v.data;

  let data: InputTanggapan;
  if (nilai === "beres") {
    const b = skemaTanggapanBeres.safeParse({ bintang: input.bintang, komentar: input.komentar });
    if (!b.success) return { ok: false, pesan: b.error.issues[0].message };
    data = { aduanId, nilai, ...b.data };
  } else {
    const b = skemaTanggapanBelumBeres.safeParse({ bintang: input.bintang, alasan: input.alasan });
    if (!b.success) return { ok: false, pesan: b.error.issues[0].message };
    data = { aduanId, nilai, alasan: b.data.alasan };
  }

  const cek = await periksaHakMenilai(sesi, aduanId);
  if (!cek.ok) return cek;

  let fotoPath: string | undefined;
  if (data.nilai === "belum_beres" && input.foto && input.foto.size > 0) {
    const f = await validasiFoto(input.foto);
    if (!f.ok) return { ok: false, pesan: f.pesan };
    try {
      fotoPath = await deps.simpanFoto(f.foto);
    } catch (e) {
      console.error(`[tanggapan] gagal menyimpan foto: ${nama(e)}`);
      return { ok: false, pesan: "Gagal menyimpan foto. Coba lagi." };
    }
    data = { ...data, fotoPath };
  }

  const hapus = async () => {
    if (!fotoPath) return;
    try {
      await deps.hapusFoto(fotoPath);
    } catch (e) {
      console.error(`[tanggapan] gagal menghapus foto: ${nama(e)}`);
    }
  };
  let h: Awaited<ReturnType<typeof catatTanggapan>>;
  try {
    h = await catatTanggapan(sesi, data);
  } catch (e) {
    await hapus();
    throw e;
  }
  if (!h.ok) {
    await hapus();
    return h;
  }
  if (h.dataPublikBerubah) deps.dataPublikBerubah?.();
  return { ok: true, status: h.status, laporanUlang: h.laporanUlang };
}
