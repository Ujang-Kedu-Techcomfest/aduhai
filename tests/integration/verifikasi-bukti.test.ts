import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { and, asc, eq, sql } from "drizzle-orm";
import { aduan, bukti, kategori, kecamatan, laporan, opd, riwayatStatus, sengketa } from "@/db/schema";
import { AKUN_DEMO, AKUN_DEMO_TAMBAHAN } from "../../scripts/akun-demo";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { catatBuktiMasuk, putuskanBukti } from "@/server/dal/bukti";
import { listPerluTindakLanjutOpd } from "@/server/dal/opd-tugas";
import {
  PESAN_BELUM_ADA_BUKTI,
  PESAN_BUKAN_TINJAU,
  PESAN_SUDAH_DIPUTUSKAN,
  PESAN_VERIFIKASI_TIDAK_ADA,
  getVerifikasiBukti,
  listVerifikasiBukti,
  putuskanVerifikasiBukti,
} from "@/server/dal/verifikasi-bukti";
import { skemaPutuskanVerifikasiBukti } from "@/server/skema-aksi";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const KODE = ["ADH-VRB-001", "ADH-VRB-002", "ADH-VRB-003", "ADH-VRB-004", "ADH-VRB-005"];
let admin: SesiPengguna;
let operatorDpu: SesiPengguna;
let operatorDishub: SesiPengguna;
let petugas: SesiPengguna;
let warga: SesiPengguna;
let opdId: string;
let kategoriId: string;
let kecamatanId: string;
const id: Record<string, string> = {};
const buktiId: Record<string, string> = {};
const sengId: Record<string, string> = {};

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

/** Aduan `perlu_tinjau_bukti` + satu bukti + sengketa terbuka. */
async function buat(
  kode: string,
  o: { alamat?: string; hasilCek?: unknown; status?: "perlu_tinjau_bukti" | "selesai"; tanpaBukti?: boolean; tautBukti?: boolean } = {},
) {
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode,
      kategoriId,
      keparahan: 3,
      skorPrioritas: 10,
      status: o.status ?? "perlu_tinjau_bukti",
      alamat: o.alamat ?? "Jl. Uji Verifikasi",
      opdId,
      petugasId: petugas.id,
      kecamatanId,
      lokasi: { x: 110.6, y: -7.6 },
    })
    .returning();
  id[kode] = a.id;
  await testDb.insert(laporan).values({
    kode: kode.replace("ADH", "LPR"),
    aduanId: a.id,
    pelaporId: warga.id,
    peran: "utama",
    fotoPath: `uji/${kode}.jpg`,
    lokasi: { x: 110.6, y: -7.6 },
    statusLaporan: "jadi_aduan",
  });
  if (!o.tanpaBukti) {
    const [b] = await testDb
      .insert(bukti)
      .values({
        aduanId: a.id,
        petugasId: petugas.id,
        fotoPath: `uji/${kode}-bukti.jpg`,
        lokasi: { x: 110.6, y: -7.6 },
        jarakM: 5,
        akurasiM: 8,
        hasilCek: o.hasilCek ?? { cek: [{ kode: "lokasi", lolos: true, pesan: "ok" }], ai: null },
        keputusan: "perlu_tinjau",
      })
      .returning();
    buktiId[kode] = b.id;
  }
  const [s] = await testDb
    .insert(sengketa)
    .values({
      aduanId: a.id,
      jenis: "bukti_ragu",
      alasan: "AI ragu",
      buktiId: o.tautBukti === false ? null : (buktiId[kode] ?? null),
    })
    .returning();
  sengId[kode] = s.id;
}
const statusAduan = async (k: string) => (await testDb.select().from(aduan).where(eq(aduan.id, id[k])))[0];
const sengketaBaris = async (k: string) => (await testDb.select().from(sengketa).where(eq(sengketa.id, sengId[k])))[0];
const buktiBaris = async (k: string) => (await testDb.select().from(bukti).where(eq(bukti.id, buktiId[k])))[0];

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusAduanUji(KODE);
  admin = await sesiDari(AKUN_DEMO.admin.email);
  operatorDpu = await sesiDari(AKUN_DEMO.operator.email);
  operatorDishub = await sesiDari(AKUN_DEMO_TAMBAHAN.find((a) => a.opdSingkatan === "Dishub" && a.role === "operator")!.email);
  petugas = await sesiDari(AKUN_DEMO.petugas.email);
  warga = await sesiDari(AKUN_DEMO.warga.email);
  opdId = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!.id;
  kategoriId = (await testDb.select().from(kategori))[0].id;
  kecamatanId = (await testDb.select().from(kecamatan))[0].id;
}, 60000);
afterEach(async () => {
  await hapusAduanUji(KODE);
});
afterAll(async () => {
  await hapusAduanUji(KODE);
  await closeTestDb();
});

