import "server-only";
import { type SQL, and, desc, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifikasi, profil } from "@/db/schema";
import {
  KATEGORI_NOTIFIKASI,
  adalahKategori,
  aturanPref,
  jenisDalamKategori,
  kategoriNotifikasi,
  normalisasiPref,
  saringPrefMasukan,
} from "@/domain/notifikasi";
import { statusTanpaLewatBatas, type StatusAduan } from "@/domain/status";
import type { Role } from "@/lib/role";
import type { SesiPengguna } from "@/server/auth";
import type { Transaksi } from "@/server/dal/aduan";
import { bacaPengaturan } from "@/server/dal/pengaturan";

/*
 * Satu sumber notifikasi untuk semua role. Penulis: baris ditulis saat kejadian, di savepoint transaksi aksi
 * (`aman`), dengan `kategori` per role penerima dan saringan preferensi (`src/domain/notifikasi.ts`).
 * Pembaca: setiap baca/tandai dibatasi `penerima_id = sesi.id`. Badge semua role = `hitungBelumDibaca`.
 */

// ── Penulis ────────────────────────────────────────────────────────────

type Isi = { jenis: string; judul: string; isi?: string | null; tautan?: string | null; kunci?: string | null };

/** Syarat SQL preferensi untuk `jenis` pada kolom jsonb `kolom` (cermin `harusDikirim`). */
function syaratPref(peran: Role, jenis: string, kolom: SQL): SQL {
  const a = aturanPref(peran, jenis);
  if (!a) return sql`true`;
  return a.bawaan
    ? sql`coalesce(${kolom} -> ${a.kunci}::text, 'true'::jsonb) <> 'false'::jsonb`
    : sql`coalesce(${kolom} -> ${a.kunci}::text, 'false'::jsonb) = 'true'::jsonb`;
}

/**
 * Sisipkan satu notifikasi untuk setiap baris `penerima` (subquery yang mengembalikan kolom `id`) yang ber-role
 * `peran` dan tidak mematikan preferensinya. `kunci` (opsional) unik per penerima: sisipan ulang diabaikan.
 */
async function kirim(tx: Transaksi, peran: Role, penerima: SQL, n: Isi): Promise<void> {
  await tx.execute(sql`
    insert into notifikasi (penerima_id, jenis, kategori, judul, isi, tautan, kunci)
    select distinct p.id, ${n.jenis}, ${kategoriNotifikasi(peran, n.jenis)}, ${n.judul}, ${n.isi ?? null}, ${n.tautan ?? null}, ${n.kunci ?? null}
    from (${penerima}) p join profil pr on pr.id = p.id
    where pr.role = ${peran} and ${syaratPref(peran, n.jenis, sql`pr.pref_notifikasi`)}
    on conflict (penerima_id, kunci) where kunci is not null do nothing`);
}

/** Notifikasi tidak boleh menggagalkan aksi utama: dijalankan di savepoint, galat hanya dicatat (tanpa data pribadi). */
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

