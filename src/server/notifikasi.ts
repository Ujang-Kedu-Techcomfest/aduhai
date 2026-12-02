import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { statusTanpaLewatBatas, type StatusAduan } from "@/domain/status";
import type { Transaksi } from "@/server/dal/aduan";
import { bacaPengaturan } from "@/server/dal/pengaturan";

/** Kunci preferensi admin (Pengaturan › Notifikasi, `profil.pref_notifikasi`). Bawaan: aktif, kecuali ringkasan. */
type KunciPref = "laporanBaru" | "laporanKritis" | "buktiDitinjau" | "perpanjangan" | "lewatBatas" | "ringkasanHarian";

type Isi = { jenis: string; judul: string; isi?: string | null; tautan?: string | null };

/** Admin aktif yang tidak mematikan preferensi `kunci`. */
function adminDengan(kunci: KunciPref): SQL {
  const bawaan = kunci === "ringkasanHarian" ? sql`false` : sql`true`;
  return sql`select id from profil where role = 'admin' and aktif
    and coalesce((pref_notifikasi ->> ${kunci})::boolean, ${bawaan})`;
}

/** Sisipkan satu notifikasi untuk setiap baris `penerima` (subquery yang mengembalikan kolom `id`). */
async function kirim(tx: Transaksi, penerima: SQL, n: Isi): Promise<void> {
  await tx.execute(sql`
    insert into notifikasi (penerima_id, jenis, judul, isi, tautan)
    select distinct p.id, ${n.jenis}, ${n.judul}, ${n.isi ?? null}, ${n.tautan ?? null} from (${penerima}) p`);
}

/** Notifikasi tidak boleh menggagalkan aksi utama: dijalankan di savepoint, galat hanya dicatat. */
async function aman(tx: Transaksi, nama: string, fn: (t: Transaksi) => Promise<void>): Promise<void> {
  try {
    await tx.transaction(fn);
  } catch (e) {
    console.error(`[notifikasi] ${nama} gagal: ${e instanceof Error ? e.message : typeof e}`);
  }
}

type InfoAduan = { kode: string; kategori: string; opd_id: string | null; petugas_id: string | null; skor: number };

async function infoAduan(tx: Transaksi, aduanId: string): Promise<InfoAduan | null> {
  const [a] = await tx.execute<InfoAduan>(sql`
    select a.kode, k.nama as kategori, a.opd_id, a.petugas_id, a.skor_prioritas as skor
    from aduan a join kategori k on k.id = a.kategori_id where a.id = ${aduanId}::uuid`);
  return a ?? null;
}

const pelapor = (aduanId: string) =>
  sql`select l.pelapor_id as id from laporan l where l.aduan_id = ${aduanId}::uuid and l.pelapor_id is not null`;
const operator = (opdId: string) => sql`select id from profil where role = 'operator' and aktif and opd_id = ${opdId}::uuid`;
const satu = (id: string) => sql`select ${id}::uuid as id`;

