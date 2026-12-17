import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { aduan, bukti, kategori, kecamatan, laporan, opd, riwayatStatus, sengketa, tanggapan } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { FOTO_PLACEHOLDER } from "@/lib/foto-tampilan";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { getDetailAduan } from "@/server/dal/admin-aduan";
import { ubahStatusAduan, ubahStatusAduanTx } from "@/server/dal/aduan";
import { pathFotoSebelumAduan, pathFotoSebelumBukti, putuskanBukti } from "@/server/dal/bukti";
import { listKandidatSerupa } from "@/server/dal/duplikat";
import { listLaporanMenungguAi, listLaporanSaya } from "@/server/dal/laporan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, hapusLaporanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const K = {
  a: "ADH-F05-001",
  b: "ADH-F05-002",
  c: "ADH-F05-003",
  d: "ADH-F05-004",
  e: "ADH-F05-005",
  f: "ADH-F05-006",
  g: "ADH-F05-007",
  h: "ADH-F05-008",
  rantai: ["ADH-F05-101", "ADH-F05-102", "ADH-F05-103", "ADH-F05-104", "ADH-F05-105", "ADH-F05-106", "ADH-F05-107"],
};
const SEMUA = [K.a, K.b, K.c, K.d, K.e, K.f, K.g, K.h, ...K.rantai];
const id: Record<string, string> = {};
const kodeLaporan: string[] = [];
let sesiAdmin: SesiPengguna;
let sesiWarga: SesiPengguna;
let sesiPetugas: SesiPengguna;
let opdId: string;
let kategoriId: string;
let kecamatanId: string;
let nomor = 0;

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

async function sisipAduan(kode: string, v: Partial<typeof aduan.$inferInsert> = {}) {
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode,
      kategoriId,
      keparahan: 3,
      skorPrioritas: 10,
      status: "menunggu_cek_bukti",
      opdId,
      petugasId: sesiPetugas.id,
      kecamatanId,
      lokasi: { x: 110.61, y: -7.61 },
      ...(v.aduanAsalId ? { jenisUlang: "belum_beres" as const } : {}),
      ...v,
    })
    .returning();
  id[kode] = a.id;
  return a.id;
}

async function sisipLaporan(
  aduanId: string | null,
  v: Partial<typeof laporan.$inferInsert> & { detik?: number } = {},
) {
  const { detik, ...sisa } = v;
  const kode = `LAP-F05-${String(++nomor).padStart(3, "0")}`;
  kodeLaporan.push(kode);
  const [l] = await testDb
    .insert(laporan)
    .values({
      kode,
      aduanId,
      pelaporId: sesiWarga.id,
      peran: "utama",
      fotoPath: `uji/${kode}.jpg`,
      lokasi: { x: 110.61, y: -7.61 },
      statusLaporan: "jadi_aduan",
      dibuatPada: new Date(Date.UTC(2026, 0, 1, 0, 0, detik ?? 0)),
      ...sisa,
    })
    .returning();
  return l;
}

async function sisipBukti(aduanId: string) {
  const [b] = await testDb
    .insert(bukti)
    .values({
      aduanId,
      petugasId: sesiPetugas.id,
      fotoPath: `uji/bukti-${aduanId}.jpg`,
      lokasi: { x: 110.61, y: -7.61 },
      hasilCek: { cek: [], ai: null },
    })
    .returning();
  return b.id;
}

async function bersihkan() {
  await hapusAduanUji(SEMUA);
  await hapusLaporanUji(kodeLaporan);
  kodeLaporan.length = 0;
}

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusAduanUji(SEMUA);
  sesiAdmin = await sesiDari(AKUN_DEMO.admin.email);
  sesiWarga = await sesiDari(AKUN_DEMO.warga.email);
  sesiPetugas = await sesiDari(AKUN_DEMO.petugas.email);
  opdId = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!.id;
  kategoriId = (await testDb.select().from(kategori))[0].id;
  kecamatanId = (await testDb.select().from(kecamatan))[0].id;
}, 60000);

afterAll(async () => {
  await bersihkan();
  await closeTestDb();
});