const admin = sql`select id from profil where role = 'admin' and aktif`;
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
          await kirim(t, "operator", operator(a.opd_id), {
            jenis: "aduan_disposisi",
            judul: `Aduan baru untuk OPD Anda: ${nama}`,
            isi: catatan,
            tautan: "/opd/tugas-masuk",
          });
        if (dari === "menunggu_verifikasi")
          await kirim(t, "warga", pelapor(aduanId), { jenis: "laporan_diteruskan", judul: `Laporan Anda diteruskan ke OPD: ${nama}`, tautan: keWarga });
        return;
      case "ditolak":
        await kirim(t, "warga", pelapor(aduanId), { jenis: "laporan_ditolak", judul: `Laporan Anda ditolak: ${nama}`, isi: catatan, tautan: keWarga });
        return;
      case "dikerjakan":
        if (a.petugas_id && dari === "didisposisikan")
          await kirim(t, "petugas", satu(a.petugas_id), { jenis: "tugas_baru", judul: `Tugas baru: ${nama}`, isi: catatan, tautan: "/petugas" });
        if (dari === "didisposisikan")
          await kirim(t, "warga", pelapor(aduanId), { jenis: "aduan_dikerjakan", judul: `Aduan Anda sedang dikerjakan: ${nama}`, tautan: keWarga });
        return;
      case "perlu_tinjau_bukti":
        await kirim(t, "admin", admin, {
          jenis: "bukti_ditinjau",
          judul: `Bukti perlu ditinjau: ${nama}`,
          isi: "AI ragu menilai foto petugas.",
          tautan: `/admin/verifikasi-bukti`,
        });
        return;
      case "foto_ulang":
        if (a.petugas_id)
          await kirim(t, "petugas", satu(a.petugas_id), { jenis: "foto_ulang", judul: `Foto bukti perlu diulang: ${nama}`, isi: catatan, tautan: "/petugas" });
        if (a.opd_id)
          await kirim(t, "operator", operator(a.opd_id), {
            jenis: "foto_ulang",
            judul: `Admin meminta foto ulang: ${nama}`,
            isi: catatan,
            tautan: "/opd/tindak-lanjut",
          });
        return;
      case "selesai":
      case "selesai_terverifikasi": {
        if (dari === "selesai") return; // selesai → terverifikasi: warga sudah diberi tahu.
        if ((await bacaPengaturan(t)).notifPelaporSelesai)
          await kirim(t, "warga", pelapor(aduanId), {
            jenis: "aduan_selesai",
            judul: `Aduan Anda selesai diperbaiki: ${nama}`,
            isi: "Cek hasilnya dan beri tanggapan: sudah beres atau belum.",
            tautan: `/warga/verifikasi?kode=${encodeURIComponent(a.kode)}`,
          });
        if (a.opd_id) await kirim(t, "operator", operator(a.opd_id), { jenis: "aduan_selesai", judul: `Bukti lolos, aduan selesai: ${nama}`, tautan: "/opd" });
        return;
      }
      case "dibuka_kembali":
        if (a.opd_id)
          await kirim(t, "operator", operator(a.opd_id), { jenis: "aduan_dibuka_kembali", judul: `Aduan dibuka kembali: ${nama}`, isi: catatan, tautan: "/opd" });
        return;
    }
  });
}

/** Aduan baru menunggu verifikasi (dipanggil `buatAduanBaru` setelah skor dihitung): admin + pelapor. */
export async function notifikasiAduanBaru(tx: Transaksi, aduanId: string): Promise<void> {
  await aman(tx, "aduan baru", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a) return;
    const { ambang } = await bacaPengaturan(t);
    const kritis = a.skor >= ambang.kritis;
    const nama = `${a.kategori} (${a.kode})`;
    await kirim(t, "admin", admin, {
      jenis: kritis ? "laporan_kritis" : "laporan_baru",
      judul: `${kritis ? "Laporan Kritis" : "Laporan baru"}: ${nama}`,
      isi: `Skor prioritas ${a.skor}/100 · menunggu verifikasi.`,
      tautan: `/admin/laporan-masuk?id=${aduanId}`,
    });
    await kirim(t, "warga", pelapor(aduanId), {
      jenis: "laporan_diterima",
      judul: `Laporan diterima dan menunggu verifikasi: ${nama}`,
      isi: "Admin kota akan memeriksa laporan Anda sebelum diteruskan ke dinas terkait.",
      tautan: `/warga/aduan/${aduanId}`,
    });
  });
}

/** Petugas baru ditunjuk tanpa perubahan status (`gantiPetugas`). */
export async function notifikasiTugasPetugas(tx: Transaksi, aduanId: string, petugasId: string): Promise<void> {
  await aman(tx, "ganti petugas", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a) return;
    await kirim(t, "petugas", satu(petugasId), { jenis: "tugas_baru", judul: `Tugas baru: ${a.kategori} (${a.kode})`, tautan: "/petugas" });
  });
}

/** OPD mengajukan perpanjangan (notifikasi aksi admin, tidak bisa dimatikan). */
export async function notifikasiPerpanjangan(tx: Transaksi, aduanId: string, tambahanHari: number, alasan: string): Promise<void> {
  await aman(tx, "perpanjangan", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a) return;
    await kirim(t, "admin", admin, {
      jenis: "perpanjangan",
      judul: `Permintaan perpanjangan +${tambahanHari} hari: ${a.kategori} (${a.kode})`,
      isi: `Alasan: ${alasan}`,
      tautan: "/admin/notifikasi",
    });
  });
}

export type HasilNotifTerjadwal = { lewatBatas: number; pengingat: number; ringkasan: number };

const prefP = (peran: Role, jenis: string) => syaratPref(peran, jenis, sql`p.pref_notifikasi`);

