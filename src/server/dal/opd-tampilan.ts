import "server-only";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { aduan, bukti, kecamatan, opd, perpanjangan, profil } from "@/db/schema";
import { hasilBuktiSchema, type HasilBukti } from "@/server/ai/bandingkan-bukti";
import type { SesiPengguna } from "@/server/auth";
import type { CekBukti } from "@/server/bukti/periksa";
import { AksesDitolakError } from "@/server/dal/aduan";
import { pathFotoSebelumAduan } from "@/server/dal/bukti";
import {
  bacaPrefNotifikasi,
  listNotifikasi,
  simpanPrefNotifikasi,
  sqlBelumDibaca,
  tandaiDibaca,
  tandaiSemuaDibaca,
} from "@/server/dal/notifikasi";
import { type BucketFoto, urlFoto, urlFotoLaporan } from "@/server/foto";

/*
 * Pembaca tampilan untuk halaman Operator OPD. Semua query dibatasi ke `sesi.opdId` (fail-closed).
 */

function opdSesi(sesi: SesiPengguna): string {
  if (sesi.role !== "operator" || !sesi.opdId) throw new AksesDitolakError();
  return sesi.opdId;
}

export type ShellOperator = {
  opd: { nama: string; singkatan: string };
  badge: { tugasMasuk: number; tugasAktif: number; tindakLanjut: number };
  jumlahNotifikasi: number;
};

/** Identitas OPD + angka badge sidebar (antrean) dan lonceng (belum dibaca) dalam satu query ringan. */
export async function ringkasShellOperator(sesi: SesiPengguna): Promise<ShellOperator> {
  const opdId = opdSesi(sesi);
  const [r] = await db.execute<{
    nama: string | null;
    singkatan: string | null;
    masuk: number;
    aktif: number;
    foto: number;
    notif: number;
  }>(sql`
    select o.nama, o.singkatan,
      (select count(*)::int from aduan a where a.opd_id = o.id and a.status = 'didisposisikan') as masuk,
      (select count(*)::int from aduan a where a.opd_id = o.id and a.status in ('dikerjakan', 'foto_ulang', 'dibuka_kembali')) as aktif,
      (select count(*)::int from aduan a where a.opd_id = o.id and a.status = 'foto_ulang') as foto,
      ${sqlBelumDibaca(sesi.id)} as notif
    from opd o where o.id = ${opdId}::uuid`);
  return {
    opd: { nama: r?.nama ?? "OPD", singkatan: r?.singkatan ?? "OPD" },
    badge: { tugasMasuk: Number(r?.masuk ?? 0), tugasAktif: Number(r?.aktif ?? 0), tindakLanjut: Number(r?.foto ?? 0) },
    // Lonceng = notifikasi belum dibaca saja (`hitungBelumDibaca`); antrean tampil di badge sidebar.
    jumlahNotifikasi: Number(r?.notif ?? 0),
  };
}

export type InfoTampilanAduan = {
  fotoUrl: string | null;
  kecamatanNama: string | null;
  jenisKerusakan: string | null;
  mulaiDikerjakanPada: string | null;
  jenisUlang: "belum_beres" | "otomatis" | null;
  /** Aduan hasil laporan ulang (aduan_asal_id terisi). */
  laporanUlang: boolean;
};

const LABEL_JENIS: Record<string, string> = {
  lubang: "Jalan berlubang",
  jalan_berlubang: "Jalan berlubang",
  lubang_jalan: "Jalan berlubang",
  amblas: "Jalan amblas",
  jalan_amblas: "Jalan amblas",
  jalan_retak: "Jalan retak",
  retak: "Jalan retak",
  saluran_tersumbat: "Saluran air tersumbat",
  drainase_meluap: "Drainase meluap",
  penutup_hilang: "Penutup gorong-gorong hilang",
  ubin_rusak: "Trotoar rusak",
  trotoar_rusak: "Trotoar rusak",
  trotoar_retak: "Trotoar retak",
  lampu_mati: "Lampu PJU mati",
  pju_mati: "Lampu PJU mati",
  marka_pudar: "Marka jalan pudar",
  rambu_rusak: "Rambu lalu lintas rusak",
  pohon_patah: "Dahan pohon patah",
  halte_rusak: "Halte rusak",
};

