import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, bukti, kategori, riwayatStatus } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import { hariIniJakarta, selisihHari } from "@/lib/tanggal";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError, type AduanRingkas, cakupan } from "@/server/dal/aduan";

export type TabTugas = "aktif" | "menunggu_cek" | "selesai";
export type LabelTugas = "baru_diterima" | "laporan_ulang" | "foto_ulang" | "dibuka_kembali";

export type TugasPetugas = AduanRingkas & {
  targetSelesai: string | null;
  /** Hari sampai target; `null` saat dibekukan (menunggu cek) atau tanpa target. */
  sisaHari: number | null;
  baruDiterima: boolean;
  label: LabelTugas | null;
  jarakM: number | null;
};

export type PerluPerhatian = {
  aduanId: string;
  kode: string;
  kategoriNama: string;
  jenis: "mendekati_batas" | "foto_ulang";
  keterangan: string;
};

export type RingkasanBerandaPetugas = {
  tugasAktif: number;
  baruDiterima: number;
  dikerjakan: number;
  mendekatiBatas: number;
  menungguHasilCek: number;
  perluTindakLanjut: number;
  lewatBatas: number;
  kerjakanDulu: TugasPetugas[];
  perluPerhatian: PerluPerhatian[];
  kinerjaBulanIni: { selesai: number; persenLolosPertama: number | null };
};

const KELOMPOK: Record<TabTugas, StatusAduan[]> = {
  aktif: ["dikerjakan", "foto_ulang", "dibuka_kembali"],
  menunggu_cek: ["menunggu_cek_bukti", "perlu_tinjau_bukti"],
  selesai: ["selesai", "selesai_terverifikasi"],
};
const LIMIT = 500;

/** Hanya role `petugas`; selain itu `AksesDitolakError`. */
export function pastikanPetugas(sesi: SesiPengguna): void {
  if (sesi.role !== "petugas") throw new AksesDitolakError("Hanya petugas yang dapat mengakses ini");
}

export async function listTugasPetugas(
  sesi: SesiPengguna,
  opsi: { tab: TabTugas; posisi?: { lat: number; lng: number }; status?: StatusAduan[] },
): Promise<TugasPetugas[]> {
  pastikanPetugas(sesi);
  const jarak = opsi.posisi
    ? sql<number>`ST_Distance("aduan"."lokasi"::geography, ST_SetSRID(ST_MakePoint(${opsi.posisi.lng}, ${opsi.posisi.lat}), 4326)::geography)`
    : sql<null>`null`;
  const baris = await db
    .select({
      id: aduan.id,
      kode: aduan.kode,
      status: aduan.status,
      kategoriNama: kategori.nama,
      alamat: aduan.alamat,
      skorPrioritas: aduan.skorPrioritas,
      opdId: aduan.opdId,
      petugasId: aduan.petugasId,
      dibuatPada: aduan.dibuatPada,
      targetSelesai: aduan.targetSelesai,
      mulai: aduan.mulaiDikerjakanPada,
      asal: aduan.aduanAsalId,
      jarakM: jarak,
    })
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .where(and(inArray(aduan.status, opsi.status ?? KELOMPOK[opsi.tab]), cakupan(sesi)))
    .orderBy(
      desc(aduan.skorPrioritas),
      // Baris dibekukan (menunggu cek) atau tanpa target: sisaHari null, urut terakhir.
      sql`case when ${aduan.status} in ('menunggu_cek_bukti', 'perlu_tinjau_bukti') or ${aduan.targetSelesai} is null then 1 else 0 end`,
      asc(aduan.targetSelesai),
      asc(aduan.dibuatPada),
    )
    .limit(LIMIT);

  const hari = hariIniJakarta();
  const hasil: TugasPetugas[] = baris.map(({ mulai, asal, jarakM, ...b }): TugasPetugas => {
    const beku = b.status === "menunggu_cek_bukti" || b.status === "perlu_tinjau_bukti";
    const baruDiterima = b.status === "dikerjakan" && mulai === null;
    const label: LabelTugas | null =
      b.status === "foto_ulang"
        ? "foto_ulang"
        : b.status === "dibuka_kembali"
          ? "dibuka_kembali"
          : asal !== null
            ? "laporan_ulang"
            : baruDiterima
              ? "baru_diterima"
              : null;
    return {
      ...b,
      sisaHari: beku || !b.targetSelesai ? null : selisihHari(b.targetSelesai, hari),
      baruDiterima,
      label,
      jarakM: jarakM === null ? null : Number(jarakM),
    };
  });
  return hasil;
}

export type TugasPerluTindakLanjut = AduanRingkas & { catatan: string | null };

