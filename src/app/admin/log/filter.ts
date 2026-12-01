import { LABEL_JENIS, type JenisTindakan } from "@/domain/log-aktivitas";
import type { FilterLog, PeranLog } from "@/server/dal/log-aktivitas";

export type ParamLog = { q?: string; pengguna?: string; peran?: string; jenis?: string; hari?: string; hal?: string; per?: string };

const PERAN: PeranLog[] = ["sistem", "admin", "operator", "petugas", "warga"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PILIHAN_HARI = [1, 7, 30, 90] as const;
export const PILIHAN_PER = [10, 25, 50] as const;

/** Parameter URL → filter tervalidasi. Nilai tak dikenal diabaikan. Bawaan: 7 hari terakhir. */
export function bacaFilter(p: ParamLog): FilterLog & { hal: number; per: number } {
  const hari = p.hari === "semua" ? null : PILIHAN_HARI.find((h) => String(h) === p.hari) ?? 7;
  return {
    cari: p.q?.slice(0, 100) || undefined,
    pengguna: p.pengguna === "sistem" || (p.pengguna && UUID.test(p.pengguna)) ? p.pengguna : undefined,
    peran: PERAN.find((x) => x === p.peran),
    jenis: (Object.keys(LABEL_JENIS) as JenisTindakan[]).find((x) => x === p.jenis),
    hari,
    hal: Math.max(1, Math.min(100_000, Number.parseInt(p.hal ?? "1", 10) || 1)),
    per: PILIHAN_PER.find((x) => String(x) === p.per) ?? 10,
  };
}