function rapikanJenis(mentah: string | null | undefined): string | null {
  const s = mentah?.trim();
  if (!s || s.toLowerCase() === "lainnya") return null;
  const k = s.toLowerCase();
  if (LABEL_JENIS[k]) return LABEL_JENIS[k];
  const teks = s.replace(/_/g, " ");
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

/** Foto laporan utama (signed URL), kecamatan, jenis kerusakan AI, & penanda pengerjaan untuk daftar tugas OPD. */
export async function infoTampilanAduan(
  sesi: SesiPengguna,
  ids: string[],
  deps: { urlFoto?: typeof urlFotoLaporan } = {},
): Promise<Record<string, InfoTampilanAduan>> {
  const opdId = opdSesi(sesi);
  const unik = [...new Set(ids)];
  if (unik.length === 0) return {};
  const baris = await db
    .select({
      id: aduan.id,
      kecamatanNama: kecamatan.nama,
      mulaiDikerjakanPada: aduan.mulaiDikerjakanPada,
      jenisUlang: aduan.jenisUlang,
      laporanUlang: sql<boolean>`${aduan.aduanAsalId} is not null`,
      fotoPath: sql<string | null>`(
        select l.foto_path from laporan l where l.aduan_id = "aduan"."id"
        order by (l.peran = 'utama') desc, l.dibuat_pada asc limit 1)`,
      jenisKerusakan: sql<string | null>`coalesce((
        select coalesce(l.hasil_ai ->> 'jenisKerusakan', l.hasil_ai ->> 'jenis_kerusakan')
        from laporan l where l.aduan_id = "aduan"."id"
        order by (l.peran = 'utama') desc, l.dibuat_pada asc limit 1), (
        select coalesce(l2.hasil_ai ->> 'jenisKerusakan', l2.hasil_ai ->> 'jenis_kerusakan') from laporan l2
        where l2.aduan_id = "aduan".aduan_asal_id
        order by (l2.peran = 'utama') desc, l2.dibuat_pada asc limit 1))`,
    })
    .from(aduan)
    .leftJoin(kecamatan, eq(kecamatan.id, aduan.kecamatanId))
    .where(and(inArray(aduan.id, unik), eq(aduan.opdId, opdId)));
  let urls: Record<string, string> = {};
  const paths = baris.map((b) => b.fotoPath).filter((p): p is string => !!p);
  try {
    urls = await (deps.urlFoto ?? urlFotoLaporan)(paths);
  } catch (e) {
    // Foto gagal ditandatangani tidak boleh menggagalkan halaman: thumbnail tampil kosong.
    console.error(`[infoTampilanAduan] gagal membuat URL foto: ${e instanceof Error ? e.name : typeof e}`);
  }
  return Object.fromEntries(
    baris.map((b) => [
      b.id,
      {
        kecamatanNama: b.kecamatanNama,
        fotoUrl: b.fotoPath ? (urls[b.fotoPath] ?? null) : null,
        jenisKerusakan: rapikanJenis(b.jenisKerusakan),
        mulaiDikerjakanPada: b.mulaiDikerjakanPada ? b.mulaiDikerjakanPada.toISOString() : null,
        jenisUlang: b.jenisUlang,
        laporanUlang: Boolean(b.laporanUlang),
      },
    ]),
  );
}

/** Kecamatan tugas petugas aktif OPD sesi (unik, urut nama), untuk teks "wilayah kerja". */
export async function wilayahKerjaOpd(sesi: SesiPengguna): Promise<string[]> {
  const opdId = opdSesi(sesi);
  const baris = await db
    .selectDistinct({ nama: kecamatan.nama })
    .from(profil)
    .innerJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
    .where(and(eq(profil.opdId, opdId), eq(profil.role, "petugas"), eq(profil.aktif, true)))
    .orderBy(asc(kecamatan.nama));
  return baris.map((b) => b.nama);
}

/** Nama lengkap & singkatan OPD sesi. */
export async function namaOpdSesi(sesi: SesiPengguna): Promise<{ nama: string; singkatan: string }> {
  const opdId = opdSesi(sesi);
  const [o] = await db.select({ nama: opd.nama, singkatan: opd.singkatan }).from(opd).where(eq(opd.id, opdId)).limit(1);
  return o ?? { nama: "OPD", singkatan: "OPD" };
}

/** Daftar OPD aktif lain (selain OPD sesi) untuk pilihan "Saran OPD yang tepat" saat mengembalikan disposisi. */
export async function daftarOpdLain(sesi: SesiPengguna): Promise<Array<{ id: string; nama: string; singkatan: string }>> {
  const opdId = opdSesi(sesi);
  return db
    .select({ id: opd.id, nama: opd.nama, singkatan: opd.singkatan })
    .from(opd)
    .where(and(eq(opd.aktif, true), ne(opd.id, opdId)))
    .orderBy(asc(opd.nama));
}

/** Jumlah total OPD aktif di kota (untuk "1 dari 6" di Kinerja OPD). */
export async function jumlahOpdAktif(sesi: SesiPengguna): Promise<number> {
  opdSesi(sesi);
  const [r] = await db.execute<{ n: number }>(sql`select count(*)::int as n from opd where aktif`);
  return Number(r?.n ?? 0);
}

/** Daftar kecamatan Kota Semarang untuk form Tambah/Edit Petugas. */
export async function daftarKecamatanOpd(sesi: SesiPengguna): Promise<Array<{ id: string; nama: string }>> {
  opdSesi(sesi);
  return db.select({ id: kecamatan.id, nama: kecamatan.nama }).from(kecamatan).orderBy(asc(kecamatan.nama));
}

/** Nomor HP tersamar petugas OPD sesi (`0812-xxxx-0101` bila ada, null bila belum diisi). */
export async function mapKontakPetugasOpd(sesi: SesiPengguna): Promise<Record<string, { noHp: string | null }>> {
  const opdId = opdSesi(sesi);
  const baris = await db
    .select({ id: profil.id, noHp: profil.noHp })
    .from(profil)
    .where(and(eq(profil.opdId, opdId), eq(profil.role, "petugas")));
  const samar = (hp: string | null) => {
    if (!hp) return null;
    const lokal = hp.startsWith("62") ? `0${hp.slice(2)}` : hp;
    if (lokal.length < 8) return lokal;
    return `${lokal.slice(0, 4)}-xxxx-${lokal.slice(-4)}`;
  };
  return Object.fromEntries(baris.map((b) => [b.id, { noHp: samar(b.noHp) }]));
}

export type DetailPetugasSatu = {
  id: string;
  nama: string;
  email: string | null;
  noHp: string | null;
  kecamatanId: string | null;
  kecamatanNama: string | null;
  aktif: boolean;
  tugasAktif: number;
};

/** Satu petugas milik OPD sesi (untuk halaman Edit Petugas). `null` bila bukan milik OPD sesi. */
export async function detailPetugasOpd(sesi: SesiPengguna, petugasId: string): Promise<DetailPetugasSatu | null> {
  const opdId = opdSesi(sesi);
  const [b] = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
      noHp: profil.noHp,
      kecamatanId: profil.kecamatanId,
      kecamatanNama: kecamatan.nama,
      aktif: profil.aktif,
      tugasAktif: sql<number>`(
        select count(*)::int from aduan t
        where t.petugas_id = "profil"."id"
          and t.status in ('dikerjakan', 'foto_ulang', 'dibuka_kembali', 'menunggu_cek_bukti', 'perlu_tinjau_bukti'))`,
    })
    .from(profil)
    .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
    .where(and(eq(profil.id, petugasId), eq(profil.role, "petugas"), eq(profil.opdId, opdId)))
    .limit(1);
  if (!b) return null;
  return { ...b, tugasAktif: Number(b.tugasAktif) };
}

