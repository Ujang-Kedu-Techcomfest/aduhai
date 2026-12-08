import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, bukti, kategori, kendala, riwayatStatus } from "@/db/schema";
import { statusTanpaSisa, type StatusAduan } from "@/domain/status";
import { hariIniJakarta, selisihHari } from "@/lib/tanggal";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError, type AduanRingkas, cakupan } from "@/server/dal/aduan";
import { type DetailAduan, getDetailAduan } from "@/server/dal/admin-aduan";
import { kinerjaPetugasBulanIni } from "@/server/dal/kinerja";
import { sqlStatusTanpaSisa } from "@/server/dal/batas-waktu";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { urlFoto } from "@/server/foto";

export type TabTugas = "aktif" | "menunggu_cek" | "selesai";
export type LabelTugas = "baru_diterima" | "laporan_ulang" | "foto_ulang" | "dibuka_kembali";

export type TugasPetugas = AduanRingkas & {
  targetSelesai: string | null;
  /** Hari sampai target; `null` saat dibekukan (menunggu cek) atau tanpa target. */
  sisaHari: number | null;
  baruDiterima: boolean;
  label: LabelTugas | null;
  jarakM: number | null;
  /** Koordinat titik aduan (`lat` = y, `lng` = x), untuk peta tugas. */
  titik: { lat: number; lng: number };
};

