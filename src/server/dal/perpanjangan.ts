import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, opd, perpanjangan } from "@/db/schema";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError, cakupan } from "@/server/dal/aduan";
import { bacaPengaturan, type DbAtauTx } from "@/server/dal/pengaturan";
import { notifikasiKeputusanPerpanjangan, notifikasiPerpanjangan } from "@/server/dal/notifikasi";
import { catatAktivitas } from "@/server/dal/log-aktivitas";

export type StatusPerpanjangan = "diajukan" | "disetujui" | "ditolak";
export type HasilAjukanPerpanjangan = { ok: true; id: string } | { ok: false; pesan: string };
export type HasilPutuskanPerpanjangan = { ok: true } | { ok: false; pesan: string };

const PESAN_MENUNGGU = "Masih ada pengajuan perpanjangan yang menunggu keputusan.";
const PESAN_STATUS = "Perpanjangan hanya untuk aduan yang sedang dikerjakan.";
const PESAN_SUDAH = "Pengajuan ini sudah diputuskan.";
const PESAN_TIDAK_ADA = "Pengajuan tidak ditemukan.";
const PESAN_TIDAK_DIKERJAKAN = "Aduan sudah tidak dalam pengerjaan; pengajuan tidak dapat disetujui.";
/** Batas Pengaturan › Perpanjangan: jumlah pengajuan disetujui & total tambahan hari per aduan. */
async function cekBatasPerpanjangan(tx: DbAtauTx, aduanId: string, tambahanHari: number): Promise<string | null> {
  const [atur, [r]] = await Promise.all([
    bacaPengaturan(tx),
    tx
      .select({ n: sql<number>`count(*)::int`, hari: sql<number>`coalesce(sum(${perpanjangan.tambahanHari}), 0)::int` })
      .from(perpanjangan)
      .where(and(eq(perpanjangan.aduanId, aduanId), eq(perpanjangan.status, "disetujui"))),
  ]);
  if (r.n >= atur.maksPerpanjangan)
    return `Aduan ini sudah mencapai batas ${atur.maksPerpanjangan} kali perpanjangan.`;
  if (r.hari + tambahanHari > atur.maksTambahanHari)
    return `Total tambahan waktu maksimal ${atur.maksTambahanHari} hari; sisa ${Math.max(atur.maksTambahanHari - r.hari, 0)} hari.`;
  return null;
}

const STATUS_BOLEH = ["dikerjakan", "foto_ulang", "dibuka_kembali"];
const LIMIT = 200;

export type ItemPerpanjangan = {
  id: string;
  aduan: { id: string; kode: string; kategoriNama: string };
  tambahanHari: number;
  alasan: string | null;
  status: StatusPerpanjangan;
  targetSaatIni: string | null;
  dibuatPada: Date;
  opdSingkatan: string | null;
};

/**
 * Operator OPD mengajukan tambahan waktu (1–14 hari, divalidasi di skema aksi) untuk aduan OPD-nya.
 * Baris aduan dikunci `for update` agar pengecekan "satu pengajuan menunggu" atomik; indeks unik parsial
 * `perpanjangan_satu_diajukan_idx` menjadi pengaman terakhir.
 */
export async function ajukanPerpanjangan(
  sesi: SesiPengguna,
  aduanId: string,
  input: { tambahanHari: number; alasan: string },
): Promise<HasilAjukanPerpanjangan> {
  if (sesi.role !== "operator" || !sesi.opdId) throw new AksesDitolakError();
  const opdId = sesi.opdId;
  return db.transaction(async (tx): Promise<HasilAjukanPerpanjangan> => {
    const [a] = await tx
      .select({ opdId: aduan.opdId, status: aduan.status, targetSelesai: aduan.targetSelesai, kode: aduan.kode })
      .from(aduan)
      .where(eq(aduan.id, aduanId))
      .for("update");
    if (!a || a.opdId !== opdId) throw new AksesDitolakError();
    if (!STATUS_BOLEH.includes(a.status) || !a.targetSelesai) return { ok: false, pesan: PESAN_STATUS };
    const [ada] = await tx
      .select({ id: perpanjangan.id })
      .from(perpanjangan)
      .where(and(eq(perpanjangan.aduanId, aduanId), eq(perpanjangan.status, "diajukan")));
    if (ada) return { ok: false, pesan: PESAN_MENUNGGU };
    const batas = await cekBatasPerpanjangan(tx, aduanId, input.tambahanHari);
    if (batas) return { ok: false, pesan: batas };
    const [baru] = await tx
      .insert(perpanjangan)
      .values({
        aduanId,
        tambahanHari: input.tambahanHari,
        alasan: input.alasan.trim(),
        status: "diajukan",
        diajukanOleh: sesi.id,
      })
      .returning({ id: perpanjangan.id });
    await notifikasiPerpanjangan(tx, aduanId, input.tambahanHari, input.alasan.trim());
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: "ajukan_perpanjangan",
      objek: { jenis: "aduan", id: aduanId, label: a.kode },
      rincian: { tambahanHari: input.tambahanHari, alasan: input.alasan.trim() },
    });
    return { ok: true, id: baru.id };
  });
}

