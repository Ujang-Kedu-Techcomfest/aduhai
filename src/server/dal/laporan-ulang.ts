import "server-only";
import { sql } from "drizzle-orm";
import type { Transaksi } from "@/server/dal/aduan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { selesaiPadaSql } from "@/server/dal/tanggapan";

/** Jendela laporan ulang otomatis: aduan selesai paling lama 180 hari (jam DB, interval jam seperti masa tanggapan). */
export const JENDELA_ULANG_HARI = 180;

/**
 * Aduan asal untuk laporan ulang OTOMATIS dari laporan biasa: aduan sekategori berstatus `selesai` atau
 * `selesai_terverifikasi`, berjarak <= `pengaturan.radius_duplikat_m` (geography, inklusif) dan selesai
 * (`selesaiPadaSql`: riwayat `ke='selesai'` terakhir, jam DB) tidak lebih dari 180 hari lalu. Aduan tanpa
 * riwayat selesai tidak pernah cocok. Beberapa kandidat: selesai terbaru, lalu terdekat, lalu id. `null` bila tidak ada.
 *
 * Prefilter `&&` (kotak ST_Expand, lebar derajat = radius x 1,01 / (111.320 m x cos lintang), cos dibatasi >= 0,1) memakai
 * indeks GiST `aduan_lokasi_gist` (kolom geometry). Satu derajat lintang bisa sedikit lebih pendek dari 111.320 m
 * (110.574 m di ekuator, selisih sampai 0,7%), jadi margin 1% menjaga kotak tidak lebih kecil dari lingkaran radius;
 * `ST_DWithin(geography)` memberi jarak meter yang tepat. Kotak hanya dijamin cukup di lintang < sekitar 84 derajat
 * (Indonesia jauh di dalamnya). Nama tabel luar ditulis manual
 * (`a.`) karena Drizzle membuang nama tabel pada select satu tabel.
 *
 * Hanya untuk aduan baru dari laporan biasa (`buatLaporanBaru`, cron AI). Penilaian "belum beres"
 * (`catatTanggapan`) menautkan anaknya sendiri (`belum_beres`) dan tidak memanggil ini.
 * Koreksi kategori admin sesudahnya TIDAK menautkan ulang.
 */
export async function cariAduanAsalOtomatis(
  tx: Transaksi,
  o: { kategoriId: string; titik: { lat: number; lng: number } },
): Promise<string | null> {
  const { radiusDuplikatM } = await bacaPengaturan(tx);
  const pusat = sql`ST_SetSRID(ST_MakePoint(${o.titik.lng}, ${o.titik.lat}), 4326)`;
  const derajat = sql`(${radiusDuplikatM}::float8 * 1.01 / (111320 * greatest(cos(radians(${o.titik.lat}::float8)), 0.1)))`;
  const [r] = await tx.execute<{ id: string }>(sql`
    select c.id from (
      select a.id, a.lokasi, ${selesaiPadaSql(sql`a.id`)} as selesai_pada
      from aduan a
      where a.kategori_id = ${o.kategoriId}
        and a.status in ('selesai', 'selesai_terverifikasi')
        and a.lokasi && ST_Expand(${pusat}, ${derajat})
        and ST_DWithin(a.lokasi::geography, ${pusat}::geography, ${radiusDuplikatM})
    ) c
    where c.selesai_pada >= now() - make_interval(hours => ${JENDELA_ULANG_HARI * 24})
    order by c.selesai_pada desc, ST_Distance(c.lokasi::geography, ${pusat}::geography) asc, c.id asc
    limit 1`);
  return r?.id ?? null;
}
