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
import type { StatusAduan } from "@/domain/status";
import { sqlStatusTanpaSisa } from "@/server/dal/batas-waktu";
import type { Role } from "@/lib/role";
import type { SesiPengguna } from "@/server/auth";
import type { Transaksi } from "@/server/dal/aduan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { STATUS_BISA_DINILAI, batasTanggapanSql, selesaiPadaSql } from "@/server/dal/tanggapan";

/*
 * Satu sumber notifikasi untuk semua role. Penulis: baris ditulis saat kejadian, di savepoint transaksi aksi
 * (`aman`), dengan `kategori` per role penerima dan saringan preferensi (`src/domain/notifikasi.ts`).
 * Penerima: jalur kejadian (aksi) menulis ke pihak yang terkait aduan tanpa memeriksa `aktif`, jadi warga yang
 * ditangguhkan tetap menerima notifikasinya dan melihatnya setelah dipulihkan; jalur cron (terjadwal) hanya ke akun aktif.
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
    // Pesan galat Drizzle memuat parameter query (bisa berisi catatan/alasan): yang dicatat hanya nama + kode SQLSTATE.
    const kode = (e as { cause?: { code?: string }; code?: string })?.cause?.code ?? (e as { code?: string })?.code;
    console.error(`[notifikasi] ${nama} gagal: ${e instanceof Error ? e.name : typeof e}${kode ? ` (${kode})` : ""}`);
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
/** Pemilik tiap laporan di `ids` (satu baris per pemilik; `kirim` men-distinct-kan). */
const pemilikLaporan = (ids: string[]) =>
  sql`select l.pelapor_id as id from laporan l where l.id in (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)}) and l.pelapor_id is not null`;
const operator = (opdId: string) => sql`select id from profil where role = 'operator' and aktif and opd_id = ${opdId}::uuid`;
const satu = (id: string) => sql`select ${id}::uuid as id`;

/**
 * Admin memindahkan disposisi sebelum OPD menerima tugas: kabari operator OPD lama (tugas ditarik).
 * OPD baru dikabari lewat `notifikasiStatusAduan` (didisposisikan -> didisposisikan).
 */
export async function notifikasiDisposisiDipindah(tx: Transaksi, aduanId: string, opdLamaId: string, alasan: string): Promise<void> {
  await aman(tx, "disposisi dipindah", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a) return;
    await kirim(t, "operator", operator(opdLamaId), {
      jenis: "disposisi_dipindah",
      judul: `Aduan dipindahkan admin ke OPD lain: ${a.kategori} (${a.kode})`,
      isi: `Alasan admin: ${alasan}`,
      tautan: "/opd/tugas-masuk",
    });
  });
}