describe("putuskanVerifikasiBukti", () => {
  it("sahkan: aduan selesai, bukti lolos, sengketa diputuskan, catatan di riwayat", async () => {
    await buat(KODE[0]);
    const r = await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "sahkan", catatan: "  Foto jelas.  " });
    expect(r).toEqual({ ok: true });
    expect((await statusAduan(KODE[0])).status).toBe("selesai");
    expect((await buktiBaris(KODE[0])).keputusan).toBe("lolos");
    const s = await sengketaBaris(KODE[0]);
    expect(s).toMatchObject({ status: "diputuskan", keputusan: "sahkan", catatanAdmin: "Foto jelas.", diputuskanOleh: admin.id });
    expect(s.diputuskanPada).toBeInstanceOf(Date);
    const [rw] = await testDb
      .select()
      .from(riwayatStatus)
      .where(and(eq(riwayatStatus.aduanId, id[KODE[0]]), eq(riwayatStatus.ke, "selesai")));
    expect(rw.catatan).toBe("Foto jelas.");
    expect(rw.oleh).toBe(admin.id);
  });

  it("foto ulang: status, target hari ini + 3, bukti gagal, tampil di operator OPD sendiri saja", async () => {
    await buat(KODE[0]);
    const r = await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "foto_ulang", catatan: "Kurang jelas, ulangi." });
    expect(r).toEqual({ ok: true });
    const a = await statusAduan(KODE[0]);
    expect(a.status).toBe("foto_ulang");
    expect(a.targetSelesai).toBe(tambahHari(hariIniJakarta(), 3));
    expect((await buktiBaris(KODE[0])).keputusan).toBe("gagal");
    expect(await sengketaBaris(KODE[0])).toMatchObject({ status: "diputuskan", keputusan: "foto_ulang", catatanAdmin: "Kurang jelas, ulangi." });

    const milikDpu = (await listPerluTindakLanjutOpd(operatorDpu)).find((x) => x.aduanId === id[KODE[0]]);
    expect(milikDpu).toMatchObject({
      kode: KODE[0],
      catatanAdmin: "Kurang jelas, ulangi.",
      petugasNama: petugas.nama,
      sisaHari: 3,
      targetSelesai: a.targetSelesai,
    });
    expect((await listPerluTindakLanjutOpd(operatorDishub)).some((x) => x.aduanId === id[KODE[0]])).toBe(false);
  });

  it("catatan kosong, 4, dan 501 karakter ditolak (DAL dan skema aksi); 5 dan 500 diterima skema", async () => {
    await buat(KODE[0]);
    for (const catatan of ["", "    ", "abcd", "x".repeat(501)]) {
      const r = await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "sahkan", catatan });
      expect(r.ok).toBe(false);
      expect(skemaPutuskanVerifikasiBukti.safeParse({ sengketaId: sengId[KODE[0]], keputusan: "sahkan", catatan }).success).toBe(false);
    }
    expect((await statusAduan(KODE[0])).status).toBe("perlu_tinjau_bukti");
    expect((await sengketaBaris(KODE[0])).status).toBe("terbuka");
    for (const catatan of ["abcde", "x".repeat(500)]) {
      expect(skemaPutuskanVerifikasiBukti.safeParse({ sengketaId: sengId[KODE[0]], keputusan: "sahkan", catatan }).success).toBe(true);
    }
  });

  it("dua admin bersamaan: satu berhasil, satu menerima pesan sudah diputuskan", async () => {
    await buat(KODE[0]);
    const [x, y] = await Promise.all([
      putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "sahkan", catatan: "Sahkan saja." }),
      putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "foto_ulang", catatan: "Ulangi foto." }),
    ]);
    const hasil = [x, y];
    expect(hasil.filter((h) => h.ok)).toHaveLength(1);
    expect(hasil.find((h) => !h.ok)).toEqual({ ok: false, pesan: PESAN_SUDAH_DIPUTUSKAN });
    const rw = await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, id[KODE[0]]));
    expect(rw.filter((r) => r.dari === "perlu_tinjau_bukti")).toHaveLength(1);
  });

  it("memutuskan ulang yang sudah diputuskan: pesan sudah diputuskan", async () => {
    await buat(KODE[0]);
    await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "sahkan", catatan: "Sudah benar." });
    const r = await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "foto_ulang", catatan: "Ubah pikiran." });
    expect(r).toEqual({ ok: false, pesan: PESAN_SUDAH_DIPUTUSKAN });
  });

  it("role lain mendapat AksesDitolakError di semua fungsi", async () => {
    await buat(KODE[0]);
    for (const s of [operatorDpu, petugas, warga]) {
      await expect(putuskanVerifikasiBukti(s, { sengketaId: sengId[KODE[0]], keputusan: "sahkan", catatan: "Catatan uji." })).rejects.toBeInstanceOf(AksesDitolakError);
      await expect(listVerifikasiBukti(s, { status: "terbuka" })).rejects.toBeInstanceOf(AksesDitolakError);
      await expect(getVerifikasiBukti(s, sengId[KODE[0]])).rejects.toBeInstanceOf(AksesDitolakError);
    }
    for (const s of [admin, petugas, warga]) {
      await expect(listPerluTindakLanjutOpd(s)).rejects.toBeInstanceOf(AksesDitolakError);
    }
    expect((await statusAduan(KODE[0])).status).toBe("perlu_tinjau_bukti");
  });

  it("sengketa tidak ada, bukan uuid, atau jenis lain: pesan tidak ditemukan tanpa error DB", async () => {
    await buat(KODE[0]);
    const [lain] = await testDb.insert(sengketa).values({ aduanId: id[KODE[0]], jenis: "keberatan_warga", alasan: "x" }).returning();
    for (const sid of ["bukan-uuid", "00000000-0000-4000-8000-000000000000", lain.id]) {
      const r = await putuskanVerifikasiBukti(admin, { sengketaId: sid, keputusan: "sahkan", catatan: "Catatan uji." });
      expect(r).toEqual({ ok: false, pesan: PESAN_VERIFIKASI_TIDAK_ADA });
      expect(await getVerifikasiBukti(admin, sid)).toBeNull();
    }
    expect((await statusAduan(KODE[0])).status).toBe("perlu_tinjau_bukti");
  });

  it("sengketa terbuka tetapi aduan sudah tidak perlu_tinjau_bukti: ditolak, tidak ada yang berubah", async () => {
    await buat(KODE[0], { status: "selesai" });
    const r = await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "foto_ulang", catatan: "Catatan uji." });
    expect(r).toEqual({ ok: false, pesan: PESAN_BUKAN_TINJAU });
    expect((await statusAduan(KODE[0])).status).toBe("selesai");
    expect((await sengketaBaris(KODE[0])).status).toBe("terbuka");
    expect((await buktiBaris(KODE[0])).keputusan).toBe("perlu_tinjau");
  });

  it("bukti_id null memakai bukti terbaru; tanpa bukti: sahkan ditolak, foto ulang tetap bisa", async () => {
    await buat(KODE[0], { tautBukti: false });
    const r = await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "foto_ulang", catatan: "Ulangi foto." });
    expect(r).toEqual({ ok: true });
    expect((await buktiBaris(KODE[0])).keputusan).toBe("gagal");

    await buat(KODE[1], { tanpaBukti: true });
    expect(await getVerifikasiBukti(admin, sengId[KODE[1]])).toMatchObject({ bukti: null });
    const r2 = await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[1]], keputusan: "sahkan", catatan: "Disahkan manual." });
    expect(r2).toEqual({ ok: false, pesan: PESAN_BELUM_ADA_BUKTI });
    expect((await statusAduan(KODE[1])).status).toBe("perlu_tinjau_bukti");
    expect((await sengketaBaris(KODE[1])).status).toBe("terbuka");
    const r3 = await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[1]], keputusan: "foto_ulang", catatan: "Belum ada foto." });
    expect(r3).toEqual({ ok: true });
    expect((await statusAduan(KODE[1])).status).toBe("foto_ulang");
  });

  it("dua bukti dan bukti_id null: hanya yang terbaru diputuskan dan id-nya disimpan di sengketa", async () => {
    await buat(KODE[0], { tautBukti: false });
    const [lama] = await testDb.select().from(bukti).where(eq(bukti.aduanId, id[KODE[0]]));
    await testDb.update(bukti).set({ diambilPada: sql`now() - interval '2 hours'` }).where(eq(bukti.id, lama.id));
    const [baru] = await testDb
      .insert(bukti)
      .values({
        aduanId: id[KODE[0]],
        petugasId: petugas.id,
        fotoPath: "uji/terbaru.jpg",
        lokasi: { x: 110.6, y: -7.6 },
        jarakM: 5,
        akurasiM: 8,
        hasilCek: { cek: [], ai: null },
        keputusan: "perlu_tinjau",
      })
      .returning();
    expect((await sengketaBaris(KODE[0])).buktiId).toBeNull();
    expect(await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "sahkan", catatan: "Disahkan." })).toEqual({ ok: true });
    const semua = await testDb.select().from(bukti).where(eq(bukti.aduanId, id[KODE[0]]));
    expect(semua.find((b) => b.id === baru.id)!.keputusan).toBe("lolos");
    expect(semua.find((b) => b.id === lama.id)!.keputusan).toBe("perlu_tinjau");
    expect((await sengketaBaris(KODE[0])).buktiId).toBe(baru.id);
  });

  it("sengketa menunjuk bukti aduan lain: sahkan ditolak, tidak ada bukti yang disentuh", async () => {
    await buat(KODE[0]);
    await buat(KODE[1]);
    await testDb.update(sengketa).set({ buktiId: buktiId[KODE[1]] }).where(eq(sengketa.id, sengId[KODE[0]]));
    expect(await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "sahkan", catatan: "Disahkan." })).toEqual({ ok: false, pesan: PESAN_BELUM_ADA_BUKTI });
    expect((await statusAduan(KODE[0])).status).toBe("perlu_tinjau_bukti");
    expect((await buktiBaris(KODE[1])).keputusan).toBe("perlu_tinjau");
    expect((await buktiBaris(KODE[0])).keputusan).toBe("perlu_tinjau");
  });

  it("setelah foto ulang petugas kirim bukti lagi dan sengketa baru terbentuk", async () => {
    await buat(KODE[0]);
    await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "foto_ulang", catatan: "Ulangi foto." });
    const baru = await catatBuktiMasuk(petugas, {
      aduanId: id[KODE[0]],
      fotoPath: "uji/ulang.jpg",
      titik: { lat: -7.6, lng: 110.6 },
      jarakM: 3,
      akurasiM: 5,
      catatan: null,
      cek: [],
    });
    await putuskanBukti(baru, { tanpaFotoSebelum: true });
    const semua = await testDb.select().from(sengketa).where(eq(sengketa.aduanId, id[KODE[0]])).orderBy(asc(sengketa.dibuatPada));
    expect(semua).toHaveLength(2);
    expect(semua.filter((s) => s.status === "terbuka")).toHaveLength(1);
    expect(semua.find((s) => s.status === "terbuka")!.buktiId).toBe(baru);
    expect((await statusAduan(KODE[0])).status).toBe("perlu_tinjau_bukti");
  });
});

