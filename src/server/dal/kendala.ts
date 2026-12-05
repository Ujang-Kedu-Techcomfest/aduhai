import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, kendala, profil } from "@/db/schema";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError, cakupan } from "@/server/dal/aduan";
import { notifikasiKendala, notifikasiTindakLanjutKendala } from "@/server/dal/notifikasi";
import { urlFoto } from "@/server/foto";
import { catatAktivitas } from "@/server/dal/log-aktivitas";

export type AlasanKendala = "menunggu_material" | "cuaca" | "koordinasi_dinas" | "lainnya";
export type StatusKendala = "baru" | "ditindaklanjuti";
export type UsulanHari = 1 | 3 | 7;

export type ItemKendala = {
  id: string;
  aduan: { id: string; kode: string; kategoriNama: string };
  petugasNama: string;
  alasan: AlasanKendala;
  catatan: string;
  usulanHari: number | null;
  fotoUrl: string | null;
  status: StatusKendala;
  dibuatPada: Date;
};

export type HasilLaporkanKendala = { ok: true; id: string } | { ok: false; pesan: string };
export type HasilTindaklanjutiKendala = { ok: true } | { ok: false; pesan: string };

export const PESAN_STATUS_KENDALA = "Kendala hanya bisa dilaporkan untuk tugas yang sedang dikerjakan.";
export const PESAN_SUDAH_DITINDAKLANJUTI = "Kendala ini sudah ditindaklanjuti.";
// Tidak memakai `pastikanPetugas` dari petugas.ts: modul itu mengimpor admin-aduan, yang mengimpor modul ini.
function pastikanPetugas(sesi: SesiPengguna): void {
  if (sesi.role !== "petugas") throw new AksesDitolakError("Hanya petugas yang dapat mengakses ini");
}

const STATUS_BOLEH = ["dikerjakan", "foto_ulang", "dibuka_kembali"];
const LIMIT = 200;

export type InputKendala = {
  aduanId: string;
  alasan: AlasanKendala;
  catatan: string;
  usulanHari?: UsulanHari;
  fotoPath?: string;
};

/** Pre-check tanpa kunci (sebelum foto diunggah). Penentu akhirnya tetap `laporkanKendala`. */
export async function periksaAduanUntukKendala(
  sesi: SesiPengguna,
  aduanId: string,
): Promise<{ ok: true } | { ok: false; alasan: "akses" | "status" }> {
  pastikanPetugas(sesi);
  const [a] = await db
    .select({ status: aduan.status, petugasId: aduan.petugasId })
    .from(aduan)
    .where(eq(aduan.id, aduanId));
  if (!a || a.petugasId !== sesi.id) return { ok: false, alasan: "akses" };
  if (!STATUS_BOLEH.includes(a.status)) return { ok: false, alasan: "status" };
  return { ok: true };
}

/**
 * Petugas pemilik melaporkan kendala pada tugas `dikerjakan|foto_ulang|dibuka_kembali`.
 * Baris aduan dikunci `for update` di transaksi insert, jadi kepemilikan dan status dicek ulang di bawah
 * kunci. Bukan pemilik atau aduan tidak ada: `AksesDitolakError`. Status salah: `{ ok: false, pesan }`.
 * `fotoPath` berasal dari server (inti action), tidak pernah dari klien.
 */
export async function laporkanKendala(sesi: SesiPengguna, input: InputKendala): Promise<HasilLaporkanKendala> {
  pastikanPetugas(sesi);
  return db.transaction(async (tx): Promise<HasilLaporkanKendala> => {
    const [a] = await tx
      .select({ status: aduan.status, petugasId: aduan.petugasId, kode: aduan.kode })
      .from(aduan)
      .where(eq(aduan.id, input.aduanId))
      .for("update");
    if (!a || a.petugasId !== sesi.id) throw new AksesDitolakError();
    if (!STATUS_BOLEH.includes(a.status)) return { ok: false, pesan: PESAN_STATUS_KENDALA };
    const [baru] = await tx
      .insert(kendala)
      .values({
        aduanId: input.aduanId,
        petugasId: sesi.id,
        alasan: input.alasan,
        catatan: input.catatan.trim(),
        usulanHari: input.usulanHari ?? null,
        fotoPath: input.fotoPath ?? null,
      })
      .returning({ id: kendala.id });
    await notifikasiKendala(tx, input.aduanId, input.alasan);
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: "laporkan_kendala",
      objek: { jenis: "aduan", id: input.aduanId, label: a.kode },
      rincian: { jenisKendala: input.alasan, usulanHari: input.usulanHari },
    });
    return { ok: true, id: baru.id };
  });
}