describe("skema sub-rencana 05", () => {
  it("kolom, indeks, dan batasan baru ada", async () => {
    const kol = await testDb.execute<{ t: string; c: string; n: string }>(
      sql`select table_name t, column_name c, is_nullable n from information_schema.columns where
        (table_name='laporan' and column_name='foto_path')
        or (table_name='sengketa' and column_name in ('bukti_id','diputuskan_oleh','diputuskan_pada'))
        or (table_name='tanggapan' and column_name='laporan_id')
        or (table_name='pengaturan' and column_name='batas_foto_ulang_hari')`,
    );
    expect(kol.length).toBe(6);
    expect(kol.find((x) => x.c === "foto_path")!.n).toBe("YES");
    const idx = await testDb.execute<{ indexname: string }>(
      sql`select indexname from pg_indexes where indexname in ('aduan_aduan_asal_id_idx','sengketa_satu_terbuka_idx','tanggapan_laporan_id_idx')`,
    );
    expect(idx.length).toBe(3);
    const uq = await testDb.execute<{ conname: string }>(
      sql`select conname from pg_constraint where conname = 'tanggapan_aduan_warga_unik'`,
    );
    expect(uq.length).toBe(1);
  });

  it("bacaPengaturan memuat masaTanggapanHari 14 dan batasFotoUlangHari 3", async () => {
    const p = await bacaPengaturan();
    expect(p.masaTanggapanHari).toBe(14);
    expect(p.batasFotoUlangHari).toBe(3);
  });

  it("unik: satu tanggapan per (aduan, warga)", async () => {
    const aid = await sisipAduan(K.a, { status: "selesai" });
    await testDb.insert(tanggapan).values({ aduanId: aid, wargaId: sesiWarga.id, nilai: "beres", bintang: 5 });
    await expect(
      testDb.insert(tanggapan).values({ aduanId: aid, wargaId: sesiWarga.id, nilai: "belum_beres" }),
    ).rejects.toThrow();
    await bersihkan();
  });

  it("unik: satu sengketa terbuka per (aduan, jenis); setelah diputuskan boleh lagi", async () => {
    const aid = await sisipAduan(K.a);
    const [s1] = await testDb.insert(sengketa).values({ aduanId: aid, jenis: "bukti_ragu" }).returning();
    await expect(testDb.insert(sengketa).values({ aduanId: aid, jenis: "bukti_ragu" })).rejects.toThrow();
    // Jenis lain tetap boleh.
    await testDb.insert(sengketa).values({ aduanId: aid, jenis: "keberatan_warga" });
    await testDb.update(sengketa).set({ status: "diputuskan" }).where(eq(sengketa.id, s1.id));
    await testDb.insert(sengketa).values({ aduanId: aid, jenis: "bukti_ragu" });
    await bersihkan();
  });

  it("cleanup helper menghapus tanggapan, sengketa dengan bukti_id, dan laporan terkait", async () => {
    const aid = await sisipAduan(K.a, { status: "selesai" });
    const l = await sisipLaporan(aid);
    const bid = await sisipBukti(aid);
    await testDb.insert(sengketa).values({ aduanId: aid, jenis: "bukti_ragu", buktiId: bid });
    await testDb
      .insert(tanggapan)
      .values({ aduanId: aid, wargaId: sesiWarga.id, nilai: "belum_beres", laporanId: l.id });
    await bersihkan();
    expect(await testDb.select().from(aduan).where(eq(aduan.kode, K.a))).toHaveLength(0);
    expect(await testDb.select().from(tanggapan).where(eq(tanggapan.aduanId, aid))).toHaveLength(0);
  });
});