/**
 * Tahap cron: aduan lewat batas (admin & operator, sekali per aduan per tanggal target), pengingat ke
 * OPD & petugas N hari sebelum batas (Pengaturan › pengingat), dan ringkasan harian admin (sekali sehari, ≥ 07.00 WIB).
 * Kategori dan preferensi per role penerima sama dengan `kirim`.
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
      select l.*, p.id as penerima_id, ${kategoriNotifikasi("admin", "lewat_batas")}::text as kat from l
        join profil p on p.role = 'admin' and p.aktif and ${prefP("admin", "lewat_batas")}
      union all
      select l.*, p.id, ${kategoriNotifikasi("operator", "lewat_batas")}::text from l
        join profil p on p.role = 'operator' and p.aktif and p.opd_id = l.opd_id and ${prefP("operator", "lewat_batas")}
    )
    insert into notifikasi (penerima_id, jenis, kategori, judul, isi, tautan)
    select penerima_id, 'lewat_batas', kat, 'Aduan melewati batas waktu: ' || kategori || ' (' || kode || ')',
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
        select l.*, p.id as penerima_id, ${kategoriNotifikasi("operator", "pengingat_batas")}::text as kat from l
          join profil p on p.role = 'operator' and p.aktif and p.opd_id = l.opd_id and ${prefP("operator", "pengingat_batas")}
        union all
        select l.*, p.id, ${kategoriNotifikasi("petugas", "pengingat_batas")}::text from l
          join profil p on p.id = l.petugas_id and p.role = 'petugas' and ${prefP("petugas", "pengingat_batas")}
      )
      insert into notifikasi (penerima_id, jenis, kategori, judul, isi, tautan)
      select penerima_id, 'pengingat_batas', kat, 'Batas waktu segera tiba: ' || kategori || ' (' || kode || ')',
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
      insert into notifikasi (penerima_id, jenis, kategori, judul, isi, tautan)
      select p.id, 'ringkasan_harian', ${kategoriNotifikasi("admin", "ringkasan_harian")},
             'Ringkasan kemarin: ' || r.masuk || ' aduan masuk · ' || r.selesai || ' selesai',
             r.menunggu || ' laporan masih menunggu verifikasi.', '/admin#ringkasan-' || ${hariIni}
      from profil p cross join r
      where p.role = 'admin' and p.aktif and ${prefP("admin", "ringkasan_harian")}
        and not exists (select 1 from notifikasi n where n.penerima_id = p.id and n.jenis = 'ringkasan_harian'
                        and n.tautan = '/admin#ringkasan-' || ${hariIni})
      returning id`);
  }

  return { lewatBatas: lewat.length, pengingat: pengingat.length, ringkasan: ringkasan.length };
}

// ── Pembaca ────────────────────────────────────────────────────────────

export type ItemNotifikasi = {
  id: string;
  jenis: string;
  /** Kategori (tab) per role; baris lama tanpa kolom ini dipetakan dari `jenis`. */
  kategori: string;
  judul: string;
  isi: string | null;
  tautan: string | null;
  dibaca: boolean;
  /** ISO 8601. */
  dibuatPada: string;
};