/** Tujuan notifikasi petugas: halaman detail tugas aduan itu (bukan beranda). */
const kePetugas = (aduanId: string) => `/petugas/aduan/${aduanId}`;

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
      case "menunggu_verifikasi":
        // Operator mengembalikan disposisi ke admin (satu-satunya jalan didisposisikan → menunggu_verifikasi): admin harus memverifikasi ulang.
        if (dari === "didisposisikan")
          await kirim(t, "admin", admin, {
            jenis: "aduan_dikembalikan",
            judul: `OPD mengembalikan aduan: ${nama}`,
            isi: catatan?.trim() ? `Alasan OPD: ${catatan.trim()}` : "OPD mengembalikan disposisi; aduan menunggu verifikasi ulang.",
            tautan: `/admin/laporan-masuk?id=${aduanId}`,
          });
        return;
      case "ditolak":
        await kirim(t, "warga", pelapor(aduanId), { jenis: "laporan_ditolak", judul: `Laporan Anda ditolak: ${nama}`, isi: catatan, tautan: keWarga });
        return;
      case "dikerjakan":
        if (a.petugas_id && dari === "didisposisikan")
          await kirim(t, "petugas", satu(a.petugas_id), { jenis: "tugas_baru", judul: `Tugas baru: ${nama}`, isi: catatan, tautan: kePetugas(aduanId) });
        if (dari === "didisposisikan")
          await kirim(t, "warga", pelapor(aduanId), { jenis: "aduan_dikerjakan", judul: `Aduan Anda sedang dikerjakan: ${nama}`, tautan: keWarga });
        return;
      case "perlu_tinjau_bukti":
        if (a.petugas_id)
          await kirim(t, "petugas", satu(a.petugas_id), {
            jenis: "bukti_ditinjau",
            judul: `Bukti Anda sedang ditinjau admin: ${nama}`,
            isi: "Admin memeriksa foto bukti Anda. Anda akan diberi tahu hasilnya.",
            tautan: kePetugas(aduanId),
          });
        await kirim(t, "admin", admin, {
          jenis: "bukti_ditinjau",
          judul: `Bukti perlu ditinjau: ${nama}`,
          isi: "AI ragu menilai foto petugas.",
          tautan: `/admin/verifikasi-bukti`,
        });
        return;
      case "foto_ulang":
        if (a.petugas_id)
          await kirim(t, "petugas", satu(a.petugas_id), { jenis: "foto_ulang", judul: `Foto bukti perlu diulang: ${nama}`, isi: catatan, tautan: kePetugas(aduanId) });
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
        if (a.opd_id) await kirim(t, "operator", operator(a.opd_id), { jenis: "aduan_selesai", judul: `Bukti lolos, aduan selesai: ${nama}`, tautan: `/opd/tugas/${aduanId}` });
        if (a.petugas_id)
          await kirim(t, "petugas", satu(a.petugas_id), { jenis: "aduan_selesai", judul: `Bukti Anda lolos, aduan selesai: ${nama}`, tautan: kePetugas(aduanId) });
        return;
      }
      case "dibuka_kembali":
        if (a.opd_id)
          await kirim(t, "operator", operator(a.opd_id), { jenis: "aduan_dibuka_kembali", judul: `Aduan dibuka kembali: ${nama}`, isi: catatan, tautan: `/opd/tugas/${aduanId}` });
        return;
    }
  });
}

/**
 * Aduan baru menunggu verifikasi (dipanggil `buatAduanBaru` setelah skor dihitung): admin + pelapor. Bila aduan ini
 * laporan ulang, admin tetap mendapat satu notifikasi (judulnya menandai laporan ulang) dan operator OPD aduan asal satu.
 */