describe("listVerifikasiBukti dan getVerifikasiBukti", () => {
  it("terbuka tertua dulu, diputuskan terbaru dulu, dipisah menurut status", async () => {
    await buat(KODE[0]);
    await buat(KODE[1]);
    await testDb.update(sengketa).set({ dibuatPada: sql`now() - interval '1 day'` }).where(eq(sengketa.id, sengId[KODE[1]]));
    const terbuka = (await listVerifikasiBukti(admin, { status: "terbuka" })).filter((x) => KODE.includes(x.aduan.kode));
    expect(terbuka.map((x) => x.aduan.kode)).toEqual([KODE[1], KODE[0]]);
    expect(terbuka[0]).toMatchObject({ petugasNama: petugas.nama, alasan: "AI ragu", keputusan: null, diputuskanPada: null });
    await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[1]], keputusan: "sahkan", catatan: "Sahkan ini." });
    await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[0]], keputusan: "foto_ulang", catatan: "Ulangi ini." });
    const sudah = (await listVerifikasiBukti(admin, { status: "diputuskan" })).filter((x) => KODE.includes(x.aduan.kode));
    expect(sudah.map((x) => x.aduan.kode)).toEqual([KODE[0], KODE[1]]);
    expect(sudah.map((x) => x.keputusan)).toEqual(["foto_ulang", "sahkan"]);
  });

  it("petugasNama: pengirim bukti bila tertaut, petugas aduan bila bukti belum tertaut", async () => {
    const lain = await sesiDari(AKUN_DEMO_TAMBAHAN.find((a) => a.opdSingkatan === "Dishub" && a.role === "petugas")!.email);
    expect(lain.id).not.toBe(petugas.id);
    await buat(KODE[0]);
    await testDb.update(bukti).set({ petugasId: lain.id }).where(eq(bukti.id, buktiId[KODE[0]]));
    await buat(KODE[1], { tautBukti: false });
    await testDb.update(bukti).set({ petugasId: lain.id }).where(eq(bukti.id, buktiId[KODE[1]]));
    const daftar = (await listVerifikasiBukti(admin, { status: "terbuka" })).filter((x) => KODE.includes(x.aduan.kode));
    expect(daftar.find((x) => x.aduan.kode === KODE[0])!.petugasNama).toBe(lain.nama);
    expect(daftar.find((x) => x.aduan.kode === KODE[1])!.petugasNama).toBe(petugas.nama);
    expect((await getVerifikasiBukti(admin, sengId[KODE[0]]))!.petugasNama).toBe(lain.nama);
    expect((await getVerifikasiBukti(admin, sengId[KODE[1]]))!.petugasNama).toBe(petugas.nama);
  });

  it("cari pada kode dan alamat; wildcard LIKE di-escape", async () => {
    await buat(KODE[0], { alamat: "Jl. Mawar 100%_aman" });
    await buat(KODE[1], { alamat: "Jl. Melati 100 xaman" });
    const cari = async (c: string) =>
      (await listVerifikasiBukti(admin, { status: "terbuka", cari: c })).filter((x) => KODE.includes(x.aduan.kode)).map((x) => x.aduan.kode);
    expect(await cari("vrb-002")).toEqual([KODE[1]]);
    expect(await cari("mawar")).toEqual([KODE[0]]);
    expect(await cari("%")).toEqual([KODE[0]]);
    expect(await cari("_")).toEqual([KODE[0]]);
    expect(await cari("100%_aman")).toEqual([KODE[0]]);
    expect(await cari("\\")).toEqual([]);
  });

  it("detail: bukti, parse aman hasil_cek, URL gagal menjadi null, diputuskan oleh", async () => {
    await buat(KODE[0], { hasilCek: "rusak" });
    const rusak = await getVerifikasiBukti(admin, sengId[KODE[0]], { urlFoto: async () => ({}) });
    expect(rusak!.bukti).toMatchObject({ cek: [], ai: null, jarakM: 5, akurasiM: 8, fotoUrl: null });
    expect(rusak!.fotoSebelumUrl).toBeNull();
    expect(rusak!.diputuskanOlehNama).toBeNull();

    await buat(KODE[1], { hasilCek: { cek: "bukan-array", ai: { aneh: 1 } } });
    expect((await getVerifikasiBukti(admin, sengId[KODE[1]]))!.bukti).toMatchObject({ cek: [], ai: null });

    await buat(KODE[2], { hasilCek: { cek: [{ kode: "lokasi", lolos: false, pesan: "Jauh" }], ai: null } });
    const lempar = await getVerifikasiBukti(admin, sengId[KODE[2]], {
      urlFoto: async () => {
        throw new Error("storage mati");
      },
    });
    expect(lempar!.bukti!.fotoUrl).toBeNull();
    expect(lempar!.fotoSebelumUrl).toBeNull();
    expect(lempar!.bukti!.cek).toEqual([{ kode: "lokasi", lolos: false, pesan: "Jauh" }]);

    const dipanggil: Array<[string, string[]]> = [];
    await getVerifikasiBukti(admin, sengId[KODE[2]], {
      urlFoto: async (b, p) => {
        dipanggil.push([b, p]);
        return Object.fromEntries(p.map((x) => [x, `https://u/${x}`]));
      },
    });
    expect(dipanggil).toEqual(expect.arrayContaining([["bukti", [`uji/${KODE[2]}-bukti.jpg`]], ["laporan", [`uji/${KODE[2]}.jpg`]]]));

    await putuskanVerifikasiBukti(admin, { sengketaId: sengId[KODE[2]], keputusan: "sahkan", catatan: "Sudah oke." });
    const d = await getVerifikasiBukti(admin, sengId[KODE[2]]);
    expect(d).toMatchObject({ catatanAdmin: "Sudah oke.", diputuskanOlehNama: admin.nama, keputusan: "sahkan" });
  });
});