/** Dipanggil `ubahStatusAduanTx` setelah status & riwayat tercatat. */
export async function notifikasiStatusAduan(
  tx: Transaksi,
  aduanId: string,
  dari: StatusAduan,
  ke: StatusAduan,
  catatan: string | null | undefined,
): Promise<void> {
  await aman(tx, `status ${dari}->${ke}`, async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a) return;
    const nama = `${a.kategori} (${a.kode})`;
    const keWarga = `/warga/aduan/${aduanId}`;
    switch (ke) {
      case "didisposisikan":
        if (a.opd_id)
          await kirim(t, operator(a.opd_id), { jenis: "aduan_disposisi", judul: `Aduan baru untuk OPD Anda: ${nama}`, isi: catatan, tautan: "/opd" });
        if (dari === "menunggu_verifikasi")
          await kirim(t, pelapor(aduanId), { jenis: "laporan_diteruskan", judul: `Laporan Anda diteruskan ke OPD: ${nama}`, tautan: keWarga });
        return;
      case "ditolak":
        await kirim(t, pelapor(aduanId), { jenis: "laporan_ditolak", judul: `Laporan Anda ditolak: ${nama}`, isi: catatan, tautan: keWarga });
        return;
      case "dikerjakan":
        if (a.petugas_id && dari === "didisposisikan")
          await kirim(t, satu(a.petugas_id), { jenis: "tugas_baru", judul: `Tugas baru: ${nama}`, isi: catatan, tautan: "/petugas" });
        if (dari === "didisposisikan")
          await kirim(t, pelapor(aduanId), { jenis: "aduan_dikerjakan", judul: `Aduan Anda sedang dikerjakan: ${nama}`, tautan: keWarga });
        return;
      case "perlu_tinjau_bukti":
        await kirim(t, adminDengan("buktiDitinjau"), {
          jenis: "bukti_ditinjau",
          judul: `Bukti perlu ditinjau: ${nama}`,
          isi: "AI ragu menilai foto petugas.",
          tautan: `/admin/verifikasi-bukti`,
        });
        return;
      case "foto_ulang":
        if (a.petugas_id)
          await kirim(t, satu(a.petugas_id), { jenis: "foto_ulang", judul: `Foto bukti perlu diulang: ${nama}`, isi: catatan, tautan: "/petugas" });
        return;
      case "selesai":
      case "selesai_terverifikasi": {
        if (dari === "selesai") return; // selesai → terverifikasi: warga sudah diberi tahu.
        if ((await bacaPengaturan(t)).notifPelaporSelesai)
          await kirim(t, pelapor(aduanId), {
            jenis: "aduan_selesai",
            judul: `Aduan Anda selesai diperbaiki: ${nama}`,
            isi: "Cek hasilnya dan beri tanggapan: sudah beres atau belum.",
            tautan: keWarga,
          });
        if (a.opd_id) await kirim(t, operator(a.opd_id), { jenis: "aduan_selesai", judul: `Bukti lolos, aduan selesai: ${nama}`, tautan: "/opd" });
        return;
      }
      case "dibuka_kembali":
        if (a.opd_id)
          await kirim(t, operator(a.opd_id), { jenis: "aduan_dibuka_kembali", judul: `Aduan dibuka kembali: ${nama}`, isi: catatan, tautan: "/opd" });
        return;
    }
  });
}

/** Aduan baru menunggu verifikasi (dipanggil `buatAduanBaru` setelah skor dihitung). */
export async function notifikasiAduanBaru(tx: Transaksi, aduanId: string): Promise<void> {
  await aman(tx, "aduan baru", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a) return;
    const { ambang } = await bacaPengaturan(t);
    const kritis = a.skor >= ambang.kritis;
    await kirim(t, adminDengan(kritis ? "laporanKritis" : "laporanBaru"), {
      jenis: kritis ? "laporan_kritis" : "laporan_baru",
      judul: `${kritis ? "Laporan Kritis" : "Laporan baru"}: ${a.kategori} (${a.kode})`,
      isi: `Skor prioritas ${a.skor}/100 · menunggu verifikasi.`,
      tautan: `/admin/laporan-masuk?id=${aduanId}`,
    });
  });
}

/** OPD mengajukan perpanjangan. */
export async function notifikasiPerpanjangan(tx: Transaksi, aduanId: string, tambahanHari: number, alasan: string): Promise<void> {
  await aman(tx, "perpanjangan", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a) return;
    await kirim(t, adminDengan("perpanjangan"), {
      jenis: "perpanjangan",
      judul: `Permintaan perpanjangan +${tarikHari(tambahanHari)}: ${a.kategori} (${a.kode})`,
      isi: `Alasan: ${alasan}`,
      tautan: "/admin/notifikasi",
    });
  });
}

const tarikHari = (n: number) => `${n} hari`;

export type HasilNotifTerjadwal = { lewatBatas: number; pengingat: number; ringkasan: number };

/**
 * Tahap cron: aduan lewat batas (admin & operator, sekali per aduan per tanggal target), pengingat ke
 * OPD & petugas N hari sebelum batas (Pengaturan › pengingat), dan ringkasan harian admin (sekali sehari, ≥ 07.00 WIB).
 */