export type BuktiTugasOpd = {
  fotoUrl: string | null;
  fotoSebelumUrl: string | null;
  petugasNama: string | null;
  jarakM: number | null;
  diambilPada: string;
  catatan: string | null;
  keputusan: string | null;
  cek: CekBukti[];
  ai: HasilBukti | null;
};

const cekSchema = z.array(
  z.object({ kode: z.enum(["perangkat", "akurasi", "lokasi", "waktu"]), lolos: z.boolean(), pesan: z.string() }),
);

async function urlAman(bucket: BucketFoto, path: string | null): Promise<string | null> {
  if (!path) return null;
  try {
    return (await urlFoto(bucket, [path]))[path] ?? null;
  } catch {
    return null;
  }
}

/** Bukti perbaikan terbaru + status pengajuan perpanjangan pada satu aduan milik OPD sesi. */
export async function buktiDanPerpanjanganOpd(
  sesi: SesiPengguna,
  aduanId: string,
): Promise<{ bukti: BuktiTugasOpd | null; mulaiDikerjakanPada: string | null; perpanjanganMenunggu: { tambahanHari: number; dibuatPada: string } | null }> {
  const opdId = opdSesi(sesi);
  const [milik] = await db
    .select({ id: aduan.id, mulai: aduan.mulaiDikerjakanPada })
    .from(aduan)
    .where(and(eq(aduan.id, aduanId), eq(aduan.opdId, opdId)))
    .limit(1);
  if (!milik) return { bukti: null, mulaiDikerjakanPada: null, perpanjanganMenunggu: null };

  const [[bkt], [perp]] = await Promise.all([
    db
      .select({
        fotoPath: bukti.fotoPath,
        jarakM: bukti.jarakM,
        diambilPada: bukti.diambilPada,
        catatan: bukti.catatan,
        hasilCek: bukti.hasilCek,
        keputusan: bukti.keputusan,
        petugasNama: profil.nama,
      })
      .from(bukti)
      .leftJoin(profil, eq(profil.id, bukti.petugasId))
      .where(eq(bukti.aduanId, aduanId))
      .orderBy(desc(bukti.diambilPada), desc(bukti.id))
      .limit(1),
    db
      .select({ tambahanHari: perpanjangan.tambahanHari, dibuatPada: perpanjangan.dibuatPada })
      .from(perpanjangan)
      .where(and(eq(perpanjangan.aduanId, aduanId), eq(perpanjangan.status, "diajukan")))
      .limit(1),
  ]);

  let hasilBukti: BuktiTugasOpd | null = null;
  if (bkt) {
    const [fotoUrl, fotoSebelumUrl] = await Promise.all([
      urlAman("bukti", bkt.fotoPath),
      urlAman("laporan", await pathFotoSebelumAduan(aduanId)),
    ]);
    const o = bkt.hasilCek && typeof bkt.hasilCek === "object" && !Array.isArray(bkt.hasilCek) ? (bkt.hasilCek as { cek?: unknown; ai?: unknown }) : {};
    const cek = cekSchema.safeParse(o.cek);
    const ai = hasilBuktiSchema.safeParse(o.ai);
    hasilBukti = {
      fotoUrl,
      fotoSebelumUrl,
      petugasNama: bkt.petugasNama,
      jarakM: bkt.jarakM,
      diambilPada: bkt.diambilPada.toISOString(),
      catatan: bkt.catatan,
      keputusan: bkt.keputusan ? String(bkt.keputusan) : null,
      cek: cek.success ? cek.data : [],
      ai: ai.success ? ai.data : null,
    };
  }

  return {
    bukti: hasilBukti,
    mulaiDikerjakanPada: milik.mulai ? milik.mulai.toISOString() : null,
    perpanjanganMenunggu: perp ? { tambahanHari: perp.tambahanHari, dibuatPada: perp.dibuatPada.toISOString() } : null,
  };
}