export async function notifikasiAduanBaru(tx: Transaksi, aduanId: string): Promise<void> {
  await aman(tx, "aduan baru", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a) return;
    const { ambang } = await bacaPengaturan(t);
    const kritis = a.skor >= ambang.kritis;
    const nama = `${a.kategori} (${a.kode})`;
    const [asal] = await t.execute<{ id: string; kode: string; opd_id: string | null }>(
      sql`select x.id, x.kode, x.opd_id from aduan a join aduan x on x.id = a.aduan_asal_id where a.id = ${aduanId}::uuid`,
    );
    await kirim(t, "admin", admin, {
      jenis: kritis ? "laporan_kritis" : "laporan_baru",
      judul: `${asal ? "Laporan ulang" : kritis ? "Laporan Kritis" : "Laporan baru"}: ${nama}`,
      isi: `Skor prioritas ${a.skor}/100 · menunggu verifikasi${asal ? ` · laporan ulang dari ${asal.kode}` : ""}.`,
      tautan: `/admin/laporan-masuk?id=${aduanId}`,
    });
    if (asal?.opd_id)
      await kirim(t, "operator", operator(asal.opd_id), {
        jenis: "laporan_ulang",
        judul: `Laporan ulang atas aduan Anda: ${nama} · aduan asal (${asal.kode})`,
        isi: "Warga melaporkan masalah yang sama setelah aduan ditandai selesai.",
        tautan: `/opd/tugas/${asal.id}`,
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
    await kirim(t, "petugas", satu(petugasId), { jenis: "tugas_baru", judul: `Tugas baru: ${a.kategori} (${a.kode})`, tautan: kePetugas(aduanId) });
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

/** Admin memutuskan perpanjangan: operator OPD aduan itu diberi tahu (setuju atau tolak). */
export async function notifikasiKeputusanPerpanjangan(
  tx: Transaksi,
  aduanId: string,
  setujui: boolean,
  tambahanHari: number,
  catatan?: string | null,
): Promise<void> {
  await aman(tx, "keputusan perpanjangan", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a?.opd_id) return;
    await kirim(t, "operator", operator(a.opd_id), {
      jenis: "keputusan_perpanjangan",
      judul: `Perpanjangan +${tambahanHari} hari ${setujui ? "disetujui" : "ditolak"}: ${a.kategori} (${a.kode})`,
      isi: catatan?.trim() || null,
      tautan: `/opd/tugas/${aduanId}`,
    });
  });
}

const LABEL_KENDALA: Record<string, string> = {
  menunggu_material: "menunggu material",
  cuaca: "cuaca",
  koordinasi_dinas: "koordinasi dinas",
  lainnya: "lainnya",
};

/** Petugas melapor kendala: operator OPD. Isi catatan petugas tidak disalin (bisa memuat data pribadi). */
export async function notifikasiKendala(tx: Transaksi, aduanId: string, alasan: string): Promise<void> {
  await aman(tx, "kendala", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a?.opd_id) return;
    await kirim(t, "operator", operator(a.opd_id), {
      jenis: "kendala",
      judul: `Petugas melaporkan kendala: ${a.kategori} (${a.kode})`,
      isi: `Alasan: ${LABEL_KENDALA[alasan] ?? "lainnya"}.`,
      tautan: "/opd/tindak-lanjut",
    });
  });
}

/** Operator menandai kendala ditindaklanjuti: petugas pelapor kendala itu. */
export async function notifikasiTindakLanjutKendala(tx: Transaksi, aduanId: string, petugasId: string): Promise<void> {
  await aman(tx, "tindak lanjut kendala", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a) return;
    await kirim(t, "petugas", satu(petugasId), {
      jenis: "tindak_lanjut_kendala",
      judul: `Kendala Anda ditindaklanjuti operator: ${a.kategori} (${a.kode})`,
      tautan: kePetugas(aduanId),
    });
  });
}

/** Laporan-laporan yang dipindah ke aduan `tujuanId` (penggabungan admin): pemilik tiap laporan, satu notifikasi. */
export async function notifikasiLaporanDigabung(tx: Transaksi, laporanIds: string[], tujuanId: string): Promise<void> {
  if (laporanIds.length === 0) return;
  await aman(tx, "laporan digabung", async (t) => {
    const a = await infoAduan(t, tujuanId);
    if (!a) return;
    await kirim(t, "warga", pemilikLaporan(laporanIds), {
      jenis: "laporan_digabung",
      judul: `Laporan Anda digabung dengan aduan yang sama: ${a.kategori} (${a.kode})`,
      isi: "Laporan Anda tetap dihitung sebagai dukungan pada aduan ini.",
      tautan: `/warga/aduan/${tujuanId}`,
    });
  });
}

/** Laporan ditolak sebelum menjadi aduan (AI): pemilik laporan itu saja. */
export async function notifikasiLaporanDitolak(tx: Transaksi, laporanId: string, alasan: string | null): Promise<void> {
  await aman(tx, "laporan ditolak", async (t) => {
    const [l] = await t.execute<{ kode: string }>(sql`select kode from laporan where id = ${laporanId}::uuid`);
    if (!l) return;
    await kirim(t, "warga", pemilikLaporan([laporanId]), {
      jenis: "laporan_ditolak",
      judul: `Laporan Anda ditolak: ${l.kode}`,
      isi: alasan,
      tautan: "/warga/laporanku",
    });
  });
}

