import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, laporan, notifikasi } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";

function hanyaWarga(sesi: SesiPengguna) {
  if (sesi.role !== "warga") throw new AksesDitolakError("Hanya warga");
}

export type NotifWargaItem = {
  id: string;
  jenis: string;
  judul: string;
  isi: string | null;
  tautan: string | null;
  kodeAduan: string | null;
  dibaca: boolean;
  waktu: string;
  tersimpanDb: boolean;
};

function bentukNotifDariAduan(row: {
  aduanId: string;
  kode: string;
  status: StatusAduan;
  kategoriNama: string;
  alamat: string | null;
  waktu: Date;
}): NotifWargaItem {
  const nama = `${row.kategoriNama} (${row.kode})`;
  const waktu = new Date(row.waktu).toISOString();
  const tempat = row.alamat ? `Lokasi: ${row.alamat}.` : "";

  switch (row.status) {
    case "selesai":
      return {
        id: `aduan-${row.aduanId}-selesai`,
        jenis: "aduan_selesai",
        judul: `Aduan Anda selesai diperbaiki: ${nama}`,
        isi: `Cek foto before–after dan beri penilaian dalam 14 hari: sudah beres atau belum. ${tempat}`.trim(),
        tautan: `/warga/verifikasi?kode=${encodeURIComponent(row.kode)}`,
        kodeAduan: row.kode,
        dibaca: false,
        waktu,
        tersimpanDb: false,
      };
    case "selesai_terverifikasi":
      return {
        id: `aduan-${row.aduanId}-terverifikasi`,
        jenis: "selesai_terverifikasi",
        judul: `Perbaikan terverifikasi tuntas: ${nama}`,
        isi: `Penanganan dan verifikasi aduan ini telah dinyatakan selesai. ${tempat}`.trim(),
        tautan: `/warga/verifikasi?kode=${encodeURIComponent(row.kode)}`,
        kodeAduan: row.kode,
        dibaca: true,
        waktu,
        tersimpanDb: false,
      };
    case "dikerjakan":
    case "menunggu_cek_bukti":
    case "perlu_tinjau_bukti":
    case "foto_ulang":
      return {
        id: `aduan-${row.aduanId}-dikerjakan`,
        jenis: "aduan_dikerjakan",
        judul: `Aduan Anda sedang ditangani petugas: ${nama}`,
        isi: `Petugas dinas sedang mengerjakan perbaikan di lapangan. ${tempat}`.trim(),
        tautan: `/warga/aduan/${row.aduanId}`,
        kodeAduan: row.kode,
        dibaca: false,
        waktu,
        tersimpanDb: false,
      };
    case "didisposisikan":
      return {
        id: `aduan-${row.aduanId}-disposisi`,
        jenis: "laporan_diteruskan",
        judul: `Laporan Anda diteruskan ke dinas terkait: ${nama}`,
        isi: `Admin kota telah memverifikasi laporan dan meneruskannya ke OPD teknis. ${tempat}`.trim(),
        tautan: `/warga/aduan/${row.aduanId}`,
        kodeAduan: row.kode,
        dibaca: true,
        waktu,
        tersimpanDb: false,
      };
    case "ditolak":
      return {
        id: `aduan-${row.aduanId}-ditolak`,
        jenis: "laporan_ditolak",
        judul: `Laporan tidak dilanjutkan: ${nama}`,
        isi: "Laporan ditolak saat verifikasi karena tidak memenuhi kriteria fasilitas umum atau foto belum sesuai.",
        tautan: `/warga/aduan/${row.aduanId}`,
        kodeAduan: row.kode,
        dibaca: true,
        waktu,
        tersimpanDb: false,
      };
    default:
      return {
        id: `aduan-${row.aduanId}-masuk`,
        jenis: "laporan_baru",
        judul: `Laporan diterima dan menunggu verifikasi: ${nama}`,
        isi: `Sistem sedang memproses foto, koordinat GPS, dan pemeriksaan admin. ${tempat}`.trim(),
        tautan: `/warga/aduan/${row.aduanId}`,
        kodeAduan: row.kode,
        dibaca: true,
        waktu,
        tersimpanDb: false,
      };
  }
}

/**
 * Memuat daftar notifikasi warga: menggabungkan baris tersimpan di tabel `notifikasi`
 * dengan status terbaru dari laporan milik warga agar kotak masuk selalu informatif.
 */