/** Admin: semua pengajuan; operator: hanya OPD-nya; role lain: kosong. Terbaru dulu. */
export async function listPerpanjangan(
  sesi: SesiPengguna,
  filter: { status?: StatusPerpanjangan } = {},
): Promise<ItemPerpanjangan[]> {
  if (sesi.role !== "admin" && sesi.role !== "operator") return [];
  const baris = await db
    .select({
      id: perpanjangan.id,
      aduanId: aduan.id,
      kode: aduan.kode,
      kategoriNama: kategori.nama,
      tambahanHari: perpanjangan.tambahanHari,
      alasan: perpanjangan.alasan,
      status: perpanjangan.status,
      targetSaatIni: aduan.targetSelesai,
      dibuatPada: perpanjangan.dibuatPada,
      opdSingkatan: opd.singkatan,
    })
    .from(perpanjangan)
    .innerJoin(aduan, eq(aduan.id, perpanjangan.aduanId))
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .leftJoin(opd, eq(opd.id, aduan.opdId))
    .where(and(cakupan(sesi), filter.status ? eq(perpanjangan.status, filter.status) : undefined))
    .orderBy(desc(perpanjangan.dibuatPada), desc(perpanjangan.id))
    .limit(LIMIT);
  return baris.map((b) => ({
    id: b.id,
    aduan: { id: b.aduanId, kode: b.kode, kategoriNama: b.kategoriNama },
    tambahanHari: b.tambahanHari,
    alasan: b.alasan,
    status: b.status,
    targetSaatIni: b.targetSaatIni,
    dibuatPada: b.dibuatPada,
    opdSingkatan: b.opdSingkatan,
  }));
}

/**
 * Admin memutuskan pengajuan. Baris pengajuan dikunci `for update`; jika disetujui, baris aduan juga
 * dikunci dan harus masih `dikerjakan|foto_ulang|dibuka_kembali` (kalau tidak: ditolak dengan pesan),
 * lalu `aduan.target_selesai` digeser `tambahan_hari` hari dalam transaksi yang sama.
 * Menolak pengajuan selalu boleh.
 */
export async function putuskanPerpanjangan(
  sesi: SesiPengguna,
  perpanjanganId: string,
  input: { setujui: boolean; catatan?: string },
): Promise<HasilPutuskanPerpanjangan> {
  if (sesi.role !== "admin") throw new AksesDitolakError();
  return db.transaction(async (tx): Promise<HasilPutuskanPerpanjangan> => {
    const [p] = await tx
      .select({ aduanId: perpanjangan.aduanId, status: perpanjangan.status, tambahanHari: perpanjangan.tambahanHari })
      .from(perpanjangan)
      .where(eq(perpanjangan.id, perpanjanganId))
      .for("update");
    if (!p) return { ok: false, pesan: PESAN_TIDAK_ADA };
    if (p.status !== "diajukan") return { ok: false, pesan: PESAN_SUDAH };
    if (input.setujui) {
      // Kunci aduan: status tidak berubah antara cek dan geser target. Menolak tetap boleh
      // (membersihkan pengajuan basi setelah aduan selesai/dikembalikan).
      const [a] = await tx.select({ status: aduan.status }).from(aduan).where(eq(aduan.id, p.aduanId)).for("update");
      if (!a || !STATUS_BOLEH.includes(a.status)) return { ok: false, pesan: PESAN_TIDAK_DIKERJAKAN };
      const batas = await cekBatasPerpanjangan(tx, p.aduanId, p.tambahanHari);
      if (batas) return { ok: false, pesan: batas };
    }
    await tx
      .update(perpanjangan)
      .set({
        status: input.setujui ? "disetujui" : "ditolak",
        diputuskanOleh: sesi.id,
        diputuskanPada: new Date(),
        catatanKeputusan: input.catatan?.trim() || null,
      })
      .where(eq(perpanjangan.id, perpanjanganId));
    if (input.setujui) {
      await tx
        .update(aduan)
        .set({
          targetSelesai: sql`${aduan.targetSelesai} + ${p.tambahanHari}::int`,
          diperbaruiPada: new Date(),
        })
        .where(eq(aduan.id, p.aduanId));
    }
    await notifikasiKeputusanPerpanjangan(tx, p.aduanId, input.setujui, p.tambahanHari, input.catatan);
    const [ad] = await tx.select({ kode: aduan.kode }).from(aduan).where(eq(aduan.id, p.aduanId));
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: "putuskan_perpanjangan",
      objek: { jenis: "aduan", id: p.aduanId, label: ad?.kode ?? null },
      rincian: { setujui: input.setujui, tambahanHari: p.tambahanHari, catatan: input.catatan?.trim() || undefined },
    });
    return { ok: true };
  });
}
