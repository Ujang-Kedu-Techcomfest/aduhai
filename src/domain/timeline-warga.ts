import type { StatusAduan } from "@/domain/status";
import type { Role } from "@/lib/role";

/**
 * Allowlist catatan riwayat status yang boleh dilihat warga pelapor (catatan lain bersifat internal dan dibuang di
 * server, sebelum data sampai ke klien):
 * - tampil: alasan penolakan oleh admin (`ke = ditolak`), dan penggabungan sebagai "Digabung ke <kode>" saja
 *   (catatan admin setelah kode dibuang);
 * - disembunyikan: alasan operator mengembalikan disposisi, catatan disposisi/penugasan, catatan foto ulang admin,
 *   catatan petugas, dan catatan lain apa pun (bisa memuat nama/nomor kontak orang dinas).
 * Langkah tanpa catatan yang tampil memakai teks bawaan antarmuka.
 */
export function catatanTimelineWarga(l: { dari: StatusAduan | null; ke: StatusAduan; catatan: string | null; olehRole: Role | null }): string | null {
  const c = l.catatan?.trim();
  if (!c || l.ke !== "ditolak" || l.olehRole !== "admin") return null;
  const gabung = /^Digabung ke (\S+?)(?::|$|\s)/.exec(c);
  return gabung ? `Digabung ke ${gabung[1]}` : c;
}
