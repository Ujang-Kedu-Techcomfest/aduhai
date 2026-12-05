import { requireRole } from "@/server/auth";
import { listLogAktivitas } from "@/server/dal/log-aktivitas";
import { LABEL_PERAN } from "@/domain/log-aktivitas";
import { bacaFilter } from "../filter";

const BATAS = 10_000;

/** Kutip sel CSV; awalan = + - @ dinetralkan agar tidak dieksekusi sebagai rumus spreadsheet. */
function sel(v: string): string {
  const aman = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${aman.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const sesi = await requireRole("admin");
  const param = Object.fromEntries(new URL(req.url).searchParams);
  const { cari, pengguna, peran, jenis, hari, dari, sampai } = bacaFilter(param);
  const filter = { cari, pengguna, peran, jenis, hari, dari, sampai };
  const { baris } = await listLogAktivitas(sesi, filter, { nomor: 1, ukuran: BATAS });
  const waktu = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
  const isi = [
    ["Waktu (WIB)", "Pengguna", "Peran", "OPD", "Tindakan", "Catatan", "Objek"].map(sel).join(","),
    ...baris.map((b) =>
      [waktu.format(new Date(b.waktu)), b.pelaku.nama, LABEL_PERAN[b.pelaku.peran], b.pelaku.opd ?? "", b.tindakan, b.catatan ?? "", b.aduan?.kode ?? b.objek.label ?? ""]
        .map(sel)
        .join(","),
    ),
  ].join("\r\n");
  const tanggal = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  return new Response(`﻿${isi}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="log-aktivitas-${tanggal}.csv"`,
      "cache-control": "no-store",
    },
  });
}
