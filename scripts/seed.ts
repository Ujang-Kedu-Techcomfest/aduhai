import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as schema from "../src/db/schema";
import { BOBOT_BAWAAN, hitungSkorPrioritas } from "../src/domain/prioritas";
import { formatKodeAduan, formatKodeLaporan } from "../src/domain/kode";
import { periksaSistemBukti } from "../src/server/bukti/periksa";
import { adalahDatabaseLokal } from "../src/lib/db-lokal";
import { AKUN_DEMO, AKUN_DEMO_TAMBAHAN, PASSWORD_DEMO_BAWAAN } from "./akun-demo";
import {
  ADUAN_CONTOH,
  AKUN_DINAS_CONTOH,
  ALUR_STATUS,
  BUKTI_CONTOH,
  CATATAN_BUKTI_CONTOH,
  JENIS_KATEGORI,
  KABUPATEN_KOTA,
  KATEGORI,
  KECAMATAN,
  LOKASI_PENTING,
  OPD,
  PERAN_PELAKU,
  WARGA_CONTOH,
  catatanRiwayatContoh,
} from "./data/semarang";

/** Batas 16 kecamatan Kota Semarang (GeoJSON MultiPolygon). Sumber: © kontributor OpenStreetMap (ODbL). */
const BATAS_KECAMATAN: Record<string, unknown> = JSON.parse(
  readFileSync(new URL("./data/batas-kecamatan.json", import.meta.url), "utf8"),
);

type Db = PostgresJsDatabase<typeof schema>;
export type AuthAdmin = SupabaseClient["auth"]["admin"];
export type StorageAdmin = SupabaseClient["storage"];

/** Foto contoh per kategori: `scripts/data/foto/<prefix>-<i>.jpg` (Wikimedia Commons, lihat KREDIT.md). */
const PREFIX_FOTO: Record<string, string> = {
  jalan_jembatan: "jalan",
  drainase: "drainase",
  trotoar: "trotoar",
  lampu_penerangan: "lampu",
  rambu_marka: "rambu",
  pohon_taman: "pohon",
  halte: "halte",
  taman_bermain: "taman",
};
const DIR_FOTO = new URL("./data/foto/", import.meta.url);
/** Foto yang ada untuk satu prefix (urut nomor). */
function daftarFoto(prefix: string): string[] {
  const hasil: string[] = [];
  for (let i = 1; i <= 12; i++) if (existsSync(new URL(`${prefix}-${i}.jpg`, DIR_FOTO))) hasil.push(`${prefix}-${i}`);
  return hasil;
}

const HARI_MS = 86_400_000;
const TAHUN = 2026;

