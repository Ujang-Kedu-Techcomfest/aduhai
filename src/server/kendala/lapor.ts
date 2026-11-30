import "server-only";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { PESAN_STATUS_KENDALA, laporkanKendala, periksaAduanUntukKendala } from "@/server/dal/kendala";
import { type FotoValid, validasiFoto } from "@/server/foto";
import { skemaLaporkanKendala } from "@/server/skema-aksi";

export type InputLaporKendala = {
  aduanId: string;
  alasan: string;
  catatan: string;
  usulanHari?: unknown;
  foto: File | null;
  mobile: boolean;
};

export type DepsLaporKendala = {
  /** Simpan ke bucket `bukti`; mengembalikan path. */
  simpanFoto: (foto: FotoValid) => Promise<string>;
  hapusFoto: (path: string) => Promise<void>;
};

export type HasilLaporKendala = { ok: true; id: string } | { ok: false; pesan: string };

const PESAN_AKSES = "Aduan tidak ditemukan atau bukan wewenang Anda.";
export const PESAN_FOTO_KENDALA_HP = "Foto kondisi hanya bisa diambil lewat HP.";

/**
 * Laporkan kendala dengan foto opsional. Urutan: zod → petugas pemilik + status (pre-check) → foto
 * (bila ada: wajib HP + `validasiFoto`) → simpan foto → insert di bawah kunci aduan (gagal: foto dihapus).
 * Penolakan sebelum simpan tidak pernah meninggalkan foto.
 */
export async function prosesLaporkanKendala(
  sesi: SesiPengguna,
  input: InputLaporKendala,
  deps: DepsLaporKendala,
): Promise<HasilLaporKendala> {
  const v = skemaLaporkanKendala.safeParse({
    aduanId: input.aduanId,
    alasan: input.alasan,
    catatan: input.catatan,
    usulanHari: input.usulanHari,
  });
  if (!v.success) return { ok: false, pesan: v.error.issues[0].message };
  const data = v.data;

  const cek = await periksaAduanUntukKendala(sesi, data.aduanId);
  if (!cek.ok) return { ok: false, pesan: cek.alasan === "akses" ? PESAN_AKSES : PESAN_STATUS_KENDALA };

  const berkas = input.foto && input.foto.size > 0 ? input.foto : null;
  let foto: FotoValid | null = null;
  if (berkas) {
    if (!input.mobile) return { ok: false, pesan: PESAN_FOTO_KENDALA_HP };
    const f = await validasiFoto(berkas);
    if (!f.ok) return { ok: false, pesan: f.pesan };
    foto = f.foto;
  }

  let fotoPath: string | undefined;
  if (foto) {
    try {
      fotoPath = await deps.simpanFoto(foto);
    } catch (e) {
      console.error(`[kendala] gagal menyimpan foto: ${e instanceof Error ? e.name : typeof e}`);
      return { ok: false, pesan: "Gagal menyimpan foto. Coba lagi." };
    }
  }

  const hapus = async () => {
    if (!fotoPath) return;
    try {
      await deps.hapusFoto(fotoPath);
    } catch (e) {
      console.error(`[kendala] gagal menghapus foto: ${e instanceof Error ? e.name : typeof e}`);
    }
  };
  try {
    const h = await laporkanKendala(sesi, {
      aduanId: data.aduanId,
      alasan: data.alasan,
      catatan: data.catatan,
      usulanHari: data.usulanHari,
      fotoPath,
    });
    if (!h.ok) await hapus();
    return h;
  } catch (e) {
    await hapus();
    if (e instanceof AksesDitolakError) return { ok: false, pesan: PESAN_AKSES };
    throw e;
  }
}
