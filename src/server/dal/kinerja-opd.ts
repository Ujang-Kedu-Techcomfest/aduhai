import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { FaktaKinerja } from "@/domain/kinerja-opd";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "./aduan";

const iso = (v: Date | string | null) => (v === null ? null : new Date(v).toISOString());

/**
 * Fakta kinerja setiap aduan yang pernah didisposisikan ke OPD. Semuanya diturunkan dari
 * riwayat status, bukti, dan tanggapan warga (DESIGN.md §4.1b: tidak dapat diubah manual).
 */
export async function listFaktaKinerja(sesi: SesiPengguna): Promise<FaktaKinerja[]> {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin.");
  const baris = await db.execute<{
    id: string;
    kode: string;
    opd_id: string;
    kategori_nama: string;
    alamat: string | null;
    status: StatusAduan;
    disposisi_pada: Date | string;
    mulai_dikerjakan_pada: Date | string | null;
    selesai_pada: Date | string | null;
    target_selesai: string | null;
    bukti_pertama: FaktaKinerja["buktiPertama"];
    rata_bintang: number | null;
    jumlah_bintang: number;
    laporan_ulang_pada: Date | string | null;
  }>(sql`
    select * from (
      select a.id, a.kode, a.opd_id, k.nama as kategori_nama, a.alamat, a.status,
        a.target_selesai::text as target_selesai, a.mulai_dikerjakan_pada,
        (select min(r.dibuat_pada) from riwayat_status r where r.aduan_id = a.id and r.ke = 'didisposisikan') as disposisi_pada,
        (select min(r.dibuat_pada) from riwayat_status r where r.aduan_id = a.id and r.ke = 'selesai') as selesai_pada,
        (select b.keputusan from bukti b where b.aduan_id = a.id and b.keputusan is not null
          order by b.diambil_pada asc limit 1) as bukti_pertama,
        (select avg(t.bintang)::float8 from tanggapan t where t.aduan_id = a.id and t.bintang is not null) as rata_bintang,
        (select count(t.bintang)::int from tanggapan t where t.aduan_id = a.id) as jumlah_bintang,
        least(
          (select min(t.dibuat_pada) from tanggapan t where t.aduan_id = a.id and t.nilai = 'belum_beres'),
          (select min(c.dibuat_pada) from aduan c where c.aduan_asal_id = a.id)
        ) as laporan_ulang_pada
      from aduan a
      join kategori k on k.id = a.kategori_id
      where a.opd_id is not null
    ) x
    where x.disposisi_pada is not null
    order by x.disposisi_pada desc
    limit 5000`);
  return baris.map((r) => ({
    id: r.id,
    kode: r.kode,
    opdId: r.opd_id,
    kategoriNama: r.kategori_nama,
    alamat: r.alamat,
    status: r.status,
    disposisiPada: iso(r.disposisi_pada)!,
    mulaiDikerjakanPada: iso(r.mulai_dikerjakan_pada),
    selesaiPada: iso(r.selesai_pada),
    targetSelesai: r.target_selesai,
    buktiPertama: r.bukti_pertama,
    rataBintang: r.rata_bintang === null ? null : Number(r.rata_bintang),
    jumlahBintang: Number(r.jumlah_bintang),
    laporanUlangPada: iso(r.laporan_ulang_pada),
  }));
}
