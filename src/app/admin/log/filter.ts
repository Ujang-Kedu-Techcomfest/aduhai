import { JENIS_TINDAKAN } from "@/domain/log-aktivitas";
import type { FilterLog, PeranLog } from "@/server/dal/log-aktivitas";

export type ParamLog = { q?: string; pengguna?: string; peran?: string; jenis?: string; dari?: string; sampai?: string; hari?: string; hal?: string; per?: string };

const PERAN: PeranLog[] = ["sistem", "admin", "operator", "petugas", "warga"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
function tanggalValid(v: string | undefined): string | undefined {
  if (!v || !TANGGAL.test(v)) return undefined;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? undefined : v;
}
export const PILIHAN_HARI = [1, 7, 30, 90] as const;
export const PILIHAN_PER = [10, 25, 50] as const;

/** Parameter URL → filter tervalidasi. Nilai tak dikenal diabaikan. Bawaan: 7 hari terakhir. */
export function bacaFilter(p: ParamLog): FilterLog & { hal: number; per: number } {
  const hari = p.hari === "semua" ? null : PILIHAN_HARI.find((h) => String(h) === p.hari) ?? 7;
  return {
    cari: p.q?.slice(0, 100) || undefined,
    pengguna: p.pengguna === "sistem" || (p.pengguna && UUID.test(p.pengguna)) ? p.pengguna : undefined,
    peran: PERAN.find((x) => x === p.peran),
    jenis: JENIS_TINDAKAN.find((x) => x === p.jenis),
    dari: tanggalValid(p.dari),
    sampai: tanggalValid(p.sampai),
    hari,
    hal: Math.max(1, Math.min(100_000, Number.parseInt(p.hal ?? "1", 10) || 1)),
    per: PILIHAN_PER.find((x) => String(x) === p.per) ?? 10,
  };
}
