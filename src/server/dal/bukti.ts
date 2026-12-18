import "server-only";
import { and, asc, count, eq, gte, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { aduan, bukti, sengketa } from "@/db/schema";
import { type StatusAduan, TransisiTidakSahError } from "@/domain/status";
import { type HasilBukti, hasilBuktiSchema } from "@/server/ai/bandingkan-bukti";
import type { SesiPengguna } from "@/server/auth";
import type { CekBukti } from "@/server/bukti/periksa";
import { ubahStatusAduan } from "@/server/dal/aduan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { pastikanPetugas } from "@/server/dal/petugas";

export type HasilJarak = { ok: true; jarakM: number } | { ok: false; pesan: string };

/**
 * Jarak geography (meter) dari titik aduan ke `titik`. Hanya aduan milik petugas dengan status
 * `dikerjakan|foto_ulang|dibuka_kembali`; selain itu `{ ok: false }`. Tidak menulis apa pun.
 */
export async function jarakKeAduan(
  sesi: SesiPengguna,
  aduanId: string,
  titik: { lat: number; lng: number },
): Promise<HasilJarak> {
  pastikanPetugas(sesi);
  const [r] = await db.execute<{ jarak: number }>(sql`
    select ST_Distance(lokasi::geography, ST_SetSRID(ST_MakePoint(${titik.lng}, ${titik.lat}), 4326)::geography)::float8 as jarak
    from aduan
    where id = ${aduanId} and petugas_id = ${sesi.id}
      and status in ('dikerjakan', 'foto_ulang', 'dibuka_kembali')`);
  if (!r) return { ok: false, pesan: "Tugas ini tidak dapat menerima bukti." };
  return { ok: true, jarakM: Number(r.jarak) };
}

const STATUS_TERIMA_BUKTI: StatusAduan[] = ["dikerjakan", "foto_ulang", "dibuka_kembali"];

export type HasilAduanBukti =
  | { ok: true; jarakM: number }
  | { ok: false; alasan: "akses" | "status" };

/**
 * Pemeriksaan sebelum kirim bukti: aduan harus milik petugas (`akses`) dengan status
 * `dikerjakan|foto_ulang|dibuka_kembali` (`status`). Mengembalikan jarak geography (meter)
 * dari titik aduan ke `titik`. Tidak mengunci; arbiter akhir tetap transisi di `catatBuktiMasuk`.
 */
export async function periksaAduanUntukBukti(
  sesi: SesiPengguna,
  aduanId: string,
  titik: { lat: number; lng: number },
): Promise<HasilAduanBukti> {
  pastikanPetugas(sesi);
  const [r] = await db.execute<{ jarak: number; status: StatusAduan }>(sql`
    select status,
      ST_Distance(lokasi::geography, ST_SetSRID(ST_MakePoint(${titik.lng}, ${titik.lat}), 4326)::geography)::float8 as jarak
    from aduan
    where id = ${aduanId} and petugas_id = ${sesi.id}`);
  if (!r) return { ok: false, alasan: "akses" };
  if (!STATUS_TERIMA_BUKTI.includes(r.status)) return { ok: false, alasan: "status" };
  return { ok: true, jarakM: Number(r.jarak) };
}

/** Jumlah bukti yang dikirim petugas ini sejak `sejak` (anti-spam). */
export async function hitungBuktiSejak(sesi: SesiPengguna, sejak: Date): Promise<number> {
  pastikanPetugas(sesi);
  const [{ n }] = await db
    .select({ n: count() })
    .from(bukti)
    .where(and(eq(bukti.petugasId, sesi.id), gte(bukti.diambilPada, sejak)));
  return Number(n);
}

export type InputBuktiMasuk = {
  aduanId: string;
  fotoPath: string;
  titik: { lat: number; lng: number };
  jarakM: number;
  akurasiM: number;
  catatan: string | null;
  cek: CekBukti[];
};

/**
 * Satu transaksi: `ubahStatusAduan({ sesi }, aduanId, "menunggu_cek_bukti")` (baris aduan dikunci,
 * cakupan petugas + tabel transisi ditegakkan) lalu insert `bukti` (`keputusan` null,
 * `diambil_pada` waktu server, `hasil_cek = { cek, ai: null }`). Melempar `TransisiTidakSahError`
 * bila status sudah berubah (mis. kiriman serempak) atau `AksesDitolakError`. Mengembalikan id bukti.
 */
export async function catatBuktiMasuk(sesi: SesiPengguna, input: InputBuktiMasuk): Promise<string> {
  pastikanPetugas(sesi);
  let buktiId: string | null = null;
  await ubahStatusAduan({ sesi }, input.aduanId, "menunggu_cek_bukti", undefined, undefined, async (tx) => {
    const [b] = await tx
      .insert(bukti)
      .values({
        aduanId: input.aduanId,
        petugasId: sesi.id,
        fotoPath: input.fotoPath,
        lokasi: { x: input.titik.lng, y: input.titik.lat },
        jarakM: input.jarakM,
        akurasiM: input.akurasiM,
        catatan: input.catatan,
        hasilCek: { cek: input.cek, ai: null },
      })
      .returning({ id: bukti.id });
    buktiId = b.id;
  });
  if (!buktiId) throw new Error("bukti tidak tercatat");
  return buktiId;
}

/** Kedalaman rantai `aduan_asal_id` yang ditelusuri `pathFotoSebelumAduan` (aduan itu sendiri tidak dihitung). */
export const MAKS_TINGKAT_ADUAN_ASAL = 5;

/**
 * CTE rekursif `rantai`: aduan awal lalu `aduan_asal_id`-nya sampai `MAKS_TINGKAT_ADUAN_ASAL` tingkat (siklus berhenti
 * sendiri). `awal` = ekspresi SQL id aduan awal (parameter atau kolom luar). `kecualiDitolak`: rantai berhenti di
 * aduan `ditolak` (fotonya tidak boleh tampil), foto aduan itu pun tidak dipakai.
 */
function rantaiAsalSql(awal: SQL, kecualiDitolak: boolean): SQL {
  const syaratAsal = kecualiDitolak ? sql`and a.status <> 'ditolak'` : sql``;
  return sql`rantai as (
      select id, aduan_asal_id, 0 as tingkat, array[id] as jalur
      from aduan where id = ${awal}
      union all
      select a.id, a.aduan_asal_id, r.tingkat + 1, r.jalur || a.id
      from aduan a
      join rantai r on a.id = r.aduan_asal_id
      where r.tingkat < ${MAKS_TINGKAT_ADUAN_ASAL} and not (a.id = any(r.jalur)) ${syaratAsal}
    )`;
}

/**
 * Ekspresi boolean (untuk daftar publik, satu query tanpa N+1): apakah aduan `aduanIdSql` punya foto "sebelum" publik,
 * dengan rantai dan aturan yang sama dengan `pathFotoSebelumAduan(id, { kecualiDitolak: true })`. Foto sendiri dicek
 * lebih dulu; rantai rekursif hanya dijalankan bila aduan punya aduan asal.
 */
export function adaFotoSebelumPublikSql(aduanIdSql: SQL, asalIdSql: SQL): SQL {
  return sql`(
    exists (select 1 from laporan l where l.aduan_id = ${aduanIdSql} and l.foto_path is not null and l.status_laporan <> 'ditolak')
    or (${asalIdSql} is not null and exists (
      with recursive ${rantaiAsalSql(aduanIdSql, true)}
      select 1 from rantai r join laporan l on l.aduan_id = r.id
      where l.foto_path is not null and l.status_laporan <> 'ditolak'))
  )`;
}

/** Laporan pendukung yang boleh tampil publik; daftar dan fotonya memakai syarat dan urutan (`dibuat_pada`, `id`) yang sama. */
export function syaratPendukungPublik(aduanIdSql: SQL): SQL {
  return sql`l.aduan_id = ${aduanIdSql} and l.peran = 'pendukung' and l.status_laporan <> 'ditolak'`;
}

/**
 * Path foto "sebelum" untuk sebuah aduan, atau null bila tidak ada. Satu query rekursif:
 * per tingkat (aduan itu, lalu `aduan_asal_id`, dst. sampai `MAKS_TINGKAT_ADUAN_ASAL` tingkat) dipilih foto
 * laporan utama yang punya foto; bila tidak ada, foto laporan pendukung tertua. Urutan deterministik:
 * tingkat, utama dulu, `dibuat_pada`, `id`. Siklus `aduan_asal_id` berhenti sendiri. Untuk sistem.
 */
export async function pathFotoSebelumAduan(
  aduanId: string,
  opsi: { kecualiDitolak?: boolean } = {},
): Promise<string | null> {
  // Fail-closed: laporan ber-status ditolak tidak pernah jadi sumber foto publik.
  const syaratLaporan = opsi.kecualiDitolak ? sql`and l.status_laporan <> 'ditolak'` : sql``;
  const [r] = await db.execute<{ foto_path: string }>(sql`
    with recursive ${rantaiAsalSql(sql`${aduanId}::uuid`, !!opsi.kecualiDitolak)}
    select l.foto_path
    from rantai r
    join laporan l on l.aduan_id = r.id
    where l.foto_path is not null ${syaratLaporan}
    order by r.tingkat, (l.peran = 'utama') desc, l.dibuat_pada, l.id
    limit 1`);
  return r?.foto_path ?? null;
}

/** Foto "sebelum" untuk bukti: `pathFotoSebelumAduan` atas aduan pemilik bukti; null bila bukti/foto tidak ada. */
export async function pathFotoSebelumBukti(buktiId: string): Promise<string | null> {
  const [b] = await db.select({ aduanId: bukti.aduanId }).from(bukti).where(eq(bukti.id, buktiId));
  return b ? pathFotoSebelumAduan(b.aduanId) : null;
}

export type KeputusanAi =
  | { hasil: HasilBukti }
  | { gagalAi: true }
  | { terlaluLama: true }
  | { tidakTersedia: true }
  | { tanpaFotoSebelum: true };

export const LABEL_INDIKASI: Record<Exclude<HasilBukti["jenisIndikasi"], "tidak_ada">, string> = {
  foto_layar: "foto layar",
  tangkapan_layar: "tangkapan layar",
  editan: "editan",
  buatan_ai: "buatan AI",
};

export type HasilPutuskan = {
  /** Hasil AI tersimpan di bukti setelah panggilan (null bila belum ada). */
  ai: HasilBukti | null;
  /** true bila panggilan ini yang memutuskan. */
  diputuskan: boolean;
  /** Keputusan bukti setelah panggilan; null = masih menunggu AI. */
  keputusan: "lolos" | "perlu_tinjau" | "gagal" | null;
};

export const ALASAN_TANPA_FOTO_SEBELUM = "Foto sebelum tidak tersedia untuk dibandingkan.";
export const ALASAN_GAGAL_AI = "Analisis AI gagal 3 kali; perlu ditinjau admin.";
export const ALASAN_TERLALU_LAMA = "Analisis AI belum tersedia setelah 30 menit; perlu ditinjau admin.";

class SudahDiputuskan extends Error {}

/** Aturan lolos: perbaikan terlihat, keyakinan ≥ ambang, tanpa indikasi editan. */
export function buktiLolos(h: HasilBukti, ambang: number): boolean {
  return h.perbaikanTerlihat && h.keyakinan >= ambang && !h.indikasiEditan;
}

async function keputusanSaatIni(buktiId: string) {
  const [b] = await db
    .select({ aduanId: bukti.aduanId, keputusan: bukti.keputusan, hasilCek: bukti.hasilCek })
    .from(bukti)
    .where(eq(bukti.id, buktiId));
  if (!b) throw new Error(`Bukti tidak ditemukan: ${buktiId}`);
  const ai = hasilBuktiSchema.safeParse((b.hasilCek as { ai?: unknown } | null)?.ai);
  return { aduanId: b.aduanId, keputusan: b.keputusan, ai: ai.success ? ai.data : null };
}

/**
 * Satu-satunya fungsi keputusan otomatis bukti (aktor sistem; dipakai kirim bukti dan cron).
 * Idempoten: bila `keputusan` bukti sudah terisi, tidak mengubah apa pun.
 * - `hasil` lolos → bukti `lolos`, aduan `menunggu_cek_bukti → selesai`.
 * - `hasil` ragu/indikasi atau `tanpaFotoSebelum` → bukti `perlu_tinjau`, aduan `→ perlu_tinjau_bukti`,
 *   insert `sengketa { jenis: bukti_ragu, bukti_id }`; bila sudah ada sengketa terbuka sejenis, baris itu
 *   diperbarui ke bukti dan alasan terbaru.
 * - `tidakTersedia` → tidak berubah (bukti tetap null, aduan tetap `menunggu_cek_bukti`).
 * Urutan kunci: baris aduan (di `ubahStatusAduan`) lalu baris bukti, keduanya dalam satu transaksi.
 */
export async function putuskanBukti(buktiId: string, k: KeputusanAi): Promise<HasilPutuskan> {
  const awal = await keputusanSaatIni(buktiId);
  if (awal.keputusan !== null || "tidakTersedia" in k) return { diputuskan: false, keputusan: awal.keputusan, ai: awal.ai };

  const hasil = "hasil" in k ? k.hasil : null;
  const { ambangKeyakinanAi } = await bacaPengaturan();
  const lolos = hasil !== null && buktiLolos(hasil, ambangKeyakinanAi);
  const keputusan = lolos ? "lolos" : "perlu_tinjau";
  const alasan =
    hasil === null
      ? "gagalAi" in k
        ? ALASAN_GAGAL_AI
        : "terlaluLama" in k
          ? ALASAN_TERLALU_LAMA
          : ALASAN_TANPA_FOTO_SEBELUM
      : hasil.indikasiEditan
        ? `Indikasi ${LABEL_INDIKASI[hasil.jenisIndikasi as keyof typeof LABEL_INDIKASI]} pada foto bukti.`
        : hasil.catatan;

  try {
    await ubahStatusAduan(
      "sistem",
      awal.aduanId,
      lolos ? "selesai" : "perlu_tinjau_bukti",
      undefined,
      undefined,
      async (tx) => {
        const [b] = await tx
          .select({ keputusan: bukti.keputusan })
          .from(bukti)
          .where(eq(bukti.id, buktiId))
          .for("update");
        if (!b) throw new Error(`Bukti tidak ditemukan: ${buktiId}`);
        if (b.keputusan !== null) throw new SudahDiputuskan();
        await tx
          .update(bukti)
          .set({
            keputusan,
            hasilCek: sql`coalesce(${bukti.hasilCek}, '{}'::jsonb) || jsonb_build_object('ai', ${JSON.stringify(hasil)}::jsonb)`,
          })
          .where(eq(bukti.id, buktiId));
        if (!lolos) {
          // Unik parsial (aduan_id, jenis) where terbuka: bila bukti_ragu sudah terbuka untuk aduan ini
          // (mis. siklus foto ulang lama tanpa keputusan admin), sengketa itu diarahkan ke bukti dan
          // alasan terbaru, bukan dibuat ganda dan bukan membatalkan keputusan.
          await tx
            .insert(sengketa)
            .values({ aduanId: awal.aduanId, jenis: "bukti_ragu", alasan, buktiId })
            .onConflictDoUpdate({
              target: [sengketa.aduanId, sengketa.jenis],
              targetWhere: sql`${sengketa.status} = 'terbuka'`,
              set: { buktiId, alasan },
            });
        }
      },
    );
  } catch (e) {
    // Pemanggil serempak: yang kalah melihat bukti sudah diputuskan (atau aduan sudah keluar dari
    // menunggu_cek_bukti karena keputusan itu). Selain itu error asli dilempar ulang.
    if (e instanceof SudahDiputuskan || e instanceof TransisiTidakSahError) {
      const kini = await keputusanSaatIni(buktiId);
      if (kini.keputusan !== null) return { diputuskan: false, keputusan: kini.keputusan, ai: kini.ai };
    }
    throw e;
  }
  return { diputuskan: true, keputusan, ai: hasil };
}

/** Bukti baru dilewati cron selama ini, agar tidak menimpa panggilan AI kirim bukti yang masih berjalan (maks. 20 dtk). */
export const UMUR_MIN_BUKTI_CRON_MENIT = 2;

/**
 * Bukti yang menunggu AI selama ini langsung diserahkan ke admin, apa pun penyebabnya (kuota, waktu habis,
 * Gemini sibuk). Tanpa batas ini, kegagalan yang tidak menaikkan `percobaan_ai` menahan bukti selamanya.
 */
export const UMUR_MAKS_BUKTI_MENUNGGU_AI_MENIT = 30;

/**
 * Bukti tertunda AI untuk cron: `keputusan` null, aduan `menunggu_cek_bukti`, `diambil_pada` lebih tua dari
 * `UMUR_MIN_BUKTI_CRON_MENIT` menurut jam DB. Urut `percobaan_ai` menaik, lalu `diambil_pada` menaik.
 */
export async function listBuktiMenungguAi(
  limit: number,
  opsi: { habis?: boolean; batasPercobaan?: number } = {},
): Promise<Array<{ id: string; aduanId: string; fotoPath: string; percobaanAi: number }>> {
  // `habis`: hanya yang percobaan_ai >= batas atau sudah menunggu lebih dari UMUR_MAKS (tinggal diputuskan);
  // selain itu semua (perilaku bawaan).
  const kondisiPercobaan = opsi.habis
    ? [
        or(
          gte(bukti.percobaanAi, opsi.batasPercobaan ?? 3),
          sql`${bukti.diambilPada} < now() - make_interval(mins => ${UMUR_MAKS_BUKTI_MENUNGGU_AI_MENIT})`,
        ),
      ]
    : [];
  return db
    .select({ id: bukti.id, aduanId: bukti.aduanId, fotoPath: bukti.fotoPath, percobaanAi: bukti.percobaanAi })
    .from(bukti)
    .innerJoin(aduan, eq(aduan.id, bukti.aduanId))
    .where(
      and(
        isNull(bukti.keputusan),
        eq(aduan.status, "menunggu_cek_bukti"),
        sql`${bukti.diambilPada} < now() - make_interval(mins => ${UMUR_MIN_BUKTI_CRON_MENIT})`,
        ...kondisiPercobaan,
      ),
    )
    .orderBy(asc(bukti.percobaanAi), asc(bukti.diambilPada))
    .limit(limit);
}

/** Tambah satu percobaan AI gagal; mengembalikan jumlah terbaru (null bila bukti sudah diputuskan). */
export async function catatPercobaanAiBuktiGagal(buktiId: string): Promise<number | null> {
  const r = await db
    .update(bukti)
    .set({ percobaanAi: sql`${bukti.percobaanAi} + 1` })
    .where(and(eq(bukti.id, buktiId), isNull(bukti.keputusan)))
    .returning({ n: bukti.percobaanAi });
  return r.length > 0 ? r[0].n : null;
}

/**
 * Kunci advisory (transaksi) terpisah dari laporan; pola sama dengan `denganKunciCronAi`: `fn` memakai
 * koneksi lain, kunci hanya ditahan transaksi ini. Mengembalikan null bila run lain sedang berjalan.
 */
export async function denganKunciCronBukti<T>(fn: () => Promise<T>): Promise<T | null> {
  return db.transaction(async (tx) => {
    const [{ ok }] = await tx.execute<{ ok: boolean }>(
      sql`select pg_try_advisory_xact_lock(hashtextextended('aduhai:cron:proses-ai-bukti', 0)) as ok`,
    );
    return ok ? fn() : null;
  });
}