export type PerluPerhatian = {
  aduanId: string;
  kode: string;
  kategoriNama: string;
  jenis: "lewat_batas" | "mendekati_batas" | "foto_ulang";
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
const STATUS_MULAI: StatusAduan[] = ["dikerjakan", "foto_ulang", "dibuka_kembali"];

/**
 * Hari sampai target; `null` untuk status `statusTanpaSisa(jamBerhentiSaatCek)` (dibekukan saat bukti diperiksa bila
 * saklar nyala; selesai/ditolak selalu) atau tanpa target. `jamBerhentiSaatCek` wajib: dari `bacaPengaturan()`.
 */
export function hitungSisaHari(
  status: StatusAduan,
  targetSelesai: string | null,
  jamBerhentiSaatCek: boolean,
  hariIni: string = hariIniJakarta(),
): number | null {
  if (statusTanpaSisa(jamBerhentiSaatCek).includes(status) || !targetSelesai) return null;
  return selisihHari(targetSelesai, hariIni);
}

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
  const statusFilter = opsi.status && opsi.status.length > 0 ? opsi.status : KELOMPOK[opsi.tab];
  // Urutan (baris tanpa sisa hari terakhir) bergantung pada saklar, jadi dibaca dulu: satu baris kecil.
  const { jamBerhentiSaatCek } = await bacaPengaturan();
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
      lokasi: aduan.lokasi,
    })
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .where(and(inArray(aduan.status, statusFilter), cakupan(sesi)))
    .orderBy(
      desc(aduan.skorPrioritas),
      // Baris dibekukan (menunggu cek), selesai, atau tanpa target: sisaHari null, urut terakhir.
      sql`case when ${aduan.status}::text in (${sqlStatusTanpaSisa(jamBerhentiSaatCek)}) or ${aduan.targetSelesai} is null then 1 else 0 end`,
      asc(aduan.targetSelesai),
      asc(aduan.dibuatPada),
      asc(aduan.id),
    )
    .limit(LIMIT);

  const hasil: TugasPetugas[] = baris.map(({ mulai, asal, jarakM, lokasi, ...b }): TugasPetugas => {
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
      sisaHari: hitungSisaHari(b.status, b.targetSelesai, jamBerhentiSaatCek),
      baruDiterima,
      label,
      jarakM: jarakM === null ? null : Number(jarakM),
      titik: { lat: lokasi.y, lng: lokasi.x },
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

export async function ringkasanBerandaPetugas(sesi: SesiPengguna): Promise<RingkasanBerandaPetugas> {
  pastikanPetugas(sesi);
  const [aktif, menunggu, kinerja] = await Promise.all([
    listTugasPetugas(sesi, { tab: "aktif" }),
    listTugasPetugas(sesi, { tab: "menunggu_cek" }),
    kinerjaPetugasBulanIni(sesi),
  ]);
  // Saklar jam berhenti mati: tugas menunggu cek punya sisa hari, jadi ikut mendekati/lewat batas (sisaHari null = tidak dihitung).
  const berjalan = [...aktif, ...menunggu];
  // Lewat batas (sisa < 0) ikut, paling terlambat di atas; lalu yang mendekati batas.
  const dekat = berjalan
    .filter((t) => t.sisaHari !== null && t.sisaHari <= 1)
    .sort((a, b) => (a.sisaHari ?? 0) - (b.sisaHari ?? 0));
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
      jenis: (t.sisaHari ?? 0) < 0 ? "lewat_batas" : "mendekati_batas",
      keterangan: `${(t.sisaHari ?? 0) < 0 ? `Lewat ${-(t.sisaHari ?? 0)} hari` : t.sisaHari === 0 ? "Jatuh tempo hari ini" : `Sisa ${t.sisaHari} hari`}${adaBukti.has(t.id) ? "" : ", belum ada foto bukti"}`,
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
    mendekatiBatas: dekat.filter((t) => (t.sisaHari ?? 0) >= 0).length,
    menungguHasilCek: menunggu.length,
    perluTindakLanjut: foto.length,
    lewatBatas: berjalan.filter((t) => t.sisaHari !== null && t.sisaHari < 0).length,
    kerjakanDulu: aktif.slice(0, 5),
    perluPerhatian,
    kinerjaBulanIni: kinerja,
  };
}

export type LangkahProgres = "diterima" | "dikerjakan" | "diperiksa" | "selesai";

export type DetailTugasPetugas = Omit<DetailAduan, "kendala"> & {
  /** Laporan pendukung dengan jarak (meter, geography) dari titik laporan utama. */
  laporanPendukung: Array<{
    kode: string;
    deskripsi: string | null;
    fotoUrl: string | null;
    jarakDariUtamaM: number;
    dibuatPada: Date;
  }>;
  instruksiAdmin: { catatan: string; pada: Date } | null;
  progres: {
    diterimaPada: Date | null;
    mulaiDikerjakanPada: Date | null;
    targetSelesai: string | null;
    sisaHari: number | null;
    langkah: LangkahProgres;
  };
  riwayatBukti: Array<{
    id: string;
    fotoUrl: string | null;
    jarakM: number | null;
    akurasiM: number | null;
    diambilPada: Date;
    keputusan: "lolos" | "perlu_tinjau" | "gagal" | null;
    hasilCek: unknown;
    catatan: string | null;
  }>;
  kendala: Array<{
    id: string;
    alasan: "menunggu_material" | "cuaca" | "koordinasi_dinas" | "lainnya";
    catatan: string;
    usulanHari: number | null;
    status: "baru" | "ditindaklanjuti";
    dibuatPada: Date;
  }>;
};

/**
 * Langkah progres: `diterima` = status `dikerjakan` dan belum dimulai; `dikerjakan` = `dikerjakan`
 * yang sudah dimulai, serta `foto_ulang`/`dibuka_kembali` (apa pun `mulai`); `diperiksa` =
 * `menunggu_cek_bukti`/`perlu_tinjau_bukti`; `selesai` = `selesai`/`selesai_terverifikasi`.
 */
function langkahProgres(status: StatusAduan, mulai: Date | null): LangkahProgres {
  if (KELOMPOK.menunggu_cek.includes(status)) return "diperiksa";
  if (status === "selesai" || status === "selesai_terverifikasi") return "selesai";
  if (status === "dikerjakan" && mulai === null) return "diterima";
  return "dikerjakan";
}

/** Detail tugas petugas. Aduan bukan tugasnya: `null`. Non-petugas: `AksesDitolakError`. */
export async function getDetailTugasPetugas(
  sesi: SesiPengguna,
  aduanId: string,
): Promise<DetailTugasPetugas | null> {
  pastikanPetugas(sesi);
  const detail = await getDetailAduan(sesi, aduanId);
  if (!detail) return null;

  const [atur, meta, riwayat, jarak, bkt, kdl] = await Promise.all([
    bacaPengaturan(),
    db
      .select({ mulai: aduan.mulaiDikerjakanPada })
      .from(aduan)
      .where(eq(aduan.id, aduanId))
      .then((r) => r[0]),
    db
      .select({ ke: riwayatStatus.ke, catatan: riwayatStatus.catatan, pada: riwayatStatus.dibuatPada })
      .from(riwayatStatus)
      .where(and(eq(riwayatStatus.aduanId, aduanId), inArray(riwayatStatus.ke, ["didisposisikan", "dikerjakan"])))
      .orderBy(desc(riwayatStatus.dibuatPada), desc(riwayatStatus.id)),
    // SQL mentah: kolom luar di subquery Drizzle bisa kehilangan nama tabel.
    db.execute<{ kode: string; jarak: number }>(sql`
      select p.kode as kode,
             ST_Distance(p.lokasi::geography, u.lokasi::geography)::float8 as jarak
      from laporan p
      join laporan u on u.aduan_id = p.aduan_id and u.peran = 'utama'
      where p.aduan_id = ${aduanId} and p.peran = 'pendukung'`),
    db
      .select()
      .from(bukti)
      .where(eq(bukti.aduanId, aduanId))
      .orderBy(desc(bukti.diambilPada)),
    db.select().from(kendala).where(eq(kendala.aduanId, aduanId)).orderBy(desc(kendala.dibuatPada)),
  ]);

  const jarakPerKode = new Map(jarak.map((j) => [j.kode, Number(j.jarak)]));
  const laporanPendukung = detail.laporan
    .filter((l) => l.peran === "pendukung" && jarakPerKode.has(l.kode))
    .map((l) => ({
      kode: l.kode,
      deskripsi: l.deskripsi,
      fotoUrl: l.fotoUrl,
      jarakDariUtamaM: jarakPerKode.get(l.kode)!,
      dibuatPada: l.dibuatPada,
    }));

  let urls: Record<string, string> = {};
  try {
    urls = await urlFoto("bukti", bkt.map((b) => b.fotoPath));
  } catch (e) {
    console.error(`[getDetailTugasPetugas] gagal membuat URL foto bukti: ${e instanceof Error ? e.name : typeof e}`);
  }

  const instruksi = riwayat.find((r) => r.ke === "didisposisikan");
  const diterima = riwayat.find((r) => r.ke === "dikerjakan");
  return {
    ...detail,
    laporanPendukung,
    instruksiAdmin: instruksi?.catatan ? { catatan: instruksi.catatan, pada: instruksi.pada } : null,
    progres: {
      diterimaPada: diterima?.pada ?? null,
      mulaiDikerjakanPada: meta.mulai,
      targetSelesai: detail.targetSelesai,
      sisaHari: hitungSisaHari(detail.status, detail.targetSelesai, atur.jamBerhentiSaatCek),
      langkah: langkahProgres(detail.status, meta.mulai),
    },
    riwayatBukti: bkt.map((b) => ({
      id: b.id,
      fotoUrl: urls[b.fotoPath] ?? null,
      jarakM: b.jarakM,
      akurasiM: b.akurasiM,
      diambilPada: b.diambilPada,
      keputusan: b.keputusan,
      hasilCek: b.hasilCek,
      catatan: b.catatan,
    })),
    kendala: kdl.map((k) => ({
      id: k.id,
      alasan: k.alasan,
      catatan: k.catatan,
      usulanHari: k.usulanHari,
      status: k.status,
      dibuatPada: k.dibuatPada,
    })),
  };
}

export type HasilMulai = { ok: true } | { ok: false; pesan: string };

/**
 * Catat mulai kerja (`mulai_dikerjakan_pada = now()` hanya bila masih null, idempoten).
 * Status harus `dikerjakan|foto_ulang|dibuka_kembali` dan tugas milik petugas.
 */
export async function mulaiKerjakan(sesi: SesiPengguna, aduanId: string): Promise<HasilMulai> {
  pastikanPetugas(sesi);
  return db.transaction(async (tx): Promise<HasilMulai> => {
    const [a] = await tx
      .select({ status: aduan.status, petugasId: aduan.petugasId })
      .from(aduan)
      .where(eq(aduan.id, aduanId))
      .for("update");
    if (!a || a.petugasId !== sesi.id || !STATUS_MULAI.includes(a.status)) {
      return { ok: false, pesan: "Tugas ini tidak dapat dimulai." };
    }
    await tx
      .update(aduan)
      .set({ mulaiDikerjakanPada: new Date(), diperbaruiPada: new Date() })
      .where(and(eq(aduan.id, aduanId), sql`${aduan.mulaiDikerjakanPada} is null`));
    return { ok: true };
  });
}