const kolomItem = {
  id: kendala.id,
  aduanId: aduan.id,
  kode: aduan.kode,
  kategoriNama: kategori.nama,
  petugasNama: profil.nama,
  alasan: kendala.alasan,
  catatan: kendala.catatan,
  usulanHari: kendala.usulanHari,
  fotoPath: kendala.fotoPath,
  status: kendala.status,
  dibuatPada: kendala.dibuatPada,
};

type BarisKendala = {
  id: string;
  aduanId: string;
  kode: string;
  kategoriNama: string;
  petugasNama: string;
  alasan: AlasanKendala;
  catatan: string;
  usulanHari: number | null;
  fotoPath: string | null;
  status: StatusKendala;
  dibuatPada: Date;
};

async function keItem(rows: BarisKendala[]): Promise<ItemKendala[]> {
  const paths = [...new Set(rows.flatMap((r) => (r.fotoPath ? [r.fotoPath] : [])))];
  let urls: Record<string, string> = {};
  try {
    urls = await urlFoto("bukti", paths);
  } catch (e) {
    console.error(`[kendala] gagal membuat URL foto: ${e instanceof Error ? e.name : typeof e}`);
  }
  return rows.map((r) => ({
    id: r.id,
    aduan: { id: r.aduanId, kode: r.kode, kategoriNama: r.kategoriNama },
    petugasNama: r.petugasNama,
    alasan: r.alasan,
    catatan: r.catatan,
    usulanHari: r.usulanHari,
    fotoUrl: r.fotoPath ? (urls[r.fotoPath] ?? null) : null,
    status: r.status,
    dibuatPada: r.dibuatPada,
  }));
}

/**
 * Kendala untuk operator (aduan OPD-nya) atau admin (semua); role lain `AksesDitolakError`.
 * Terbaru dulu, maksimal 200. Signed URL foto dibuat sekali untuk semua baris.
 */
export async function listKendala(
  sesi: SesiPengguna,
  filter: { status?: StatusKendala } = {},
): Promise<ItemKendala[]> {
  if (sesi.role !== "admin" && sesi.role !== "operator") throw new AksesDitolakError();
  const baris = await db
    .select(kolomItem)
    .from(kendala)
    .innerJoin(aduan, eq(aduan.id, kendala.aduanId))
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .innerJoin(profil, eq(profil.id, kendala.petugasId))
    .where(and(cakupan(sesi), filter.status ? eq(kendala.status, filter.status) : undefined))
    .orderBy(desc(kendala.dibuatPada), desc(kendala.id))
    .limit(LIMIT);
  return keItem(baris);
}

/** Kendala satu aduan (untuk `getDetailAduan`, setelah cakupan operator/admin diperiksa pemanggil). */
export async function kendalaUntukAduan(aduanId: string): Promise<ItemKendala[]> {
  const baris = await db
    .select(kolomItem)
    .from(kendala)
    .innerJoin(aduan, eq(aduan.id, kendala.aduanId))
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .innerJoin(profil, eq(profil.id, kendala.petugasId))
    .where(eq(kendala.aduanId, aduanId))
    .orderBy(desc(kendala.dibuatPada), desc(kendala.id))
    .limit(LIMIT);
  return keItem(baris);
}

/**
 * Operator OPD aduan itu menandai kendala `baru → ditindaklanjuti`. Baris kendala dikunci `for update`
 * (dua panggilan serempak: satu ok, satu `PESAN_SUDAH_DITINDAKLANJUTI`). Admin, operator OPD lain,
 * kendala tidak ada: `AksesDitolakError` (action: pesan umum).
 */
export async function tindaklanjutiKendala(
  sesi: SesiPengguna,
  kendalaId: string,
): Promise<HasilTindaklanjutiKendala> {
  if (sesi.role !== "operator" || !sesi.opdId) throw new AksesDitolakError();
  return db.transaction(async (tx): Promise<HasilTindaklanjutiKendala> => {
    const [k] = await tx
      .select({ status: kendala.status, opdId: aduan.opdId, aduanId: kendala.aduanId, petugasId: kendala.petugasId, kode: aduan.kode })
      .from(kendala)
      .innerJoin(aduan, eq(aduan.id, kendala.aduanId))
      .where(eq(kendala.id, kendalaId))
      .for("update", { of: kendala });
    if (!k || k.opdId !== sesi.opdId) throw new AksesDitolakError();
    if (k.status !== "baru") return { ok: false, pesan: PESAN_SUDAH_DITINDAKLANJUTI };
    await tx
      .update(kendala)
      .set({ status: "ditindaklanjuti", ditindaklanjutiOleh: sesi.id, ditindaklanjutiPada: new Date() })
      .where(eq(kendala.id, kendalaId));
    await notifikasiTindakLanjutKendala(tx, k.aduanId, k.petugasId);
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: "tindaklanjuti_kendala",
      objek: { jenis: "aduan", id: k.aduanId, label: k.kode },
    });
    return { ok: true };
  });
}
