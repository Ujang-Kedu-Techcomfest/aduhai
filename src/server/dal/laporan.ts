import "server-only";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, laporan, riwayatStatus } from "@/db/schema";
import type { KodeKategori } from "@/domain/kategori";
import { formatKodeAduan, formatKodeLaporan } from "@/domain/kode";
import { hitungSkorPrioritas } from "@/domain/prioritas";
import type { HasilAi } from "@/server/ai/analisis-laporan";
import type { SesiPengguna } from "@/server/auth";
import { bacaPengaturan } from "@/server/dal/pengaturan";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type InputLaporan = {
  fotoPath: string;
  titik: { lat: number; lng: number };
  alamat: string | null;
  deskripsi: string;
  kategoriKode: KodeKategori;
  keparahan: 1 | 2 | 3 | 4 | 5;
  hasilAi: HasilAi | null;
};

const STATUS_TUTUP = ["ditolak", "selesai", "selesai_terverifikasi"];

function tahunJakarta(): number {
  return Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
    }).format(new Date()),
  );
}

async function nextval(
  tx: Tx,
  seq: "kode_aduan_seq" | "kode_laporan_seq",
): Promise<number> {
  const r = await tx.execute<{ n: string }>(
    sql`select nextval(${seq}::regclass)::text as n`,
  );
  return Number(r[0].n);
}

async function kodeLaporanBaru(tx: Tx): Promise<string> {
  return formatKodeLaporan(
    tahunJakarta(),
    await nextval(tx, "kode_laporan_seq"),
  );
}

/** Hitung ulang dan simpan `aduan.skor_prioritas`. Dipanggil di dalam transaksi. */
export async function hitungUlangSkor(
  tx: Tx,
  aduanId: string,
): Promise<number> {
  const { bobot } = await bacaPengaturan(tx);
  const [a] = await tx
    .select({
      keparahan: aduan.keparahan,
      umurHari: sql<number>`floor(extract(epoch from (now() - ${aduan.dibuatPada})) / 86400)`,
      dekat: sql<boolean>`exists (
        select 1 from lokasi_penting lp
        where ST_DWithin("aduan"."lokasi"::geography, lp.lokasi::geography, lp.radius_m))`,
    })
    .from(aduan)
    .where(eq(aduan.id, aduanId));
  if (!a) throw new Error(`Aduan tidak ditemukan: ${aduanId}`);
  const [{ n }] = await tx
    .select({ n: count() })
    .from(laporan)
    .where(eq(laporan.aduanId, aduanId));
  const skor = hitungSkorPrioritas(
    {
      keparahan: a.keparahan as 1 | 2 | 3 | 4 | 5,
      dekatLokasiPenting: a.dekat,
      jumlahPelapor: Number(n),
      umurHari: Math.max(Number(a.umurHari), 0),
    },
    bobot,
  );
  await tx
    .update(aduan)
    .set({ skorPrioritas: skor })
    .where(eq(aduan.id, aduanId));
  return skor;
}

async function idKategori(tx: Tx, kode: KodeKategori): Promise<string> {
  const [k] = await tx
    .select({ id: kategori.id })
    .from(kategori)
    .where(eq(kategori.kode, kode));
  if (!k) throw new Error(`Kategori tidak ditemukan: ${kode}`);
  return k.id;
}