/**
 * Warga menilai perbaikan: operator OPD dan petugas aduan itu. `tanpaOperator`: operator sudah diberi tahu lewat
 * notifikasi laporan ulang (penilaian "belum beres" yang membuat aduan baru), jadi tidak dobel.
 */
export async function notifikasiPenilaian(
  tx: Transaksi,
  aduanId: string,
  nilai: "beres" | "belum_beres",
  tanpaOperator = false,
): Promise<void> {
  await aman(tx, "penilaian", async (t) => {
    const a = await infoAduan(t, aduanId);
    if (!a) return;
    const judul = `Warga menilai perbaikan ${nilai === "beres" ? "sudah beres" : "belum beres"}: ${a.kategori} (${a.kode})`;
    // Penilaian "belum beres" selalu membuka laporan ulang; jelaskan agar tidak terbaca sebagai tugas tuntas.
    const isi =
      nilai === "belum_beres"
        ? "Warga mengirim laporan ulang. Admin akan memverifikasinya sebelum menjadi tugas baru."
        : null;
    if (a.opd_id && !tanpaOperator)
      await kirim(t, "operator", operator(a.opd_id), { jenis: "tanggapan", judul, isi, tautan: `/opd/tugas/${aduanId}` });
    if (a.petugas_id) await kirim(t, "petugas", satu(a.petugas_id), { jenis: "tanggapan", judul, isi, tautan: kePetugas(aduanId) });
  });
}

/** Akun ditangguhkan/dinonaktifkan atau dipulihkan: yang bersangkutan (warga, operator, atau petugas). Wajib: tidak ada kategori/preferensi yang bisa mematikannya (`notifikasiAkun`). */
export async function notifikasiAkun(tx: Transaksi, profilId: string, peran: Role, aktif: boolean, alasan?: string): Promise<void> {
  await aman(tx, "akun", async (t) => {
    const warga = peran === "warga";
    await kirim(t, peran, satu(profilId), {
      jenis: aktif ? "akun_dipulihkan" : warga ? "akun_ditangguhkan" : "akun_dinonaktifkan",
      judul: aktif ? "Akun Anda dipulihkan" : warga ? "Akun Anda ditangguhkan" : "Akun Anda dinonaktifkan",
      isi: alasan ? `Alasan dari admin: ${alasan}` : null,
      tautan: warga ? "/warga/profil" : peran === "operator" ? "/opd/profil" : "/petugas/profil",
    });
  });
}

export type HasilNotifTerjadwal = { lewatBatas: number; pengingat: number; ringkasan: number; masaPenilaian: number };

const prefP = (peran: Role, jenis: string) => syaratPref(peran, jenis, sql`p.pref_notifikasi`);

/** Sisipan massal idempoten: urutan baris tetap (hindari deadlock dua cron serempak) dan `kunci` unik per penerima. */
const sisipTerjadwal = (kolom: SQL) => sql`
  insert into notifikasi (penerima_id, jenis, kategori, judul, isi, tautan, kunci)
  ${kolom}
  on conflict (penerima_id, kunci) where kunci is not null do nothing
  returning id`;

/**
 * Tahap cron, semuanya idempoten lewat `kunci` (`unique (penerima_id, kunci)` + `on conflict do nothing`), jadi dua
 * cron serempak atau berulang tidak membuat notifikasi ganda:
 * - lewat batas (admin & operator): `lewat_batas:<aduan>:<tanggal target>`; perpanjangan menggeser target, jadi target baru diberi tahu lagi.
 * - pengingat N hari sebelum batas (operator & petugas; Pengaturan › pengingat): `pengingat_batas:<aduan>:<tanggal target>`.
 * - ringkasan harian admin (≥ 07.00 WIB): `ringkasan:<tanggal Jakarta>`, menghitung aduan berbeda.
 * - masa penilaian tinggal ≤ 3 hari: pelapor yang belum menilai (aturan jendela `src/server/dal/tanggapan.ts`): `masa_penilaian:<aduan>`.
 * Kategori, tautan sesuai role, dan preferensi per role penerima sama dengan `kirim`.
 */