describe("pathFotoSebelumAduan", () => {
  it("memakai foto laporan utama bila ada", async () => {
    const aid = await sisipAduan(K.a);
    await sisipLaporan(aid, { peran: "pendukung", fotoPath: "uji/pend.jpg", detik: 1 });
    await sisipLaporan(aid, { peran: "utama", fotoPath: "uji/utama.jpg", detik: 5 });
    expect(await pathFotoSebelumAduan(aid)).toBe("uji/utama.jpg");
    await bersihkan();
  });

  it("utama tanpa foto: foto pendukung tertua (dibuat_pada, lalu id)", async () => {
    const aid = await sisipAduan(K.a);
    await sisipLaporan(aid, { peran: "utama", fotoPath: null, detik: 0 });
    await sisipLaporan(aid, { peran: "pendukung", fotoPath: "uji/pend-baru.jpg", detik: 9 });
    await sisipLaporan(aid, { peran: "pendukung", fotoPath: "uji/pend-lama.jpg", detik: 3 });
    expect(await pathFotoSebelumAduan(aid)).toBe("uji/pend-lama.jpg");
    await bersihkan();
  });

  it("hanya aduan asal yang punya foto: ikut rantai aduan_asal_id", async () => {
    const asal = await sisipAduan(K.a, { status: "selesai" });
    await sisipLaporan(asal, { fotoPath: "uji/asal.jpg" });
    const baru = await sisipAduan(K.b, { aduanAsalId: asal });
    await sisipLaporan(baru, { fotoPath: null });
    expect(await pathFotoSebelumAduan(baru)).toBe("uji/asal.jpg");
    await bersihkan();
  });

  it("foto aduan itu sendiri menang atas aduan asal", async () => {
    const asal = await sisipAduan(K.a, { status: "selesai" });
    await sisipLaporan(asal, { fotoPath: "uji/asal.jpg" });
    const baru = await sisipAduan(K.b, { aduanAsalId: asal });
    await sisipLaporan(baru, { peran: "pendukung", fotoPath: "uji/sendiri.jpg" });
    expect(await pathFotoSebelumAduan(baru)).toBe("uji/sendiri.jpg");
    await bersihkan();
  });

  it("tidak ada foto di mana pun: null", async () => {
    const asal = await sisipAduan(K.a);
    await sisipLaporan(asal, { fotoPath: null });
    const baru = await sisipAduan(K.b, { aduanAsalId: asal });
    expect(await pathFotoSebelumAduan(baru)).toBeNull();
    expect(await pathFotoSebelumAduan("00000000-0000-0000-0000-000000000000")).toBeNull();
    await bersihkan();
  });

  it("siklus aduan_asal_id: query berhenti dan hasil benar (penjaga siklus dan batas kedalaman sama-sama menjamin ini; tidak diuji terpisah)", async () => {
    const a = await sisipAduan(K.a);
    const b = await sisipAduan(K.b, { aduanAsalId: a });
    await testDb.update(aduan).set({ aduanAsalId: b, jenisUlang: "belum_beres" }).where(eq(aduan.id, a));
    await sisipLaporan(a, { fotoPath: null });
    expect(await pathFotoSebelumAduan(a)).toBeNull();
    await sisipLaporan(b, { fotoPath: "uji/b.jpg" });
    expect(await pathFotoSebelumAduan(a)).toBe("uji/b.jpg");
    await testDb.update(aduan).set({ aduanAsalId: null, jenisUlang: null }).where(eq(aduan.id, a));
    await bersihkan();
  });

  it("kedalaman maksimal 5 tingkat di atas aduan itu", async () => {
    // rantai[0] terbaru; rantai[i].aduanAsal = rantai[i+1]. Foto hanya di ujung.
    const n = K.rantai.length; // 7 aduan: tingkat 0..6
    for (let i = n - 1; i >= 0; i--) {
      await sisipAduan(K.rantai[i], { aduanAsalId: i === n - 1 ? null : id[K.rantai[i + 1]] });
    }
    await sisipLaporan(id[K.rantai[6]], { fotoPath: "uji/tingkat6.jpg" }); // terlalu dalam
    expect(await pathFotoSebelumAduan(id[K.rantai[0]])).toBeNull();
    await sisipLaporan(id[K.rantai[5]], { fotoPath: "uji/tingkat5.jpg" }); // tepat 5 tingkat
    expect(await pathFotoSebelumAduan(id[K.rantai[0]])).toBe("uji/tingkat5.jpg");
    await bersihkan();
  });

  it("pathFotoSebelumBukti memakai rantai yang sama", async () => {
    const a = await sisipAduan(K.a);
    await sisipLaporan(a, { fotoPath: null });
    await sisipLaporan(a, { peran: "pendukung", fotoPath: "uji/pend.jpg" });
    const bid = await sisipBukti(a);
    expect(await pathFotoSebelumBukti(bid)).toBe("uji/pend.jpg");
    expect(await pathFotoSebelumBukti("00000000-0000-0000-0000-000000000000")).toBeNull();
    await bersihkan();
  });
});

