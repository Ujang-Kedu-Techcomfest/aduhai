import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { and, eq, sql } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as schema from "../src/db/schema";
import { BOBOT_BAWAAN, hitungSkorPrioritas } from "../src/domain/prioritas";
import { formatKodeAduan, formatKodeLaporan } from "../src/domain/kode";
import { adalahDatabaseLokal } from "../src/lib/db-lokal";
import { AKUN_DEMO, AKUN_DEMO_TAMBAHAN, PASSWORD_DEMO_BAWAAN } from "../src/lib/akun-demo";
import {
  ADUAN_CONTOH,
  ALUR_STATUS,
  KABUPATEN_KOTA,
  KATEGORI,
  KECAMATAN,
  LOKASI_PENTING,
  OPD,
  PERAN_PELAKU,
} from "./data/semarang";

/** Batas 16 kecamatan Kota Semarang (GeoJSON MultiPolygon). Sumber: © kontributor OpenStreetMap (ODbL). */
const BATAS_KECAMATAN: Record<string, unknown> = JSON.parse(
  readFileSync(new URL("./data/batas-kecamatan.json", import.meta.url), "utf8"),
);

type Db = PostgresJsDatabase<typeof schema>;
export type AuthAdmin = SupabaseClient["auth"]["admin"];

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

export async function seed(db: Db, authAdmin: AuthAdmin): Promise<void> {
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
  }

  // OPD dan relasi kategori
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
    }
  }

  // Akun demo: auth user + profil
  const akun = [
    { ...AKUN_DEMO.warga, role: "warga" as const, opdSingkatan: null },
    { ...AKUN_DEMO.admin, role: "admin" as const, opdSingkatan: null },
    ...AKUN_DEMO_TAMBAHAN,
  ];
  const idPerEmail = new Map<string, string>();
  for (const a of akun) {
    const id = await pastikanUserAuth(authAdmin, a.email, a.password);
    idPerEmail.set(a.email, id);
    const opdIdAkun = a.opdSingkatan ? opdId.get(a.opdSingkatan)! : null;
    await db
      .insert(profil)
      .values({ id, nama: a.nama, role: a.role, opdId: opdIdAkun })
      .onConflictDoUpdate({
        target: profil.id,
        set: { nama: a.nama, role: a.role, opdId: opdIdAkun, aktif: true },
      });
  }
  const wargaId = idPerEmail.get(AKUN_DEMO.warga.email)!;
  const operatorPerOpd = new Map<string, string>();
  const petugasPerOpd = new Map<string, string>();
  for (const a of AKUN_DEMO_TAMBAHAN) {
    const id = idPerEmail.get(a.email)!;
    (a.role === "operator" ? operatorPerOpd : petugasPerOpd).set(a.opdSingkatan, id);
  }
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
    const alur = ALUR_STATUS[c.status];
    const sudahDisposisi = alur.includes("didisposisikan");
    const sudahDikerjakan = alur.includes("dikerjakan");
    const opdSingkatan = sudahDisposisi
      ? OPD.find((o) => (o.kategori as readonly string[]).includes(c.kategori))!.singkatan
      : null;
    const skor = hitungSkorPrioritas(
      {
        keparahan: c.keparahan,
        faktorLokasi: lokPenting.some((l) => jarakM(lokasi, l) <= l.r) ? TAMBAHAN_SKOR_SEED / 30 : 0,
        jumlahPelapor: 1,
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
          petugasId: sudahDikerjakan && opdSingkatan ? (petugasPerOpd.get(opdSingkatan) ?? null) : null,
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
        pelaporId: wargaId,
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
        if (peran === "petugas") return petugasPerOpd.get(opdSingkatan) ?? null;
        return null;
      };
      await tx.insert(schema.riwayatStatus).values(
        alur.map((ke, i) => ({
          aduanId: baru.id,
          dari: i === 0 ? null : alur[i - 1],
          ke,
          oleh: pelaku(ke),
          catatan: "Data contoh seed",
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
  const authAdmin = createClient(
    wajib("NEXT_PUBLIC_SUPABASE_URL"),
    wajib("SUPABASE_SECRET_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  ).auth.admin;
  try {
    await seed(db, authAdmin);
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