export type KategoriNotifOpd = "tugas" | "hasil_cek" | "keputusan_admin";

export type ItemNotifikasiOpd = {
  id: string;
  jenis: string;
  kategori: KategoriNotifOpd;
  judul: string;
  isi: string | null;
  tautan: string;
  dibaca: boolean;
  waktu: string;
};

/** Notifikasi Operator OPD (Figma `11 Notifikasi`): 50 baris `notifikasi` terbaru milik operator (tanpa item sintetis). */
export async function muatNotifikasiOperator(sesi: SesiPengguna): Promise<ItemNotifikasiOpd[]> {
  opdSesi(sesi);
  const { item } = await listNotifikasi(sesi, { tab: "semua", halaman: 1, ukuran: 50 });
  return item.map((n) => ({
    id: n.id,
    jenis: n.jenis,
    kategori: n.kategori as KategoriNotifOpd,
    judul: n.judul,
    isi: n.isi,
    tautan: n.tautan && n.tautan.startsWith("/opd") ? n.tautan : "/opd",
    dibaca: n.dibaca,
    waktu: n.dibuatPada,
  }));
}

export type PrefNotifOperator = {
  tugasBaru: boolean;
  fotoUlang: boolean;
  hasilCek: boolean;
  batasWaktu: boolean;
  kendalaPetugas: boolean;
};

/** Baca preferensi notifikasi milik akun operator sesi (`profil.pref_notifikasi`, kunci di `src/domain/notifikasi.ts`). */
export async function bacaPrefNotifOperator(sesi: SesiPengguna): Promise<PrefNotifOperator> {
  opdSesi(sesi);
  return (await bacaPrefNotifikasi(sesi)) as PrefNotifOperator;
}

/** Simpan preferensi notifikasi akun operator sesi (digabung ke jsonb tersimpan; dipakai penulis notifikasi). */
export async function simpanPrefNotifOperator(sesi: SesiPengguna, pref: PrefNotifOperator): Promise<void> {
  opdSesi(sesi);
  await simpanPrefNotifikasi(sesi, pref);
}

/** Tandai semua (atau satu kategori) notifikasi milik operator dibaca. */
export async function tandaiSemuaDibacaOperator(sesi: SesiPengguna, kategori?: KategoriNotifOpd): Promise<number> {
  opdSesi(sesi);
  return tandaiSemuaDibaca(sesi, kategori);
}

/** Tandai satu notifikasi milik operator dibaca; `false` bila bukan miliknya. */
export async function tandaiDibacaOperator(sesi: SesiPengguna, id: string): Promise<boolean> {
  opdSesi(sesi);
  return tandaiDibaca(sesi, id);
}
