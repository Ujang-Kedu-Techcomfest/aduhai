import "server-only";
import { z } from "zod";
import { cacheLife, cacheTag } from "next/cache";
import { serverEnv } from "@/lib/env";

/*
 * Statistik pengunjung dari Vercel Web Analytics API:
 *   GET https://api.vercel.com/v1/query/web-analytics/visits/count
 *   query: projectId (wajib), teamId (project Team), since/until (ms epoch atau tanggal), filter (OData)
 *   header: Authorization: Bearer <token>; respons 200: { data: { pageviews, visitors }, query, version }
 * Endpoint count hanya menghitung data produksi dan, tanpa `since`, menghitung sejak Web Analytics diaktifkan
 * (dipakai untuk `total`). Empat permintaan jalan paralel dengan satu batas waktu (5 detik) untuk seluruhnya;
 * gagal sebagian atau seluruhnya -> `null` untuk semua (tanpa angka nol yang menyesatkan).
 * Token hanya di header; tidak pernah masuk URL, log, galat, atau kunci cache.
 */

const ENDPOINT = "https://api.vercel.com/v1/query/web-analytics/visits/count";
const TIMEOUT_MS = 5000;
const OFFSET_JAKARTA_MS = 7 * 3600 * 1000; // Asia/Jakarta = UTC+7 tanpa DST

export type StatistikPengunjung = { hariIni: number; bulanIni: number; tahunIni: number; total: number };

export type DepsPengunjung = {
  env?: { token?: string; projectId?: string; teamId?: string };
  fetch?: typeof fetch;
  now?: Date;
  timeoutMs?: number;
  warn?: (pesan: string) => void;
};

const skemaRespons = z.object({
  data: z.object({ pageviews: z.number().int().nonnegative() }),
});

/** Awal hari/bulan/tahun Asia/Jakarta sebagai epoch milidetik UTC, dan `sampai` (= sekarang). */
export function batasWaktuPengunjung(sekarang: Date) {
  const j = new Date(sekarang.getTime() + OFFSET_JAKARTA_MS); // komponen UTC = jam dinding Jakarta
  const awal = (bulan: number, hari: number) => Date.UTC(j.getUTCFullYear(), bulan, hari) - OFFSET_JAKARTA_MS;
  return {
    hariIni: awal(j.getUTCMonth(), j.getUTCDate()),
    bulanIni: awal(j.getUTCMonth(), 1),
    tahunIni: awal(0, 1),
    sampai: sekarang.getTime(),
  };
}

class GagalAnalitik extends Error {}

/** Inti tanpa cache. Selalu menyelesaikan; mengembalikan `null` untuk setiap kegagalan. */
export async function ambilStatistikPengunjung(deps: DepsPengunjung = {}): Promise<StatistikPengunjung | null> {
  const warn = deps.warn ?? ((m: string) => console.warn(m));
  const env = deps.env ?? {
    token: serverEnv.VERCEL_ANALYTICS_TOKEN,
    projectId: serverEnv.VERCEL_PROJECT_ID,
    teamId: serverEnv.VERCEL_TEAM_ID,
  };
  if (!env.token || !env.projectId) {
    warn("[pengunjung] VERCEL_ANALYTICS_TOKEN/VERCEL_PROJECT_ID belum diisi; statistik pengunjung dimatikan");
    return null;
  }
  const { token, projectId, teamId } = env;
  const f = deps.fetch ?? fetch;
  const b = batasWaktuPengunjung(deps.now ?? new Date());

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), deps.timeoutMs ?? TIMEOUT_MS);

  const hitung = async (since?: number): Promise<number> => {
    const u = new URL(ENDPOINT);
    u.searchParams.set("projectId", projectId);
    if (teamId) u.searchParams.set("teamId", teamId);
    if (since !== undefined) {
      u.searchParams.set("since", String(since));
      u.searchParams.set("until", String(b.sampai));
    }
    const res = await f(u, { headers: { authorization: `Bearer ${token}` }, signal: ac.signal, cache: "no-store" });
    if (!res.ok) throw new GagalAnalitik(`status ${res.status}`);
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new GagalAnalitik("respons bukan JSON");
    }
    const p = skemaRespons.safeParse(json);
    if (!p.success) throw new GagalAnalitik("bentuk respons tidak dikenali");
    return p.data.data.pageviews;
  };

  try {
    const [hariIni, bulanIni, tahunIni, total] = await Promise.all([
      hitung(b.hariIni),
      hitung(b.bulanIni),
      hitung(b.tahunIni),
      hitung(),
    ]);
    return { hariIni, bulanIni, tahunIni, total };
  } catch (e) {
    // Hanya alasan yang kita tulis sendiri; pesan galat asli (bisa memuat URL/header) tidak pernah dicatat.
    const alasan = e instanceof GagalAnalitik ? e.message : ac.signal.aborted ? "batas waktu terlampaui" : "galat jaringan";
    warn(`[pengunjung] statistik pengunjung gagal diambil: ${alasan}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Versi ber-cache (tanpa argumen, jadi kunci cache tetap satu). Sukses: `cacheLife("hours")` (1 jam).
 * `null` (env kosong/gagal) hanya hidup sebentar (`seconds`) supaya pulih cepat; galat tidak pernah di-cache
 * karena `ambilStatistikPengunjung` tidak melempar.
 */
async function getStatistikPengunjungCache(): Promise<StatistikPengunjung | null> {
  "use cache";
  cacheTag("pengunjung");
  const hasil = await ambilStatistikPengunjung();
  if (hasil) cacheLife("hours");
  else cacheLife("seconds");
  return hasil;
}

/** Statistik pengunjung untuk beranda; `null` = sembunyikan bagian itu. `deps` hanya untuk test (melewati cache). */
export async function getStatistikPengunjung(deps?: DepsPengunjung): Promise<StatistikPengunjung | null> {
  if (deps) return ambilStatistikPengunjung(deps);
  return getStatistikPengunjungCache();
}