export type OpsiListNotifikasi = {
  tab: "semua" | "belum_dibaca";
  kategori?: string;
  /** Mulai 1. */
  halaman: number;
  /** 1–100. */
  ukuran: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Saringan kategori; baris lama (`kategori` null) dicocokkan lewat `jenis`. Kategori asing → tidak ada baris. */
function saringKategori(peran: Role, kategori: string): SQL | undefined {
  if (!adalahKategori(peran, kategori)) return sql`false`;
  const jenis = jenisDalamKategori(peran, kategori);
  const lama: SQL[] = [];
  if (jenis.length) lama.push(inArray(notifikasi.jenis, jenis));
  // Jenis tak dikenal jatuh ke kategori pertama (sama dengan `kategoriNotifikasi`).
  if (KATEGORI_NOTIFIKASI[peran][0] === kategori) {
    const dikenal = KATEGORI_NOTIFIKASI[peran].flatMap((k) => jenisDalamKategori(peran, k as never));
    lama.push(dikenal.length ? notInArray(notifikasi.jenis, dikenal) : sql`true`);
  }
  return or(eq(notifikasi.kategori, kategori), lama.length ? and(isNull(notifikasi.kategori), or(...lama)) : undefined);
}

function saringan(sesi: SesiPengguna, o: { tab?: OpsiListNotifikasi["tab"]; kategori?: string }): SQL | undefined {
  return and(
    eq(notifikasi.penerimaId, sesi.id),
    o.tab === "belum_dibaca" ? eq(notifikasi.dibaca, false) : undefined,
    o.kategori ? saringKategori(sesi.role, o.kategori) : undefined,
  );
}

/** Daftar notifikasi milik sesi (terbaru dulu), paginasi di SQL. `total` = jumlah baris yang cocok saringan. */
export async function listNotifikasi(sesi: SesiPengguna, o: OpsiListNotifikasi): Promise<{ item: ItemNotifikasi[]; total: number }> {
  const ukuran = Math.min(100, Math.max(1, Math.trunc(o.ukuran) || 1));
  const halaman = Math.max(1, Math.trunc(o.halaman) || 1);
  const where = saringan(sesi, o);
  const [baris, [jumlah]] = await Promise.all([
    db
      .select({
        id: notifikasi.id,
        jenis: notifikasi.jenis,
        kategori: notifikasi.kategori,
        judul: notifikasi.judul,
        isi: notifikasi.isi,
        tautan: notifikasi.tautan,
        dibaca: notifikasi.dibaca,
        dibuatPada: notifikasi.dibuatPada,
      })
      .from(notifikasi)
      .where(where)
      .orderBy(desc(notifikasi.dibuatPada), desc(notifikasi.id))
      .limit(ukuran)
      .offset((halaman - 1) * ukuran),
    db.select({ n: sql<number>`count(*)::int` }).from(notifikasi).where(where),
  ]);
  return {
    item: baris.map((b) => ({
      ...b,
      kategori: b.kategori ?? kategoriNotifikasi(sesi.role, b.jenis),
      dibuatPada: new Date(b.dibuatPada).toISOString(),
    })),
    total: Number(jumlah?.n ?? 0),
  };
}

/** Subquery jumlah belum dibaca milik `penerimaId`, untuk digabung ke query ringkas badge (satu sumber dengan `hitungBelumDibaca`). */
export const sqlBelumDibaca = (penerimaId: string): SQL =>
  sql`(select count(*)::int from notifikasi where penerima_id = ${penerimaId}::uuid and not dibaca)`;

/** Angka badge lonceng untuk semua role. */
export async function hitungBelumDibaca(sesi: SesiPengguna): Promise<number> {
  const [r] = await db.execute<{ n: number }>(sql`select ${sqlBelumDibaca(sesi.id)} as n`);
  return Number(r?.n ?? 0);
}

/** Tandai satu notifikasi milik sesi dibaca. `false` (tanpa perubahan) bila bukan miliknya, tidak ada, atau id tidak sah. */
export async function tandaiDibaca(sesi: SesiPengguna, id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const r = await db
    .update(notifikasi)
    .set({ dibaca: true })
    .where(and(eq(notifikasi.id, id), eq(notifikasi.penerimaId, sesi.id)))
    .returning({ id: notifikasi.id });
  return r.length > 0;
}

/** Tandai semua (atau satu kategori) notifikasi milik sesi dibaca; mengembalikan jumlah baris yang berubah. */
export async function tandaiSemuaDibaca(sesi: SesiPengguna, kategori?: string): Promise<number> {
  const r = await db
    .update(notifikasi)
    .set({ dibaca: true })
    .where(and(saringan(sesi, { tab: "belum_dibaca", kategori })))
    .returning({ id: notifikasi.id });
  return r.length;
}

/** Preferensi notifikasi lengkap untuk role sesi (bawaan + tersimpan; kunci wajib selalu `true`). */
export async function bacaPrefNotifikasi(sesi: SesiPengguna): Promise<Record<string, boolean>> {
  const [p] = await db.select({ pref: profil.prefNotifikasi }).from(profil).where(eq(profil.id, sesi.id)).limit(1);
  return normalisasiPref(sesi.role, p?.pref ?? null);
}

/**
 * Simpan preferensi role sesi. Hanya kunci role yang bernilai boolean disimpan (kunci wajib diabaikan), digabung
 * ke jsonb tersimpan sehingga kunci lain (mis. saluran admin) tetap ada.
 */
export async function simpanPrefNotifikasi(sesi: SesiPengguna, masukan: Record<string, boolean>): Promise<Record<string, boolean>> {
  const baru = saringPrefMasukan(sesi.role, masukan);
  const [p] = await db
    .update(profil)
    .set({
      prefNotifikasi: sql`(case when jsonb_typeof(${profil.prefNotifikasi}) = 'object' then ${profil.prefNotifikasi} else '{}'::jsonb end) || ${JSON.stringify(baru)}::jsonb`,
    })
    .where(eq(profil.id, sesi.id))
    .returning({ pref: profil.prefNotifikasi });
  return normalisasiPref(sesi.role, p?.pref ?? null);
}
