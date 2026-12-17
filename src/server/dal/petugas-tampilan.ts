import "server-only";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, kecamatan, opd } from "@/db/schema";
import { STATUS_ADUAN, type StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { pathFotoSebelumAduan } from "@/server/dal/bukti";
import { rentangPeriode } from "@/server/dal/kinerja";
import { sqlBelumDibaca } from "@/server/dal/notifikasi";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { hitungSisaHari, pastikanPetugas } from "@/server/dal/petugas";
import { urlFoto, urlFotoLaporan } from "@/server/foto";

/*
 * Pembaca tampilan untuk halaman Petugas Lapangan.
 * Semua query dibatasi ketat ke `sesi.id` (dan bukti lolos miliknya untuk riwayat) — fail-closed.
 */

export type ShellPetugasData = {
  userId: string;
  nama: string;
  opd: { nama: string; singkatan: string };
  wilayahNama: string | null;
  badge: {
    tugasAktif: number;
    tindakLanjut: number;
  };
  jumlahNotifikasi: number;
};

/** Ringkasan shell Petugas (identitas OPD, wilayah kerja, badge menu/bottom-nav, & lonceng notifikasi) dalam 1 query. */
export async function ringkasShellPetugas(sesi: SesiPengguna): Promise<ShellPetugasData> {
  pastikanPetugas(sesi);
  const [r] = await db.execute<{
    opd_nama: string | null;
    opd_singkatan: string | null;
    wilayah_nama: string | null;
    aktif: number;
    foto_ulang: number;
    notif: number;
  }>(sql`
    select
      o.nama as opd_nama,
      o.singkatan as opd_singkatan,
      k.nama as wilayah_nama,
      (select count(*)::int from aduan a
        where a.petugas_id = p.id
          and a.status in ('dikerjakan', 'foto_ulang', 'dibuka_kembali')) as aktif,
      (select count(*)::int from aduan a
        where a.petugas_id = p.id
          and a.status = 'foto_ulang') as foto_ulang,
      ${sqlBelumDibaca(sesi.id)} as notif
    from profil p
    left join opd o on o.id = p.opd_id
    left join kecamatan k on k.id = p.kecamatan_id
    where p.id = ${sesi.id}::uuid
    limit 1
  `);

  return {
    userId: sesi.id,
    nama: sesi.nama,
    opd: {
      nama: r?.opd_nama ?? "Dinas Terkait",
      singkatan: r?.opd_singkatan ?? "OPD",
    },
    wilayahNama: r?.wilayah_nama ?? null,
    badge: {
      tugasAktif: Number(r?.aktif ?? 0),
      tindakLanjut: Number(r?.foto_ulang ?? 0),
    },
    jumlahNotifikasi: Number(r?.notif ?? 0),
  };
}

export type InfoTampilanPetugas = {
  fotoUrl: string | null;
  kecamatanNama: string | null;
  jenisKerusakan: string | null;
  mulaiDikerjakanPada: string | null;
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
  saluran_tersumbat: "Saluran tersumbat",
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

export function rapikanJenisPetugas(mentah: string | null | undefined): string | null {
  const s = mentah?.trim();
  if (!s || s.toLowerCase() === "lainnya") return null;
  const k = s.toLowerCase();
  if (LABEL_JENIS[k]) return LABEL_JENIS[k];
  const teks = s.replace(/_/g, " ");
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

/**
 * Thumbnail foto laporan utama (atau bukti lolos pada riwayat), kecamatan, & jenis kerusakan AI
 * untuk daftar tugas/riwayat milik petugas sesi.
 */
export async function infoTampilanTugasPetugas(
  sesi: SesiPengguna,
  ids: string[],
  opsi: { utamakanBuktiLolos?: boolean } = {},
): Promise<Record<string, InfoTampilanPetugas>> {
  pastikanPetugas(sesi);
  const unik = [...new Set(ids)];
  if (unik.length === 0) return {};

  const baris = await db
    .select({
      id: aduan.id,
      kecamatanNama: kecamatan.nama,
      mulaiDikerjakanPada: aduan.mulaiDikerjakanPada,
      laporanUlang: sql<boolean>`${aduan.aduanAsalId} is not null`,
      fotoLaporanPath: sql<string | null>`(
        select l.foto_path from laporan l where l.aduan_id = "aduan"."id"
        order by (l.peran = 'utama') desc, l.dibuat_pada asc limit 1)`,
      fotoBuktiPath: sql<string | null>`(
        select b.foto_path from bukti b
        where b.aduan_id = "aduan"."id" and b.petugas_id = ${sesi.id}::uuid and b.keputusan = 'lolos'
        order by b.diambil_pada desc, b.id desc limit 1)`,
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
    .where(
      and(
        inArray(aduan.id, unik),
        or(
          eq(aduan.petugasId, sesi.id),
          sql`exists (
            select 1 from bukti b
            where b.aduan_id = "aduan"."id" and b.petugas_id = ${sesi.id}::uuid
          )`,
        ),
      ),
    );

  const laporanPaths = baris.map((b) => b.fotoLaporanPath).filter((p): p is string => !!p);
  const buktiPaths = opsi.utamakanBuktiLolos
    ? baris.map((b) => b.fotoBuktiPath).filter((p): p is string => !!p)
    : [];

  let urlLap: Record<string, string> = {};
  let urlBkt: Record<string, string> = {};
  await Promise.all([
    laporanPaths.length > 0
      ? urlFotoLaporan(laporanPaths)
          .then((u) => {
            urlLap = u;
          })
          .catch((e) => {
            console.error(`[infoTampilanTugasPetugas] gagal tanda tangan foto laporan: ${e instanceof Error ? e.name : typeof e}`);
          })
      : Promise.resolve(),
    buktiPaths.length > 0
      ? urlFoto("bukti", buktiPaths)
          .then((u) => {
            urlBkt = u;
          })
          .catch((e) => {
            console.error(`[infoTampilanTugasPetugas] gagal tanda tangan foto bukti: ${e instanceof Error ? e.name : typeof e}`);
          })
      : Promise.resolve(),
  ]);

  return Object.fromEntries(
    baris.map((b) => {
      const urlDariBukti = opsi.utamakanBuktiLolos && b.fotoBuktiPath ? (urlBkt[b.fotoBuktiPath] ?? null) : null;
      const urlDariLaporan = b.fotoLaporanPath ? (urlLap[b.fotoLaporanPath] ?? null) : null;
      return [
        b.id,
        {
          fotoUrl: urlDariBukti ?? urlDariLaporan,
          kecamatanNama: b.kecamatanNama,
          jenisKerusakan: rapikanJenisPetugas(b.jenisKerusakan),
          mulaiDikerjakanPada: b.mulaiDikerjakanPada ? b.mulaiDikerjakanPada.toISOString() : null,
          laporanUlang: Boolean(b.laporanUlang),
        },
      ];
    }),
  );
}

export type KinerjaPetugasBulan = {
  selesai: number;
  persenLolosPertama: number | null;
  kepuasan: number | null;
  laporanUlang: number;
};

/** Empat metrik "Kinerja saya bulan ini" di Beranda Petugas (M01 & D01). */
export async function kinerjaLengkapPetugasBulanIni(
  sesi: SesiPengguna,
  sekarang: Date = new Date(),
): Promise<KinerjaPetugasBulan> {
  pastikanPetugas(sesi);
  const r = rentangPeriode(1, sekarang);
  const [baris] = await db.execute<{
    selesai: number;
    lolos_pertama: number | null;
    kepuasan: number | null;
    laporan_ulang: number;
  }>(sql`
    with menang as (
      select distinct on (b.aduan_id) b.aduan_id, b.petugas_id, b.diambil_pada, b.id
      from bukti b
      join aduan a on a.id = b.aduan_id
      where b.keputusan = 'lolos' and a.status <> 'ditolak'
      order by b.aduan_id, b.diambil_pada desc, b.id desc
    ),
    milik as (
      select m.aduan_id, m.diambil_pada, m.id,
        (select max(rs.dibuat_pada) from riwayat_status rs where rs.aduan_id = m.aduan_id and rs.ke = 'selesai') as selesai_pada
      from menang m
      where m.petugas_id = ${sesi.id}::uuid
    ),
    bulan_ini as (
      select * from milik
      where selesai_pada >= ${r.dari}::timestamptz and selesai_pada < ${r.sampai}::timestamptz
    )
    select
      (select count(*)::int from bulan_ini) as selesai,
      (select case when count(*) = 0 then null else round(
        100.0 * count(*) filter (
          where not exists (
            select 1 from bukti g
            where g.aduan_id = bi.aduan_id and g.keputusan = 'gagal'
              and (g.diambil_pada, g.id) < (bi.diambil_pada, bi.id)
          ) and not exists (
            select 1 from riwayat_status f where f.aduan_id = bi.aduan_id and f.ke = 'foto_ulang'
          )
        ) / count(*)
      )::int end from bulan_ini bi) as lolos_pertama,
      (select round(avg(t.bintang)::numeric, 1)::float8
        from tanggapan t
        join milik mk on mk.aduan_id = t.aduan_id
        where t.dibuat_pada >= ${r.dari}::timestamptz and t.dibuat_pada < ${r.sampai}::timestamptz) as kepuasan,
      (select count(*)::int
        from aduan u
        join milik mk on mk.aduan_id = u.aduan_asal_id
        where u.status <> 'ditolak'
          and u.dibuat_pada >= ${r.dari}::timestamptz and u.dibuat_pada < ${r.sampai}::timestamptz) as laporan_ulang
  `);

  return {
    selesai: Number(baris?.selesai ?? 0),
    persenLolosPertama: baris?.lolos_pertama === null || baris?.lolos_pertama === undefined ? null : Number(baris.lolos_pertama),
    kepuasan: baris?.kepuasan === null || baris?.kepuasan === undefined ? null : Number(baris.kepuasan),
    laporanUlang: Number(baris?.laporan_ulang ?? 0),
  };
}

export type KonteksBuktiPetugas = {
  id: string;
  kode: string;
  status: StatusAduan;
  kategoriNama: string;
  jenisKerusakan: string | null;
  alamat: string | null;
  kecamatanNama: string | null;
  titik: { lat: number; lng: number };
  fotoSebelumUrl: string | null;
  targetSelesai: string | null;
  sisaHari: number | null;
  radiusBuktiM: number;
  akurasiGpsMaksM: number;
  opdSingkatan: string;
};

/** Data ringkas & koordinat sasaran untuk layar kamera bukti `/petugas/bukti/[id]`. `null` bila bukan tugas petugas. */
export async function konteksBuktiPetugas(
  sesi: SesiPengguna,
  aduanId: string,
): Promise<KonteksBuktiPetugas | null> {
  pastikanPetugas(sesi);
  const [[b], atur] = await Promise.all([
    db
      .select({
        id: aduan.id,
        kode: aduan.kode,
        status: aduan.status,
        kategoriNama: kategori.nama,
        alamat: aduan.alamat,
        kecamatanNama: kecamatan.nama,
        lokasi: aduan.lokasi,
        targetSelesai: aduan.targetSelesai,
        opdSingkatan: opd.singkatan,
        jenisKerusakan: sql<string | null>`coalesce((
          select coalesce(l.hasil_ai ->> 'jenisKerusakan', l.hasil_ai ->> 'jenis_kerusakan')
          from laporan l where l.aduan_id = "aduan"."id"
          order by (l.peran = 'utama') desc, l.dibuat_pada asc limit 1), (
          select coalesce(l2.hasil_ai ->> 'jenisKerusakan', l2.hasil_ai ->> 'jenis_kerusakan') from laporan l2
          where l2.aduan_id = "aduan".aduan_asal_id
          order by (l2.peran = 'utama') desc, l2.dibuat_pada asc limit 1))`,
      })
      .from(aduan)
      .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
      .leftJoin(kecamatan, eq(kecamatan.id, aduan.kecamatanId))
      .leftJoin(opd, eq(opd.id, aduan.opdId))
      .where(and(eq(aduan.id, aduanId), eq(aduan.petugasId, sesi.id)))
      .limit(1),
    bacaPengaturan(),
  ]);

  if (!b || !(STATUS_ADUAN as readonly string[]).includes(b.status)) return null;

  let fotoSebelumUrl: string | null = null;
  try {
    const path = await pathFotoSebelumAduan(aduanId);
    if (path) fotoSebelumUrl = (await urlFotoLaporan([path]))[path] ?? null;
  } catch (e) {
    console.error(`[konteksBuktiPetugas] gagal memuat foto sebelum: ${e instanceof Error ? e.name : typeof e}`);
  }

  return {
    id: b.id,
    kode: b.kode,
    status: b.status,
    kategoriNama: b.kategoriNama,
    jenisKerusakan: rapikanJenisPetugas(b.jenisKerusakan),
    alamat: b.alamat,
    kecamatanNama: b.kecamatanNama,
    titik: { lat: b.lokasi.y, lng: b.lokasi.x },
    fotoSebelumUrl,
    targetSelesai: b.targetSelesai,
    sisaHari: hitungSisaHari(b.status, b.targetSelesai, atur.jamBerhentiSaatCek),
    radiusBuktiM: atur.radiusBuktiM,
    akurasiGpsMaksM: atur.akurasiGpsMaksM,
    opdSingkatan: b.opdSingkatan ?? "OPD",
  };
}

export type ProfilLengkapPetugas = {
  id: string;
  nama: string;
  nip: string | null;
  email: string | null;
  noHp: string | null;
  noHpSamar: string | null;
  aktif: boolean;
  kecamatanNama: string | null;
  opdNama: string;
  opdSingkatan: string;
  terakhirMasuk: string | null;
  tugasAktif: number;
};

function formatHpLokal(hp: string | null): string | null {
  if (!hp) return null;
  const lokal = hp.startsWith("62") ? `0${hp.slice(2)}` : hp;
  if (lokal.length >= 10) {
    return `${lokal.slice(0, 4)}-${lokal.slice(4, 8)}-${lokal.slice(8)}`;
  }
  return lokal;
}

function samarkanHp(hp: string | null): string | null {
  if (!hp) return null;
  const lokal = hp.startsWith("62") ? `0${hp.slice(2)}` : hp;
  if (lokal.length < 8) return lokal;
  return `${lokal.slice(0, 4)}-xxxx-${lokal.slice(-4)}`;
}

/** Data profil lengkap petugas lapangan yang sedang masuk (M18 & D09). */
export async function infoProfilPetugas(sesi: SesiPengguna): Promise<ProfilLengkapPetugas> {
  if (sesi.role !== "petugas") throw new AksesDitolakError("Hanya petugas");
  const [b] = await db.execute<{
    id: string;
    nama: string;
    no_hp: string | null;
    aktif: boolean;
    kecamatan_nama: string | null;
    opd_nama: string | null;
    opd_singkatan: string | null;
    email: string | null;
    nip: string | null;
    last_sign_in_at: Date | string | null;
    tugas_aktif: number;
  }>(sql`
    select
      p.id,
      p.nama,
      p.no_hp,
      p.aktif,
      k.nama as kecamatan_nama,
      o.nama as opd_nama,
      o.singkatan as opd_singkatan,
      u.email,
      coalesce(u.raw_user_meta_data ->> 'nip', u.raw_app_meta_data ->> 'nip') as nip,
      u.last_sign_in_at,
      (select count(*)::int from aduan a
        where a.petugas_id = p.id
          and a.status in ('dikerjakan', 'foto_ulang', 'dibuka_kembali')) as tugas_aktif
    from profil p
    left join kecamatan k on k.id = p.kecamatan_id
    left join opd o on o.id = p.opd_id
    left join auth.users u on u.id = p.id
    where p.id = ${sesi.id}::uuid
    limit 1
  `);

  return {
    id: sesi.id,
    nama: b?.nama ?? sesi.nama,
    nip: b?.nip ?? null,
    email: b?.email ?? null,
    noHp: formatHpLokal(b?.no_hp ?? null),
    noHpSamar: samarkanHp(b?.no_hp ?? null),
    aktif: b?.aktif ?? true,
    kecamatanNama: b?.kecamatan_nama ?? null,
    opdNama: b?.opd_nama ?? "Dinas Terkait",
    opdSingkatan: b?.opd_singkatan ?? "OPD",
    terakhirMasuk: b?.last_sign_in_at ? new Date(b.last_sign_in_at).toISOString() : null,
    tugasAktif: Number(b?.tugas_aktif ?? 0),
  };
}