function jarakM(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.y - a.y);
  const dLng = rad(b.x - a.x);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.y)) * Math.cos(rad(b.y)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

async function pastikanUserAuth(
  authAdmin: AuthAdmin,
  email: string,
  password: string,
): Promise<string> {
  const { data: daftar, error: errList } = await authAdmin.listUsers({ perPage: 1000 });
  if (errList) throw errList;
  const ada = daftar.users.find((u) => u.email === email);
  if (ada) return ada.id;
  const { data, error } = await authAdmin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw error ?? new Error(`Gagal membuat user ${email}`);
  return data.user.id;
}

export async function seed(db: Db, authAdmin: AuthAdmin, storage?: StorageAdmin): Promise<void> {
  const { kabupatenKota, kecamatan, kategori, opd, opdKategori, profil, lokasiPenting, pengaturan } =
    schema;

  // Kota
  let kota = (await db.select().from(kabupatenKota).where(eq(kabupatenKota.nama, KABUPATEN_KOTA)))[0];
  if (!kota) {
    kota = (await db.insert(kabupatenKota).values({ nama: KABUPATEN_KOTA }).returning())[0];
  }

  // Kecamatan
  const kecId = new Map<string, string>();
  for (const nama of KECAMATAN) {
    const cond = and(eq(kecamatan.kabupatenKotaId, kota.id), eq(kecamatan.nama, nama));
    let r = (await db.select().from(kecamatan).where(cond))[0];
    if (!r) r = (await db.insert(kecamatan).values({ kabupatenKotaId: kota.id, nama }).returning())[0];
    kecId.set(nama, r.id);
    // Batas wilayah dari OpenStreetMap (disederhanakan), dipakai peta Wilayah & "lokasi di kecamatan mana".
    const g = BATAS_KECAMATAN[nama];
    if (g) await db.execute(sql`update kecamatan set batas = ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(g)}), 4326) where id = ${r.id}`);
  }

  // Kategori
  const katId = new Map<string, string>();
  const katHari = new Map<string, number>();
  for (const k of KATEGORI) {
    const [r] = await db
      .insert(kategori)
      .values({ ...k })
      .onConflictDoUpdate({
        target: kategori.kode,
        set: { nama: k.nama, batasWaktuHari: k.batasWaktuHari },
      })
      .returning();
    katId.set(k.kode, r.id);
    katHari.set(k.kode, k.batasWaktuHari);
    // Rapikan daftar jenis kerusakan hanya bila masih teks bawaan migrasi (isian admin tidak ditimpa).
    const jenis = JENIS_KATEGORI[k.kode];
    if (jenis && r.deskripsi === jenis.bawaan) {
      await db.update(kategori).set({ deskripsi: jenis.baru }).where(eq(kategori.id, r.id));
    }
  }

  // OPD dan relasi kategori
  const KANTOR_CONTOH: Record<string, { lat: number; lng: number }> = {
    DPU: { lat: -6.9826, lng: 110.413 },
    Dishub: { lat: -6.9938, lng: 110.3995 },
    Disperkim: { lat: -6.979, lng: 110.4175 },
    Distaru: { lat: -6.9862, lng: 110.4065 },
    DLH: { lat: -7.001, lng: 110.418 },
  };
  const opdId = new Map<string, string>();
  const opdPerKategori = new Map<string, string>();
  for (const o of OPD) {
    const cond = and(eq(opd.kabupatenKotaId, kota.id), eq(opd.singkatan, o.singkatan));
    let r = (await db.select().from(opd).where(cond))[0];
    if (!r) {
      r = (
        await db
          .insert(opd)
          .values({ kabupatenKotaId: kota.id, nama: o.nama, singkatan: o.singkatan })
          .returning()
      )[0];
    }
    // Titik kantor contoh (perkiraan); hanya diisi bila masih kosong agar koreksi admin tidak ditimpa.
    const titikKantor = KANTOR_CONTOH[o.singkatan];
    if (titikKantor && !r.lokasiKantor) {
      await db.update(opd).set({ lokasiKantor: { x: titikKantor.lng, y: titikKantor.lat } }).where(eq(opd.id, r.id));
    }
    opdId.set(o.singkatan, r.id);
    for (const kode of o.kategori) {
      opdPerKategori.set(kode, r.id);
      await db
        .insert(opdKategori)
        .values({ opdId: r.id, kategoriId: katId.get(kode)! })
        .onConflictDoNothing();
    }
  }

  // Pengaturan (satu baris, bobot bawaan dari default kolom)
  await db.insert(pengaturan).values({ id: true }).onConflictDoNothing();

  // Lokasi penting
  for (const l of LOKASI_PENTING) {
    const ada = (await db.select().from(lokasiPenting).where(eq(lokasiPenting.nama, l.nama)))[0];
    if (!ada) {
      await db
        .insert(lokasiPenting)
        .values({ nama: l.nama, jenis: l.jenis, lokasi: { x: l.x, y: l.y }, radiusM: l.radiusM });
    } else if (ada.lokasi.x !== l.x || ada.lokasi.y !== l.y) {
      // Koordinat contoh diperbaiki (sumber OSM): perbarui titik lama, radius/jenis hasil ubahan admin dibiarkan.
      await db.update(lokasiPenting).set({ lokasi: { x: l.x, y: l.y } }).where(eq(lokasiPenting.id, ada.id));
    }
  }

  // Akun demo: auth user + profil
  const akun = [
    { ...AKUN_DEMO.warga, role: "warga" as const, opdSingkatan: null },
    { ...AKUN_DEMO.admin, role: "admin" as const, opdSingkatan: null },
    ...AKUN_DEMO_TAMBAHAN,
    ...AKUN_DINAS_CONTOH.map((a) => ({ ...a, password: AKUN_DEMO.admin.password })),
    ...WARGA_CONTOH.map((w) => ({ ...w, role: "warga" as const, opdSingkatan: null, password: AKUN_DEMO.admin.password })),
  ];
  const wargaContoh = new Map<string, { kecamatan: string; kelurahan: string }>(
    WARGA_CONTOH.map((w) => [w.email, { kecamatan: w.kecamatan, kelurahan: w.kelurahan }]),
  );
  const idPerEmail = new Map<string, string>();
  for (const a of akun) {
    const id = await pastikanUserAuth(authAdmin, a.email, a.password);
    idPerEmail.set(a.email, id);
    const opdIdAkun = a.opdSingkatan ? opdId.get(a.opdSingkatan)! : null;
    const wilayah = wargaContoh.get(a.email);
    const kecamatanId = wilayah ? (kecId.get(wilayah.kecamatan) ?? null) : undefined;
    const kelurahan = wilayah?.kelurahan;
    await db
      .insert(profil)
      .values({ id, nama: a.nama, role: a.role, opdId: opdIdAkun, kecamatanId, kelurahan })
      .onConflictDoUpdate({
        target: profil.id,
        set: { nama: a.nama, role: a.role, opdId: opdIdAkun, aktif: true, ...(wilayah ? { kecamatanId, kelurahan } : {}) },
      });
  }
  const wargaId = idPerEmail.get(AKUN_DEMO.warga.email)!;
  const wargaContohId = WARGA_CONTOH.map((w) => idPerEmail.get(w.email)!);
  // Operator: akun pertama per OPD. Petugas: daftar per OPD, akun demo lebih dulu (aduan lama tetap ke akun demo).
  const operatorPerOpd = new Map<string, string>();
  const petugasDaftar = new Map<string, string[]>();
  for (const a of [...AKUN_DEMO_TAMBAHAN, ...AKUN_DINAS_CONTOH]) {
    const id = idPerEmail.get(a.email)!;
    if (a.role === "operator") {
      if (!operatorPerOpd.has(a.opdSingkatan)) operatorPerOpd.set(a.opdSingkatan, id);
    } else petugasDaftar.set(a.opdSingkatan, [...(petugasDaftar.get(a.opdSingkatan) ?? []), id]);
  }
  const petugasUntuk = (opd: string, n: number) => {
    const d = petugasDaftar.get(opd) ?? [];
    if (!d.length) return null;
    return n <= 14 ? d[0] : d[n % d.length];
  };
  const adminId = idPerEmail.get(AKUN_DEMO.admin.email)!;

  // Aduan contoh: hanya baris baru yang mendapat laporan dan riwayat
  // (riwayat_status append-only, jadi tidak boleh ada duplikat).
  const sekarang = Date.now();
  // Lokasi seed memakai tambahan_skor bawaan kolom (10); faktor = max ÷ 30.
  const TAMBAHAN_SKOR_SEED = 10;
  const lokPenting = LOKASI_PENTING.map((l) => ({ x: l.x, y: l.y, r: l.radiusM }));
  for (const c of ADUAN_CONTOH) {
    const kodeAduan = formatKodeAduan(c.n);
    const dibuat = new Date(sekarang - c.umurHari * HARI_MS);
    const lokasi = { x: c.x, y: c.y };
    const alur = c.alur ?? ALUR_STATUS[c.status];
    const sudahDisposisi = alur.includes("didisposisikan");
    const sudahDikerjakan = alur.includes("dikerjakan");
    const opdSingkatan = sudahDisposisi
      ? (c.opd ?? OPD.find((o) => (o.kategori as readonly string[]).includes(c.kategori))!.singkatan)
      : null;
    const pelaporUtama = c.pelapor !== undefined ? wargaContohId[c.pelapor] : wargaId;
    const skor = hitungSkorPrioritas(
      {
        keparahan: c.keparahan,
        faktorLokasi: lokPenting.some((l) => jarakM(lokasi, l) <= l.r) ? TAMBAHAN_SKOR_SEED / 30 : 0,
        jumlahPelapor: 1 + (c.pendukung?.length ?? 0),
        umurHari: c.umurHari,
      },
      BOBOT_BAWAAN,
    );
    const target = new Date(dibuat.getTime() + katHari.get(c.kategori)! * HARI_MS);
    const asalKode = c.asalN ? formatKodeAduan(c.asalN) : null;

    await db.transaction(async (tx) => {
      const asalId = asalKode
        ? (await tx.select({ id: schema.aduan.id }).from(schema.aduan).where(eq(schema.aduan.kode, asalKode)))[0]?.id
        : undefined;
      if (asalKode && !asalId) throw new Error(`Aduan asal ${asalKode} untuk ${kodeAduan} belum ada`);
      const [baru] = await tx
        .insert(schema.aduan)
        .values({
          kode: kodeAduan,
          kategoriId: katId.get(c.kategori)!,
          opdId: opdSingkatan ? opdId.get(opdSingkatan)! : null,
          petugasId: sudahDikerjakan && opdSingkatan ? petugasUntuk(opdSingkatan, c.n) : null,
          status: c.status,
          lokasi,
          alamat: c.alamat,
          kecamatanId: kecId.get(c.kecamatan)!,
          keparahan: c.keparahan,
          skorPrioritas: skor,
          targetSelesai: sudahDisposisi ? target.toISOString().slice(0, 10) : null,
          aduanAsalId: asalId ?? null,
          jenisUlang: asalId ? "belum_beres" : null,
          dibuatPada: dibuat,
          diperbaruiPada: dibuat,
        })
        .onConflictDoNothing({ target: schema.aduan.kode })
        .returning({ id: schema.aduan.id });
      if (!baru) return;

      const ditolak = c.status === "ditolak";
      const [lap] = await tx.insert(schema.laporan).values({
        kode: formatKodeLaporan(TAHUN, c.n),
        aduanId: baru.id,
        pelaporId: pelaporUtama,
        peran: "utama",
        fotoPath: `contoh/${formatKodeLaporan(TAHUN, c.n)}.jpg`,
        lokasi,
        deskripsi: c.deskripsi,
        hasilAi: {
          // Sama dengan skema HasilAi (camelCase) agar terbaca UI seperti hasil AI sungguhan.
          relevan: true,
          alasanTolak: null,
          kategoriKode: c.kategori,
          jenisKerusakan: c.jenisKerusakan,
          keparahan: c.keparahan,
          deskripsi: c.deskripsi,
        },
        statusLaporan: ditolak ? "ditolak" : "jadi_aduan",
        alasanTolak: ditolak ? "Foto bukan fasilitas umum" : null,
        dibuatPada: dibuat,
      }).returning({ id: schema.laporan.id });

      // Laporan pendukung: warga lain melapor kerusakan yang sama (< 20 m), sudah digabung ke aduan ini.
      for (const [i, pd] of (c.pendukung ?? []).entries()) {
        const geser = { x: c.x + (i + 1) * 0.00006, y: c.y - (i + 1) * 0.00004 };
        await tx.insert(schema.laporan).values({
          kode: formatKodeLaporan(TAHUN, pd.n),
          aduanId: baru.id,
          pelaporId: wargaContohId[pd.pelapor],
          peran: "pendukung",
          fotoPath: `contoh/${formatKodeLaporan(TAHUN, pd.n)}.jpg`,
          lokasi: geser,
          deskripsi: pd.deskripsi,
          hasilAi: { relevan: true, alasanTolak: null, kategoriKode: c.kategori, jenisKerusakan: c.jenisKerusakan, keparahan: c.keparahan, deskripsi: pd.deskripsi },
          statusLaporan: "jadi_aduan",
          dibuatPada: new Date(dibuat.getTime() + (i + 1) * 5 * 3_600_000),
        });
      }

      // Laporan ulang: pelapor aduan asal menilai "belum beres" lewat laporan ini (menjaga aduan asal
      // `selesai`, bukan otomatis terverifikasi oleh cron).
      if (asalId) {
        await tx
          .insert(schema.tanggapan)
          .values({
            aduanId: asalId,
            wargaId,
            nilai: "belum_beres",
            komentar: c.deskripsi,
            laporanId: lap.id,
            dibuatPada: dibuat,
          })
          .onConflictDoNothing({ target: [schema.tanggapan.aduanId, schema.tanggapan.wargaId] });
      }
      // Riwayat: langkah ke-i terjadi i jam setelah dibuat, pelaku sesuai peran.
      const pelaku = (ke: keyof typeof ALUR_STATUS) => {
        const peran = PERAN_PELAKU[ke];
        if (peran === "admin") return adminId;
        if (!opdSingkatan) return null;
        if (peran === "operator") return operatorPerOpd.get(opdSingkatan) ?? null;
        if (peran === "petugas") return petugasUntuk(opdSingkatan, c.n);
        return null;
      };
      await tx.insert(schema.riwayatStatus).values(
        alur.map((ke, i) => ({
          aduanId: baru.id,
          dari: i === 0 ? null : alur[i - 1],
          ke,
          // Kembali ke menunggu_verifikasi setelah disposisi = operator OPD mengembalikan.
          oleh: ke === "menunggu_verifikasi" && i > 0 && opdSingkatan ? (operatorPerOpd.get(opdSingkatan) ?? null) : pelaku(ke),
          catatan:
            ke === "menunggu_verifikasi" && i > 0
              ? (c.alasanKembali ?? "Dikembalikan OPD")
              : catatanRiwayatContoh(ke, OPD.find((o) => o.singkatan === opdSingkatan)?.nama ?? null),
          dibuatPada: new Date(dibuat.getTime() + i * 3_600_000),
        })),
      );
    });
  }

  // Aduan `perlu_tinjau_bukti` diberi sengketa `bukti_ragu` terbuka bila belum punya sengketa apa pun
  // (bukti_id null = bukti terbaru aduan). Terpisah dari penyisipan aduan supaya idempoten dan ikut
  // menambal data seed lama; sengketa yang sudah ada (terbuka maupun diputuskan) tidak digandakan.
  for (const c of ADUAN_CONTOH.filter((x) => x.status === "perlu_tinjau_bukti")) {
    const [a] = await db
      .select({ id: schema.aduan.id, status: schema.aduan.status })
      .from(schema.aduan)
      .where(eq(schema.aduan.kode, formatKodeAduan(c.n)));
    // Hanya bila aduan di DB masih menunggu tinjauan (sudah diputuskan admin = jangan dihidupkan lagi).
    if (!a || a.status !== "perlu_tinjau_bukti") continue;
    const [ada] = await db.select({ id: schema.sengketa.id }).from(schema.sengketa).where(eq(schema.sengketa.aduanId, a.id)).limit(1);
    if (ada) continue;
    await db.insert(schema.sengketa).values({
      aduanId: a.id,
      jenis: "bukti_ragu",
      alasan: "Foto sesudah diragukan AI; perlu ditinjau admin.",
    });
  }

  await lengkapiBuktiContoh(db, storage);

  // Foto laporan contoh ke bucket `laporan` di path yang tercatat (upsert: aman diulang, juga menambal aduan lama).
  if (storage) {
    let terunggah = 0;
    const unggah = async (path: string, nama: string) => {
      const file = new URL(`${nama}.jpg`, DIR_FOTO);
      if (!existsSync(file)) return;
      const { error } = await storage.from("laporan").upload(path, readFileSync(file), { contentType: "image/jpeg", upsert: true });
      if (error) throw new Error(`Gagal unggah ${path}: ${error.message}`);
      terunggah++;
    };
    for (const c of ADUAN_CONTOH) {
      const pilihan = daftarFoto(PREFIX_FOTO[c.kategori]);
      if (!pilihan.length) continue;
      const utama = c.foto ?? pilihan[(c.n - 1) % pilihan.length];
      await unggah(`contoh/${formatKodeLaporan(TAHUN, c.n)}.jpg`, utama);
      for (const pd of c.pendukung ?? []) await unggah(`contoh/${formatKodeLaporan(TAHUN, pd.n)}.jpg`, pd.foto ?? utama);
    }
    console.log(`Foto contoh terunggah: ${terunggah}`);
  }

  // Seed menyisipkan kode eksplisit setelah migrasi menginisialisasi sequence,
  // jadi sinkronkan lagi agar nextval berikutnya tidak bentrok.
  for (const [seq, tabel] of [
    ["kode_aduan_seq", "aduan"],
    ["kode_laporan_seq", "laporan"],
  ] as const) {
    await db.execute(
      sql.raw(
        `select setval('public.${seq}', greatest(coalesce(max(substring(kode from '[0-9]+$')::int), 0), 1), max(substring(kode from '[0-9]+$')::int) is not null) from public.${tabel}`,
      ),
    );
  }
}

/**
 * Lengkapi aduan contoh yang sudah melewati tahap bukti dengan foto dan hasil pemeriksaan. Hanya menyentuh kode di
 * `BUKTI_CONTOH`, dan hanya bila aduan itu belum punya bukti sama sekali. Aman diulang. Mengembalikan kode yang ditambah.
 */
export async function lengkapiBuktiContoh(db: Db, storage?: StorageAdmin): Promise<string[]> {
  const { aduan, bukti, riwayatStatus, sengketa } = schema;
  const ditambah: string[] = [];
  for (const c of BUKTI_CONTOH) {
    const kode = formatKodeAduan(c.n);
    const path = `contoh/${kode}.jpg`;
    const hasil = await db.transaction(async (tx) => {
      const [a] = await tx.select().from(aduan).where(eq(aduan.kode, kode)).for("update");
      const keputusan =
        a?.status === "perlu_tinjau_bukti" ? "perlu_tinjau" : a?.status === "selesai" || a?.status === "selesai_terverifikasi" ? "lolos" : null;
      if (!a?.petugasId || !keputusan) return false;
      const unggah = async () => {
        if (!storage) return;
        const isi = readFileSync(new URL(`${c.foto}.jpg`, DIR_FOTO));
        const { error } = await storage.from("bukti").upload(path, isi, { contentType: "image/jpeg", upsert: true });
        if (error) throw new Error(`Gagal unggah ${path}: ${error.message}`);
      };
      const ada = await tx.select({ fotoPath: bukti.fotoPath }).from(bukti).where(eq(bukti.aduanId, a.id));
      if (ada.length) {
        // Baris contoh sudah ada (mis. seed sebelumnya tanpa storage): pastikan berkasnya ada. Bukti asli tidak disentuh.
        if (ada.some((b) => b.fotoPath === path)) await unggah();
        return false;
      }
      const [r] = await tx
        .select({ pada: riwayatStatus.dibuatPada })
        .from(riwayatStatus)
        .where(and(eq(riwayatStatus.aduanId, a.id), eq(riwayatStatus.ke, "menunggu_cek_bukti")))
        .orderBy(desc(riwayatStatus.dibuatPada))
        .limit(1);
      if (!r) return false;
      await unggah(); // foto dulu, baru baris: baris tidak pernah menunjuk berkas yang tidak ada
      const { cek } = periksaSistemBukti({ mobile: true, akurasiM: c.akurasiM, jarakM: c.jarakM, akurasiMaksM: 50, radiusM: 30, sekarang: r.pada });
      const [b] = await tx
        .insert(bukti)
        .values({
          aduanId: a.id,
          petugasId: a.petugasId,
          fotoPath: path,
          // Geser ke utara sejauh jarak contoh (1 derajat lintang = 111.320 m).
          lokasi: { x: a.lokasi.x, y: a.lokasi.y + c.jarakM / 111_320 },
          jarakM: c.jarakM,
          akurasiM: c.akurasiM,
          diambilPada: r.pada,
          catatan: CATATAN_BUKTI_CONTOH,
          hasilCek: {
            cek,
            ai: { perbaikanTerlihat: true, keyakinan: c.keyakinan, indikasiEditan: false, jenisIndikasi: "tidak_ada", catatan: c.catatanAi },
          },
          keputusan,
        })
        .returning({ id: bukti.id });
      await tx
        .update(sengketa)
        .set({ buktiId: b.id })
        .where(and(eq(sengketa.aduanId, a.id), eq(sengketa.status, "terbuka"), isNull(sengketa.buktiId)));
      return true;
    });
    if (hasil) ditambah.push(kode);
  }
  return ditambah;
}

/**
 * Seed ke database non-lokal wajib memakai DEMO_PASSWORD sendiri, bukan
 * password bawaan yang tercatat di repo.
 */
export function bolehSeedDenganPassword(url: string, password: string | undefined): boolean {
  try {
    new URL(url);
  } catch {
    return false;
  }
  if (adalahDatabaseLokal(url)) return true;
  return !!password && password !== PASSWORD_DEMO_BAWAAN;
}

async function main() {
  const nextEnv = await import("@next/env");
  const loadEnvConfig = nextEnv.loadEnvConfig ?? nextEnv.default.loadEnvConfig;
  const nodeEnvAwal = process.env.NODE_ENV;
  (process.env as Record<string, string | undefined>).NODE_ENV = "development";
  loadEnvConfig(process.cwd(), true);
  (process.env as Record<string, string | undefined>).NODE_ENV = nodeEnvAwal;

  const wajib = (k: string) => {
    const v = process.env[k];
    if (!v) throw new Error(`Env ${k} belum diisi (lihat .env.example)`);
    return v;
  };
  if (!bolehSeedDenganPassword(wajib("NEXT_PUBLIC_SUPABASE_URL"), process.env.DEMO_PASSWORD)) {
    throw new Error(
      "Seed ke Supabase non-lokal ditolak: set DEMO_PASSWORD yang kuat (bukan password bawaan) di env.",
    );
  }
  const client = postgres(wajib("DATABASE_URL"), { prepare: false, max: 1 });
  const db = drizzle({ client, schema });
  const supabase = createClient(
    wajib("NEXT_PUBLIC_SUPABASE_URL"),
    wajib("SUPABASE_SECRET_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  try {
    await seed(db, supabase.auth.admin, supabase.storage);
    console.log("Seed selesai.");
  } finally {
    await client.end({ timeout: 5 });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
