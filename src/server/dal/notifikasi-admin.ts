import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { sqlStatusTanpaSisa } from "@/server/dal/batas-waktu";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { listPerpanjangan, type ItemPerpanjangan } from "@/server/dal/perpanjangan";
import { listVerifikasiBukti, type ItemVerifikasiBukti } from "@/server/dal/verifikasi-bukti";
import { listNotifikasi, sqlBelumDibaca, tandaiSemuaDibaca as tandaiSemuaDibacaUmum } from "@/server/dal/notifikasi";

function hanyaAdmin(sesi: SesiPengguna) {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin");
}

export type RingkasMasuk = { jumlah: number; teratas: { kategori: string; skor: number; kecamatan: string | null } | null; terbaru: string | null };
export type RingkasLewatBatas = { jumlah: number; terlama: { kode: string; kategori: string; opd: string | null; hariLewat: number } | null; terbaru: string | null };
export type AduanUlang = { id: string; kode: string; kategori: string; alamat: string | null; waktu: string };
export type NotifTersimpan = {
  id: string;
  jenis: string;
  /** Tab admin: laporan | verifikasi_bukti | persetujuan | batas_waktu. */
  kategori: string;
  judul: string;
  isi: string | null;
  tautan: string | null;
  dibaca: boolean;
  waktu: string;
};

export type DataNotifikasiAdmin = {
  perpanjangan: (Omit<ItemPerpanjangan, "dibuatPada"> & { dibuatPada: string })[];
  bukti: (Omit<ItemVerifikasiBukti, "dibuatPada" | "diputuskanPada"> & { dibuatPada: string; diputuskanPada: null })[];
  masuk: RingkasMasuk;
  lewatBatas: RingkasLewatBatas;
  dibukaKembali: AduanUlang[];
  tersimpan: NotifTersimpan[];
};

/**
 * Isi halaman Notifikasi admin (Figma 13): antrean yang butuh keputusan diambil langsung dari data
 * (perpanjangan, bukti ragu, laporan masuk, lewat batas, dibuka kembali; angka antrean, BUKAN badge) +
 * `tersimpan` = 50 notifikasi terbaru milik admin dari `listNotifikasi` (satu-satunya sumber status dibaca).
 */
export async function muatNotifikasiAdmin(sesi: SesiPengguna): Promise<DataNotifikasiAdmin> {
  hanyaAdmin(sesi);
  const [perpanjangan, bukti, masuk, lewat, ulang, tersimpan] = await Promise.all([
    listPerpanjangan(sesi, { status: "diajukan" }),
    listVerifikasiBukti(sesi, { status: "terbuka" }),
    db.execute<{ jumlah: number; kategori: string | null; skor: number | null; kecamatan: string | null; terbaru: string | null }>(sql`
      with m as (select a.* from aduan a where a.status = 'menunggu_verifikasi')
      select (select count(*)::int from m) as jumlah,
             t.kategori, t.skor, t.kecamatan,
             (select max(dibuat_pada)::text from m) as terbaru
      from (select 1) x
      left join lateral (
        select k.nama as kategori, m.skor_prioritas as skor, kc.nama as kecamatan
        from m join kategori k on k.id = m.kategori_id left join kecamatan kc on kc.id = m.kecamatan_id
        order by m.skor_prioritas desc, m.dibuat_pada asc limit 1
      ) t on true`),
    // Pengaturan dibaca paralel dengan bacaan lain; hanya kueri lewat batas yang menunggunya.
    bacaPengaturan().then((atur) => db.execute<{ jumlah: number; kode: string | null; kategori: string | null; opd: string | null; hari: number | null; terbaru: string | null }>(sql`
      with l as (
        select a.* from aduan a
        where a.target_selesai is not null and a.target_selesai < (now() at time zone 'Asia/Jakarta')::date
          and a.status::text not in (${sqlStatusTanpaSisa(atur.jamBerhentiSaatCek)})
      )
      select (select count(*)::int from l) as jumlah, t.kode, t.kategori, t.opd, t.hari,
             (select max(target_selesai)::text from l) as terbaru
      from (select 1) x
      left join lateral (
        select l.kode, k.nama as kategori, o.singkatan as opd,
               ((now() at time zone 'Asia/Jakarta')::date - l.target_selesai)::int as hari
        from l join kategori k on k.id = l.kategori_id left join opd o on o.id = l.opd_id
        order by l.target_selesai asc limit 1
      ) t on true`)),
    db.execute<{ id: string; kode: string; kategori: string; alamat: string | null; waktu: string }>(sql`
      select a.id, a.kode, k.nama as kategori, a.alamat, coalesce(a.diperbarui_pada, a.dibuat_pada)::text as waktu
      from aduan a join kategori k on k.id = a.kategori_id
      where a.status = 'dibuka_kembali'
      order by coalesce(a.diperbarui_pada, a.dibuat_pada) desc limit 20`),
    listNotifikasi(sesi, { tab: "semua", halaman: 1, ukuran: 50 }),
  ]);

  const m = masuk[0];
  const l = lewat[0];
  return {
    perpanjangan: perpanjangan.map((p) => ({ ...p, dibuatPada: new Date(p.dibuatPada).toISOString() })),
    bukti: bukti.map((b) => ({ ...b, dibuatPada: new Date(b.dibuatPada).toISOString(), diputuskanPada: null })),
    masuk: {
      jumlah: Number(m?.jumlah ?? 0),
      teratas: m?.kategori ? { kategori: m.kategori, skor: Number(m.skor ?? 0), kecamatan: m.kecamatan } : null,
      terbaru: m?.terbaru ? new Date(m.terbaru).toISOString() : null,
    },
    lewatBatas: {
      jumlah: Number(l?.jumlah ?? 0),
      terlama: l?.kode ? { kode: l.kode, kategori: l.kategori ?? "", opd: l.opd, hariLewat: Number(l.hari ?? 0) } : null,
      terbaru: l?.terbaru ? new Date(`${l.terbaru}T00:00:00+07:00`).toISOString() : null,
    },
    dibukaKembali: ulang.map((u) => ({ ...u, waktu: new Date(u.waktu).toISOString() })),
    tersimpan: tersimpan.item.map(({ dibuatPada, ...n }) => ({ ...n, waktu: dibuatPada })),
  };
}

/** Tandai semua notifikasi tersimpan milik admin sebagai dibaca (opsional satu kategori). */
export async function tandaiSemuaDibaca(sesi: SesiPengguna, kategori?: string): Promise<number> {
  hanyaAdmin(sesi);
  return tandaiSemuaDibacaUmum(sesi, kategori);
}

export type BadgeAdmin = { laporanMasuk: number; verifikasiBukti: number; belumDibaca: number };

/**
 * Angka sidebar admin (antrean Laporan Masuk & Verifikasi Bukti) + badge lonceng (= `hitungBelumDibaca`),
 * satu query COUNT ringan. Antrean tidak ikut dijumlahkan ke badge lonceng.
 */
export async function hitungBadgeAdmin(sesi: SesiPengguna): Promise<BadgeAdmin> {
  hanyaAdmin(sesi);
  const [r] = await db.execute<{ masuk: number; bukti: number; belum: number }>(sql`
    select
      (select count(*)::int from aduan where status = 'menunggu_verifikasi') as masuk,
      (select count(*)::int from sengketa where jenis = 'bukti_ragu' and status = 'terbuka') as bukti,
      ${sqlBelumDibaca(sesi.id)} as belum`);
  return { laporanMasuk: Number(r?.masuk ?? 0), verifikasiBukti: Number(r?.bukti ?? 0), belumDibaca: Number(r?.belum ?? 0) };
}