export async function muatNotifikasiWarga(
  sesi: SesiPengguna,
): Promise<NotifWargaItem[]> {
  hanyaWarga(sesi);

  const [tersimpan, riwayatAduan] = await Promise.all([
    db
      .select()
      .from(notifikasi)
      .where(eq(notifikasi.penerimaId, sesi.id))
      .orderBy(desc(notifikasi.dibuatPada))
      .limit(50),
    db
      .select({
        aduanId: aduan.id,
        kode: aduan.kode,
        status: aduan.status,
        kategoriNama: kategori.nama,
        alamat: aduan.alamat,
        waktu: sql<Date>`coalesce(${aduan.diperbaruiPada}, ${aduan.dibuatPada})`,
      })
      .from(laporan)
      .innerJoin(aduan, eq(aduan.id, laporan.aduanId))
      .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
      .where(eq(laporan.pelaporId, sesi.id))
      .orderBy(desc(sql`coalesce(${aduan.diperbaruiPada}, ${aduan.dibuatPada})`))
      .limit(12),
  ]);

  const hasilTersimpan: NotifWargaItem[] = tersimpan.map((n) => {
    const matchKode = n.judul.match(/\((ADH-\d+)\)/i);
    const kodeAduan = matchKode ? matchKode[1].toUpperCase() : null;
    const tautan =
      n.jenis === "aduan_selesai" && kodeAduan
        ? `/warga/verifikasi?kode=${encodeURIComponent(kodeAduan)}`
        : n.tautan;

    return {
      id: n.id,
      jenis: n.jenis,
      judul: n.judul,
      isi: n.isi,
      tautan,
      kodeAduan,
      dibaca: n.dibaca,
      waktu: new Date(n.dibuatPada).toISOString(),
      tersimpanDb: true,
    };
  });

  // Hindari duplikasi status aduan yang sama (kodeAduan + jenis) dengan notifikasi tersimpan
  const kunciSudahAda = new Set(
    hasilTersimpan
      .filter((x): x is NotifWargaItem & { kodeAduan: string } =>
        Boolean(x.kodeAduan),
      )
      .map((x) => `${x.kodeAduan}:${x.jenis}`),
  );
  const aduanUnik = new Map<string, (typeof riwayatAduan)[number]>();
  for (const row of riwayatAduan) {
    if (!aduanUnik.has(row.aduanId)) {
      aduanUnik.set(row.aduanId, row);
    }
  }

  const hasilAduan = Array.from(aduanUnik.values())
    .map(bentukNotifDariAduan)
    .filter((item) =>
      item.kodeAduan
        ? !kunciSudahAda.has(`${item.kodeAduan}:${item.jenis}`)
        : true,
    );

  return [...hasilTersimpan, ...hasilAduan].sort(
    (a, b) =>
      Number(a.dibaca) - Number(b.dibaca) || b.waktu.localeCompare(a.waktu),
  );
}

/** Hitung jumlah notifikasi warga yang belum dibaca (sinkron dengan daftar Notifikasi Warga). */
export async function hitungNotifikasiBelumDibacaWarga(
  sesi: SesiPengguna,
): Promise<number> {
  hanyaWarga(sesi);
  const daftar = await muatNotifikasiWarga(sesi);
  return daftar.filter((item) => !item.dibaca).length;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Tandai semua notifikasi warga (tersimpan maupun turunan status aduan) sebagai dibaca. */
export async function tandaiSemuaDibacaWarga(sesi: SesiPengguna): Promise<number> {
  hanyaWarga(sesi);
  const daftar = await muatNotifikasiWarga(sesi);
  const turunanBelumDibaca = daftar.filter(
    (item) => !item.tersimpanDb && !item.dibaca,
  );

  const r = await db
    .update(notifikasi)
    .set({ dibaca: true })
    .where(and(eq(notifikasi.penerimaId, sesi.id), eq(notifikasi.dibaca, false)))
    .returning({ id: notifikasi.id });

  if (turunanBelumDibaca.length > 0) {
    await db.insert(notifikasi).values(
      turunanBelumDibaca.map((item) => ({
        penerimaId: sesi.id,
        jenis: item.jenis,
        judul: item.judul,
        isi: item.isi,
        tautan: item.tautan,
        dibaca: true,
        dibuatPada: new Date(item.waktu),
      })),
    );
  }

  return r.length + turunanBelumDibaca.length;
}

/** Tandai satu notifikasi warga (tersimpan maupun turunan status aduan) sebagai dibaca. */
export async function tandaiSatuDibacaWarga(
  sesi: SesiPengguna,
  notifId: string,
): Promise<boolean> {
  hanyaWarga(sesi);
  if (UUID_REGEX.test(notifId)) {
    const r = await db
      .update(notifikasi)
      .set({ dibaca: true })
      .where(and(eq(notifikasi.id, notifId), eq(notifikasi.penerimaId, sesi.id)))
      .returning({ id: notifikasi.id });
    return r.length > 0;
  }

  const daftar = await muatNotifikasiWarga(sesi);
  const target = daftar.find((item) => item.id === notifId);
  if (!target) return false;
  if (target.tersimpanDb || target.dibaca) return true;

  await db.insert(notifikasi).values({
    penerimaId: sesi.id,
    jenis: target.jenis,
    judul: target.judul,
    isi: target.isi,
    tautan: target.tautan,
    dibaca: true,
    dibuatPada: new Date(target.waktu),
  });
  return true;
}