describe("putuskanBukti dan sengketa", () => {
  it("mengisi sengketa.bukti_id", async () => {
    const a = await sisipAduan(K.a);
    await sisipLaporan(a);
    const bid = await sisipBukti(a);
    const r = await putuskanBukti(bid, { tanpaFotoSebelum: true });
    expect(r).toMatchObject({ diputuskan: true, keputusan: "perlu_tinjau" });
    const [s] = await testDb.select().from(sengketa).where(eq(sengketa.aduanId, a));
    expect(s).toMatchObject({ jenis: "bukti_ragu", status: "terbuka", buktiId: bid });
    await bersihkan();
  });

  it("sengketa bukti_ragu terbuka sudah ada: keputusan tidak gagal, sengketa menunjuk bukti dan alasan terbaru", async () => {
    const a = await sisipAduan(K.a);
    await sisipLaporan(a);
    const lama = await sisipBukti(a);
    await testDb
      .insert(sengketa)
      .values({ aduanId: a, jenis: "bukti_ragu", alasan: "lama", buktiId: lama });
    await testDb.update(bukti).set({ keputusan: "perlu_tinjau" }).where(eq(bukti.id, lama));
    const baru = await sisipBukti(a);
    const r = await putuskanBukti(baru, { gagalAi: true });
    expect(r.diputuskan).toBe(true);
    const rows = await testDb.select().from(sengketa).where(eq(sengketa.aduanId, a));
    expect(rows).toHaveLength(1);
    expect(rows[0].buktiId).toBe(baru);
    expect(rows[0].alasan).toMatch(/gagal 3 kali/);
    const [ad] = await testDb.select({ s: aduan.status }).from(aduan).where(eq(aduan.id, a));
    expect(ad.s).toBe("perlu_tinjau_bukti");
    await bersihkan();
  });

  it("aduan tanpa foto utama, ada foto pendukung: bukti tetap diputuskan lewat foto pendukung (tidak tanpaFotoSebelum)", async () => {
    const a = await sisipAduan(K.a);
    await sisipLaporan(a, { fotoPath: null });
    await sisipLaporan(a, { peran: "pendukung", fotoPath: "uji/pend.jpg" });
    const bid = await sisipBukti(a);
    expect(await pathFotoSebelumBukti(bid)).toBe("uji/pend.jpg");
    await bersihkan();
  });
});

describe("ubahStatusAduanTx", () => {
  it("bergabung dengan transaksi pemanggil: rollback membatalkan status dan riwayat", async () => {
    const a = await sisipAduan(K.a, { status: "perlu_tinjau_bukti" });
    const { db } = await import("@/db");
    await expect(
      db.transaction(async (tx) => {
        await ubahStatusAduanTx(tx, { sesi: sesiAdmin }, a, "selesai", "ok");
        throw new Error("batal");
      }),
    ).rejects.toThrow("batal");
    const [ad] = await testDb.select({ s: aduan.status }).from(aduan).where(eq(aduan.id, a));
    expect(ad.s).toBe("perlu_tinjau_bukti");
    expect(await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, a))).toHaveLength(0);
    await bersihkan();
  });

  it("ubahStatusAduan tetap: catatan wajib admin keluar dari perlu_tinjau_bukti; selesai tidak bisa dibuka kembali", async () => {
    const a = await sisipAduan(K.a, { status: "perlu_tinjau_bukti" });
    await expect(ubahStatusAduan({ sesi: sesiAdmin }, a, "selesai")).rejects.toThrow(/Catatan wajib/);
    await ubahStatusAduan({ sesi: sesiAdmin }, a, "selesai", "bukti sah");
    await expect(ubahStatusAduan({ sesi: sesiAdmin }, a, "dibuka_kembali", "x")).rejects.toThrow(/Transisi tidak sah/);
    await expect(ubahStatusAduan({ sesi: sesiAdmin }, a, "selesai_terverifikasi", "x")).rejects.toThrow(
      /Transisi tidak sah/,
    );
    await expect(ubahStatusAduan("sistem", a, "dibuka_kembali")).rejects.toThrow(/Transisi tidak sah/);
    await ubahStatusAduan("sistem", a, "selesai_terverifikasi");
    await bersihkan();
  });
});