export async function kirimNotifikasiTerjadwal(sekarang = new Date(), klien: Pick<typeof db, "execute" | "select"> = db): Promise<HasilNotifTerjadwal> {
  const atur = await bacaPengaturan(klien);
  const hariIni = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(sekarang);
  const jam = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(sekarang));
  const beku = sql.join(statusTanpaLewatBatas(atur.jamBerhentiSaatCek).map((s) => sql`${s}`), sql`, `);

  // Penanda unik per aduan + tanggal target: perpanjangan menggeser target, jadi pemberitahuan berikutnya tetap terkirim.
  const lewat = await klien.execute(sql`
    with l as (
      select a.id, a.kode, a.opd_id, a.target_selesai, k.nama as kategori,
             (${hariIni}::date - a.target_selesai)::int as hari,
             '/admin/aduan/' || a.id || '#' || a.target_selesai as penanda
      from aduan a join kategori k on k.id = a.kategori_id
      where a.target_selesai < ${hariIni}::date and a.status::text not in (${beku})
    ), penerima as (
      select l.*, p.id as penerima_id from l join (${adminDengan("lewatBatas")}) p on true
      union all
      select l.*, p.id from l join profil p on p.role = 'operator' and p.aktif and p.opd_id = l.opd_id
    )
    insert into notifikasi (penerima_id, jenis, judul, isi, tautan)
    select penerima_id, 'lewat_batas', 'Aduan melewati batas waktu: ' || kategori || ' (' || kode || ')',
           'Lewat ' || hari || ' hari dari target ' || to_char(target_selesai, 'DD-MM-YYYY') || '.', penanda
    from penerima x
    where not exists (select 1 from notifikasi n where n.penerima_id = x.penerima_id and n.jenis = 'lewat_batas' and n.tautan = x.penanda)
    returning id`);

  let pengingat: unknown[] = [];
  if (atur.pengingatHari > 0) {
    pengingat = await klien.execute(sql`
      with l as (
        select a.id, a.kode, a.opd_id, a.petugas_id, a.target_selesai, k.nama as kategori,
               '/opd#' || a.id || '@' || a.target_selesai as penanda
        from aduan a join kategori k on k.id = a.kategori_id
        where a.target_selesai >= ${hariIni}::date
          and a.target_selesai - ${atur.pengingatHari}::int <= ${hariIni}::date
          and a.status::text not in (${beku})
      ), penerima as (
        select l.*, p.id as penerima_id from l join profil p on p.role = 'operator' and p.aktif and p.opd_id = l.opd_id
        union all
        select l.*, l.petugas_id from l where l.petugas_id is not null
      )
      insert into notifikasi (penerima_id, jenis, judul, isi, tautan)
      select penerima_id, 'pengingat_batas', 'Batas waktu segera tiba: ' || kategori || ' (' || kode || ')',
             'Target selesai ' || to_char(target_selesai, 'DD-MM-YYYY') || '.', penanda
      from penerima x
      where not exists (select 1 from notifikasi n where n.penerima_id = x.penerima_id and n.jenis = 'pengingat_batas' and n.tautan = x.penanda)
      returning id`);
  }

  let ringkasan: unknown[] = [];
  if (jam >= 7) {
    ringkasan = await klien.execute(sql`
      with r as (
        select
          (select count(*)::int from aduan where (dibuat_pada at time zone 'Asia/Jakarta')::date = ${hariIni}::date - 1) as masuk,
          (select count(*)::int from riwayat_status where ke in ('selesai', 'selesai_terverifikasi')
             and (dibuat_pada at time zone 'Asia/Jakarta')::date = ${hariIni}::date - 1) as selesai,
          (select count(*)::int from aduan where status = 'menunggu_verifikasi') as menunggu
      )
      insert into notifikasi (penerima_id, jenis, judul, isi, tautan)
      select p.id, 'ringkasan_harian',
             'Ringkasan kemarin: ' || r.masuk || ' aduan masuk · ' || r.selesai || ' selesai',
             r.menunggu || ' laporan masih menunggu verifikasi.', '/admin#ringkasan-' || ${hariIni}
      from (${adminDengan("ringkasanHarian")}) p cross join r
      where not exists (select 1 from notifikasi n where n.penerima_id = p.id and n.jenis = 'ringkasan_harian'
                        and n.tautan = '/admin#ringkasan-' || ${hariIni})
      returning id`);
  }

  return { lewatBatas: lewat.length, pengingat: pengingat.length, ringkasan: ringkasan.length };
}