export async function buatLaporanBaru(
  sesi: SesiPengguna,
  input: InputLaporan,
): Promise<{
  laporanKode: string;
  aduan: { id: string; kode: string } | null;
}> {
  return db.transaction(async (tx) => {
    const kategoriId = await idKategori(tx, input.kategoriKode);
    const lokasi = { x: input.titik.lng, y: input.titik.lat };
    const dasar = {
      pelaporId: sesi.id,
      peran: "utama" as const,
      fotoPath: input.fotoPath,
      lokasi,
      deskripsi: input.deskripsi,
      kategoriId,
      keparahan: input.keparahan,
      hasilAi: input.hasilAi,
    };

    if (input.hasilAi === null) {
      const kode = await kodeLaporanBaru(tx);
      await tx
        .insert(laporan)
        .values({
          ...dasar,
          kode,
          aduanId: null,
          statusLaporan: "menunggu_ai",
        });
      return { laporanKode: kode, aduan: null };
    }

    const kodeAduan = formatKodeAduan(await nextval(tx, "kode_aduan_seq"));
    const [a] = await tx
      .insert(aduan)
      .values({
        kode: kodeAduan,
        kategoriId,
        keparahan: input.keparahan,
        status: "menunggu_verifikasi",
        lokasi,
        alamat: input.alamat,
      })
      .returning({ id: aduan.id });
    await tx
      .insert(riwayatStatus)
      .values({
        aduanId: a.id,
        dari: null,
        ke: "menunggu_verifikasi",
        oleh: null,
      });
    const kode = await kodeLaporanBaru(tx);
    await tx
      .insert(laporan)
      .values({ ...dasar, kode, aduanId: a.id, statusLaporan: "jadi_aduan" });
    await hitungUlangSkor(tx, a.id);
    return { laporanKode: kode, aduan: { id: a.id, kode: kodeAduan } };
  });
}

export async function dukungAduan(
  sesi: SesiPengguna,
  aduanId: string,
  input: Omit<InputLaporan, "kategoriKode" | "keparahan">,
): Promise<
  | { ok: true; laporanKode: string; aduanKode: string }
  | { ok: false; pesan: string }
> {
  return db.transaction(async (tx) => {
    const [a] = await tx
      .select({ kode: aduan.kode, status: aduan.status })
      .from(aduan)
      .where(eq(aduan.id, aduanId))
      .for("update");
    if (!a || STATUS_TUTUP.includes(a.status)) {
      return {
        ok: false as const,
        pesan: "Aduan ini sudah tidak menerima dukungan.",
      };
    }

    const { radiusDuplikatM } = await bacaPengaturan(tx);
    const titik = sql`ST_SetSRID(ST_MakePoint(${input.titik.lng}, ${input.titik.lat}), 4326)::geography`;
    const [dekat] = await tx
      .select({
        ok: sql<boolean>`ST_DWithin(${aduan.lokasi}::geography, ${titik}, ${radiusDuplikatM})`,
      })
      .from(aduan)
      .where(eq(aduan.id, aduanId));
    if (!dekat?.ok) {
      return {
        ok: false as const,
        pesan: "Lokasi Anda terlalu jauh dari aduan ini.",
      };
    }

    const [sudah] = await tx
      .select({ id: laporan.id })
      .from(laporan)
      .where(and(eq(laporan.aduanId, aduanId), eq(laporan.pelaporId, sesi.id)))
      .limit(1);
    if (sudah)
      return { ok: false as const, pesan: "Anda sudah melaporkan aduan ini." };

    const kode = await kodeLaporanBaru(tx);
    await tx.insert(laporan).values({
      kode,
      aduanId,
      pelaporId: sesi.id,
      peran: "pendukung",
      fotoPath: input.fotoPath,
      lokasi: { x: input.titik.lng, y: input.titik.lat },
      deskripsi: input.deskripsi,
      hasilAi: input.hasilAi,
      statusLaporan: "digabung",
    });
    await hitungUlangSkor(tx, aduanId);
    return { ok: true as const, laporanKode: kode, aduanKode: a.kode };
  });
}

/** Jumlah laporan warga ini sejak `sejak` (untuk anti-spam). */
export async function hitungLaporanSejak(
  sesi: SesiPengguna,
  sejak: Date,
): Promise<number> {
  const [{ n }] = await db
    .select({ n: count() })
    .from(laporan)
    .where(and(eq(laporan.pelaporId, sesi.id), gte(laporan.dibuatPada, sejak)));
  return Number(n);
}
