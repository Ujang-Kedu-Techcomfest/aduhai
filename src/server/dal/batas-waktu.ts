import "server-only";
import { type SQL, sql } from "drizzle-orm";
import { statusTanpaSisa } from "@/domain/status";

/** Daftar status "tanpa sisa / tidak lewat batas" untuk `status::text not in (...)` dari saklar jam berhenti (aturan satu: `statusTanpaSisa`). */
export function sqlStatusTanpaSisa(jamBerhentiSaatCek: boolean): SQL {
  return sql.join(statusTanpaSisa(jamBerhentiSaatCek).map((s) => sql`${s}`), sql`, `);
}
