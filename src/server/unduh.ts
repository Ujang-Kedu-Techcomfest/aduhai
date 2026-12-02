import "server-only";
import { keCsv, type SelCsv } from "@/lib/csv";
import { hariIniJakarta } from "@/lib/tanggal";
import { filterAduanDariQuery, KOLOM_CSV_ADUAN, KOLOM_CSV_RIWAYAT, LIMIT_CSV, type FilterAduanUnduh } from "@/domain/unduh";
import type { SesiPengguna } from "@/server/auth";

type HasilBaca = { baris: SelCsv[][]; total: number };
type FilterRiwayatMentah = { cari?: string; hasil?: string; dari?: string; sampai?: string };

export type DepsUnduh = {
  sesi: () => Promise<SesiPengguna | null>;
  bacaAduan: (sesi: SesiPengguna, f: FilterAduanUnduh) => Promise<HasilBaca>;
  bacaRiwayat: (sesi: SesiPengguna, f: FilterRiwayatMentah) => Promise<HasilBaca>;
  hariIni: () => string;
};

/** Dependensi asli; modul berat dimuat saat dipakai supaya unit test tidak menyentuh database. */
export const depsAsli: DepsUnduh = {
  sesi: async () => (await import("@/server/auth")).getSesi(),
  bacaAduan: async (sesi, f) => (await import("@/server/dal/unduh-aduan")).bacaAduanCsv(sesi, f),
  bacaRiwayat: async (sesi, f) => (await import("@/server/dal/unduh-riwayat")).bacaRiwayatCsv(sesi, f),
  hariIni: () => hariIniJakarta(),
};

const HEADER_KEAMANAN = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } as const;

const galatJson = (status: number, pesan: string) => Response.json({ pesan }, { status, headers: HEADER_KEAMANAN });

function csv(nama: string, kolom: readonly string[], h: HasilBaca): Response {
  const headers: Record<string, string> = {
    ...HEADER_KEAMANAN,
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${nama}"`,
    "X-Baris-Total": String(h.total),
  };
  if (h.total > LIMIT_CSV) headers["X-Dipotong"] = "ya";
  return new Response(keCsv(kolom, h.baris), { status: 200, headers });
}

const namaGalat = (e: unknown) => (e instanceof Error ? e.name : "");

/** Tanpa sesi 401, role salah 403 (JSON polos, bukan redirect karena ini route handler). */
async function izin(deps: DepsUnduh, ...role: SesiPengguna["role"][]): Promise<SesiPengguna | Response> {
  const sesi = await deps.sesi();
  if (!sesi) return galatJson(401, "Masuk dulu untuk mengunduh.");
  if (!role.includes(sesi.role)) return galatJson(403, "Anda tidak berhak mengunduh data ini.");
  return sesi;
}

function tanganiGalat(e: unknown, konteks: string): Response {
  const n = namaGalat(e);
  if (n === "FilterUnduhTidakSahError" || n === "RiwayatFilterTidakSahError") return galatJson(400, (e as Error).message);
  if (n === "AksesDitolakError") return galatJson(403, "Anda tidak berhak mengunduh data ini.");
  console.error(`[unduh ${konteks}] gagal: ${n || typeof e}`);
  return galatJson(500, "Gagal membuat berkas. Coba lagi.");
}

/** `GET /api/unduh/aduan` (admin): filter sama dengan Daftar Aduan. */
export async function unduhAduan(request: Request, deps: DepsUnduh = depsAsli): Promise<Response> {
  const s = await izin(deps, "admin");
  if (s instanceof Response) return s;
  try {
    const filter = filterAduanDariQuery(new URL(request.url).searchParams);
    const hasil = await deps.bacaAduan(s, filter);
    return csv(`aduan-${deps.hariIni()}.csv`, KOLOM_CSV_ADUAN, hasil);
  } catch (e) {
    return tanganiGalat(e, "aduan");
  }
}

/** `GET /api/unduh/riwayat` (operator, petugas): filter sama dengan halaman riwayat pekerjaan. */
export async function unduhRiwayat(request: Request, deps: DepsUnduh = depsAsli): Promise<Response> {
  const s = await izin(deps, "operator", "petugas");
  if (s instanceof Response) return s;
  try {
    const p = new URL(request.url).searchParams;
    const nilai = (k: string) => p.get(k)?.trim() || undefined;
    const hasil = await deps.bacaRiwayat(s, { cari: nilai("cari"), hasil: nilai("hasil"), dari: nilai("dari"), sampai: nilai("sampai") });
    return csv(`riwayat-pekerjaan-${deps.hariIni()}.csv`, KOLOM_CSV_RIWAYAT, hasil);
  } catch (e) {
    return tanganiGalat(e, "riwayat");
  }
}