export async function kirimNotifikasiTerjadwal(sekarang = new Date(), klien: Pick<typeof db, "execute" | "select"> = db): Promise<HasilNotifTerjadwal> {
  const atur = await bacaPengaturan(klien);
  const hariIni = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(sekarang);
  const jam = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(sekarang));
  const beku = sqlStatusTanpaSisa(atur.jamBerhentiSaatCek);

  const lewat = await klien.execute(
    sisipTerjadwal(sql`
    with l as (
      select a.id, a.kode, a.opd_id, a.target_selesai, k.nama as kategori,
             (${hariIni}::date - a.target_selesai)::int as hari
      from aduan a join kategori k on k.id = a.kategori_id
      where a.target_selesai < ${hariIni}::date and a.status::text not in (${beku})
    ), penerima as (
      select l.*, p.id as penerima_id, ${kategoriNotifikasi("admin", "lewat_batas")}::text as kat, '/admin/aduan/' || l.id as tautan from l
        join profil p on p.role = 'admin' and p.aktif and ${prefP("admin", "lewat_batas")}
      union all
      select l.*, p.id, ${kategoriNotifikasi("operator", "lewat_batas")}::text, '/opd/tugas/' || l.id from l
        join profil p on p.role = 'operator' and p.aktif and p.opd_id = l.opd_id and ${prefP("operator", "lewat_batas")}
    )
    select penerima_id, 'lewat_batas', kat, 'Aduan melewati batas waktu: ' || kategori || ' (' || kode || ')',
           'Lewat ' || hari || ' hari dari target ' || to_char(target_selesai, 'DD-MM-YYYY') || '.', tautan,
           'lewat_batas:' || id || ':' || target_selesai
    from penerima x order by penerima_id, id`),
  );

  let pengingat: unknown[] = [];
  if (atur.pengingatHari > 0) {
    pengingat = await klien.execute(
      sisipTerjadwal(sql`
      with l as (
        select a.id, a.kode, a.opd_id, a.petugas_id, a.target_selesai, k.nama as kategori
        from aduan a join kategori k on k.id = a.kategori_id
        where a.target_selesai >= ${hariIni}::date
          and a.target_selesai - ${atur.pengingatHari}::int <= ${hariIni}::date
          and a.status::text not in (${beku})
      ), penerima as (
        select l.*, p.id as penerima_id, ${kategoriNotifikasi("operator", "pengingat_batas")}::text as kat, '/opd/tugas/' || l.id as tautan from l
          join profil p on p.role = 'operator' and p.aktif and p.opd_id = l.opd_id and ${prefP("operator", "pengingat_batas")}
        union all
        select l.*, p.id, ${kategoriNotifikasi("petugas", "pengingat_batas")}::text, '/petugas/aduan/' || l.id from l
          join profil p on p.id = l.petugas_id and p.role = 'petugas' and p.aktif and ${prefP("petugas", "pengingat_batas")}
      )
      select penerima_id, 'pengingat_batas', kat, 'Batas waktu segera tiba: ' || kategori || ' (' || kode || ')',
             'Target selesai ' || to_char(target_selesai, 'DD-MM-YYYY') || '.', tautan,
             'pengingat_batas:' || id || ':' || target_selesai
      from penerima x order by penerima_id, id`),
    );
  }

  let ringkasan: unknown[] = [];
  if (jam >= 7) {
    ringkasan = await klien.execute(
      sisipTerjadwal(sql`
      with r as (
        select
          (select count(distinct id)::int from aduan where (dibuat_pada at time zone 'Asia/Jakarta')::date = ${hariIni}::date - 1) as masuk,
          (select count(distinct aduan_id)::int from riwayat_status where ke in ('selesai', 'selesai_terverifikasi')
             and (dibuat_pada at time zone 'Asia/Jakarta')::date = ${hariIni}::date - 1) as selesai,
          (select count(*)::int from aduan where status = 'menunggu_verifikasi') as menunggu
      )
      select p.id, 'ringkasan_harian', ${kategoriNotifikasi("admin", "ringkasan_harian")}::text,
             'Ringkasan kemarin: ' || r.masuk || ' aduan masuk · ' || r.selesai || ' selesai',
             r.menunggu || ' laporan masih menunggu verifikasi.', '/admin', 'ringkasan:' || ${hariIni}::text
      from profil p cross join r
      where p.role = 'admin' and p.aktif and ${prefP("admin", "ringkasan_harian")}
      order by p.id`),
    );
  }

  // Jendela penilaian = aturan tunggal `tanggapan.ts`, dengan jam `sekarang`: masih dalam masa, sisa ≤ 3 hari, pelapor belum menilai.
  const selesaiPada = selesaiPadaSql(sql`a.id`);
  const batas = batasTanggapanSql(selesaiPada, atur.masaTanggapanHari);
  const dinilai = sql.join(STATUS_BISA_DINILAI.map((s) => sql`${s}`), sql`, `);
  const tkini = sql`${sekarang.toISOString()}::timestamptz`; // jam yang sama dengan `sekarang` (bisa disuntik), bukan now() DB
  const masaPenilaian = await klien.execute(
    sisipTerjadwal(sql`
    with x as (
      select a.id, a.kode, k.nama as kategori, ${batas} as batas
      from aduan a join kategori k on k.id = a.kategori_id
      where a.status::text in (${dinilai})
        and ${tkini} <= ${batas} and ${batas} - ${tkini} <= interval '3 days'
    )
    select p.id, 'masa_penilaian', ${kategoriNotifikasi("warga", "masa_penilaian")}::text,
           'Masa penilaian segera berakhir: ' || x.kategori || ' (' || x.kode || ')',
           'Beri tanggapan sebelum ' || to_char(x.batas at time zone 'Asia/Jakarta', 'DD-MM-YYYY') || ': sudah beres atau belum.',
           '/warga/verifikasi?kode=' || x.kode, 'masa_penilaian:' || x.id
    from x
    join lateral (select distinct l.pelapor_id as id from laporan l where l.aduan_id = x.id and l.pelapor_id is not null) w on true
    join profil p on p.id = w.id and p.role = 'warga' and p.aktif and ${prefP("warga", "masa_penilaian")}
    where not exists (select 1 from tanggapan t where t.aduan_id = x.id and t.warga_id = p.id)
    order by p.id, x.id`),
  );

  return { lewatBatas: lewat.length, pengingat: pengingat.length, ringkasan: ringkasan.length, masaPenilaian: masaPenilaian.length };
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
  return simpanPrefNotifikasiTx(db, sesi, masukan);
}

/** Inti `simpanPrefNotifikasi` untuk dipakai di dalam transaksi pemanggil (mis. admin, yang juga mencatat riwayat pengaturan). */
export async function simpanPrefNotifikasiTx(
  klien: Pick<typeof db, "update">,
  sesi: SesiPengguna,
  masukan: Record<string, boolean>,
): Promise<Record<string, boolean>> {
  const baru = saringPrefMasukan(sesi.role, masukan);
  const [p] = await klien
    .update(profil)
    .set({
      prefNotifikasi: sql`(case when jsonb_typeof(${profil.prefNotifikasi}) = 'object' then ${profil.prefNotifikasi} else '{}'::jsonb end) || ${JSON.stringify(baru)}::jsonb`,
    })
    .where(eq(profil.id, sesi.id))
    .returning({ pref: profil.prefNotifikasi });
  return normalisasiPref(sesi.role, p?.pref ?? null);
}