/** Catatan riwayat terakhir `→ foto_ulang` per aduan. */
async function catatanFotoUlang(ids: string[]): Promise<Map<string, string | null>> {
  const peta = new Map<string, string | null>();
  if (ids.length === 0) return peta;
  const baris = await db
    .select({ aduanId: riwayatStatus.aduanId, catatan: riwayatStatus.catatan })
    .from(riwayatStatus)
    .where(and(inArray(riwayatStatus.aduanId, ids), eq(riwayatStatus.ke, "foto_ulang")))
    .orderBy(desc(riwayatStatus.dibuatPada));
  for (const b of baris) if (!peta.has(b.aduanId)) peta.set(b.aduanId, b.catatan);
  return peta;
}

export async function listPerluTindakLanjut(sesi: SesiPengguna): Promise<TugasPerluTindakLanjut[]> {
  pastikanPetugas(sesi);
  const foto = await listTugasPetugas(sesi, { tab: "aktif", status: ["foto_ulang"] });
  const catatan = await catatanFotoUlang(foto.map((t) => t.id));
  return foto.map((t) => ({
    id: t.id,
    kode: t.kode,
    status: t.status,
    kategoriNama: t.kategoriNama,
    alamat: t.alamat,
    skorPrioritas: t.skorPrioritas,
    opdId: t.opdId,
    petugasId: t.petugasId,
    dibuatPada: t.dibuatPada,
    catatan: catatan.get(t.id) ?? null,
  }));
}

async function kinerjaBulanIni(petugasId: string): Promise<RingkasanBerandaPetugas["kinerjaBulanIni"]> {
  const [r] = await db.execute<{ selesai: string; lolos: string }>(sql`
    select count(*)::text as selesai,
           count(*) filter (where (
             select b.keputusan from bukti b
             where b.aduan_id = a.id order by b.diambil_pada asc limit 1
           ) = 'lolos')::text as lolos
    from aduan a
    where a.petugas_id = ${petugasId}
      and exists (
        select 1 from riwayat_status r
        where r.aduan_id = a.id and r.ke = 'selesai'
          and (r.dibuat_pada at time zone 'Asia/Jakarta') >= date_trunc('month', now() at time zone 'Asia/Jakarta')
          and (r.dibuat_pada at time zone 'Asia/Jakarta') < date_trunc('month', now() at time zone 'Asia/Jakarta') + interval '1 month'
      )`);
  const selesai = Number(r.selesai);
  return {
    selesai,
    persenLolosPertama: selesai === 0 ? null : Math.round((Number(r.lolos) / selesai) * 100),
  };
}

export async function ringkasanBerandaPetugas(sesi: SesiPengguna): Promise<RingkasanBerandaPetugas> {
  pastikanPetugas(sesi);
  const [aktif, menunggu, kinerja] = await Promise.all([
    listTugasPetugas(sesi, { tab: "aktif" }),
    listTugasPetugas(sesi, { tab: "menunggu_cek" }),
    kinerjaBulanIni(sesi.id),
  ]);
  const dekat = aktif.filter((t) => t.sisaHari !== null && t.sisaHari >= 0 && t.sisaHari <= 1);
  const foto = aktif.filter((t) => t.status === "foto_ulang");

  const adaBukti = new Set<string>();
  if (dekat.length > 0) {
    const b = await db
      .selectDistinct({ aduanId: bukti.aduanId })
      .from(bukti)
      .where(inArray(bukti.aduanId, dekat.map((t) => t.id)));
    for (const x of b) adaBukti.add(x.aduanId);
  }
  const catatan = await catatanFotoUlang(foto.map((t) => t.id));

  const perluPerhatian: PerluPerhatian[] = [
    ...dekat.map((t): PerluPerhatian => ({
      aduanId: t.id,
      kode: t.kode,
      kategoriNama: t.kategoriNama,
      jenis: "mendekati_batas",
      keterangan: adaBukti.has(t.id)
        ? `Sisa ${t.sisaHari} hari`
        : `Sisa ${t.sisaHari} hari, belum ada foto bukti`,
    })),
    ...foto.map((t): PerluPerhatian => ({
      aduanId: t.id,
      kode: t.kode,
      kategoriNama: t.kategoriNama,
      jenis: "foto_ulang",
      keterangan: catatan.get(t.id) || "Foto bukti perlu diulang",
    })),
  ];

  return {
    tugasAktif: aktif.length,
    baruDiterima: aktif.filter((t) => t.baruDiterima).length,
    dikerjakan: aktif.filter((t) => t.status === "dikerjakan").length,
    mendekatiBatas: dekat.length,
    menungguHasilCek: menunggu.length,
    perluTindakLanjut: foto.length,
    lewatBatas: aktif.filter((t) => t.sisaHari !== null && t.sisaHari < 0).length,
    kerjakanDulu: aktif.slice(0, 5),
    perluPerhatian,
    kinerjaBulanIni: kinerja,
  };
}