describe("laporan tanpa foto", () => {
  it("getDetailAduan: fotoUrl null untuk laporan tanpa foto, URL untuk yang ada", async () => {
    const a = await sisipAduan(K.a, { status: "menunggu_verifikasi", opdId: null, petugasId: null });
    await sisipLaporan(a, { fotoPath: null, detik: 0 });
    await sisipLaporan(a, { peran: "pendukung", fotoPath: "uji/ada.jpg", detik: 1 });
    const d = await getDetailAduan(sesiAdmin, a, {
      urlFoto: async (paths) => Object.fromEntries(paths.map((p) => [p, `https://x/${p}`])),
    });
    expect(d!.laporan.map((l) => l.fotoUrl)).toEqual([null, "https://x/uji/ada.jpg"]);
    expect(FOTO_PLACEHOLDER).toBe("/placeholder-foto.svg");
    await bersihkan();
  });

  it("getDetailAduan: kandidat duplikat tanpa foto tidak merusak, dan tidak ada path null ke penanda tangan", async () => {
    const a = await sisipAduan(K.a, { status: "menunggu_verifikasi", opdId: null, petugasId: null });
    const m = await sisipAduan(K.b, { status: "dikerjakan" });
    await sisipLaporan(m, { fotoPath: null });
    await sisipLaporan(a, { fotoPath: null });
    await testDb.execute(
      sql`insert into kandidat_duplikat (aduan_id, aduan_mirip_id, keyakinan, alasan) values (${a}, ${m}, 0.9, 'mirip')`,
    );
    let diminta: string[] = [];
    const d = await getDetailAduan(sesiAdmin, a, {
      urlFoto: async (paths) => {
        diminta = paths;
        return {};
      },
    });
    expect(d!.laporan[0].fotoUrl).toBeNull();
    expect(d!.kandidatDuplikat).toHaveLength(1);
    expect(diminta.every((p) => typeof p === "string" && p.length > 0)).toBe(true);
    await testDb.execute(sql`delete from kandidat_duplikat where aduan_id = ${a}`);
    await bersihkan();
  });

  it("listKandidatSerupa: fotoPath null untuk aduan tanpa foto", async () => {
    const m = await sisipAduan(K.a, { status: "dikerjakan", lokasi: { x: 110.7, y: -7.7 } });
    await sisipLaporan(m, { fotoPath: null, lokasi: { x: 110.7, y: -7.7 } });
    const [kat] = await testDb.select({ kode: kategori.kode }).from(kategori).where(eq(kategori.id, kategoriId));
    const r = await listKandidatSerupa({ lat: -7.7, lng: 110.7 }, kat.kode as never, 50);
    const baris = r.find((x) => x.kode === K.a);
    expect(baris).toBeDefined();
    expect(baris!.fotoPath).toBeNull();
    await bersihkan();
  });

  it("listLaporanSaya memuat laporan tanpa foto", async () => {
    const a = await sisipAduan(K.a, { status: "menunggu_verifikasi", opdId: null, petugasId: null });
    const l = await sisipLaporan(a, { fotoPath: null });
    const r = await listLaporanSaya(sesiWarga);
    expect(r.find((x) => x.kode === l.kode)).toBeDefined();
    await bersihkan();
  });

  it("listLaporanMenungguAi (cron) melewati laporan tanpa foto", async () => {
    const tanpa = await sisipLaporan(null, { fotoPath: null, statusLaporan: "menunggu_ai", detik: 0 });
    const ada = await sisipLaporan(null, { statusLaporan: "menunggu_ai", detik: 1 });
    const kode = (await listLaporanMenungguAi(500)).map((x) => x.kode);
    expect(kode).toContain(ada.kode);
    expect(kode).not.toContain(tanpa.kode);
    await testDb.delete(laporan).where(inArray(laporan.id, [tanpa.id, ada.id]));
    kodeLaporan.length = 0;
  });
});
