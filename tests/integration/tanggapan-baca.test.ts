import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { aduan, bukti, kategori, kecamatan, laporan, opd, profil, riwayatStatus, tanggapan } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { getDetailAduan } from "@/server/dal/admin-aduan";
import { buatProfilWarga } from "@/server/dal/profil";
import { getVerifikasiPerbaikan, listVerifikasiPerbaikan } from "@/server/dal/tanggapan";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const KODE = Array.from({ length: 9 }, (_, i) => `ADH-TGB-00${i + 1}`);
const HARI = 24 * 3600 * 1000;
let warga: SesiPengguna;
let lain: SesiPengguna;
let asing: SesiPengguna;
let admin: SesiPengguna;
let operatorDpu: SesiPengguna;
let petugas: SesiPengguna;
let opdId: string;
let kategoriId: string;
let kecamatanId: string;
const userSementara: string[] = [];
const id: Record<string, string> = {};
// URL memuat bucket supaya test memastikan foto sebelum (laporan) dan sesudah (bukti) dari bucket yang benar.
const urlStub = async (bucket: string, paths: string[]) => Object.fromEntries(paths.map((p) => [p, `https://x/${bucket}/${p}`]));

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}
async function userBaru(nama: string): Promise<SesiPengguna> {
  const { data, error } = await auth.createUser({
    email: `tgb-${crypto.randomUUID()}@aduhai.test`,
    password: "rahasia-123456",
    email_confirm: true,
  });
  if (error) throw error;
  userSementara.push(data.user.id);
  await buatProfilWarga(data.user.id, nama);
  return { id: data.user.id, role: "warga", opdId: null, nama };
}

/** Aduan berstatus `selesai` (atau lain) yang selesai `hariLalu` hari yang lalu (null = tanpa riwayat selesai). */
async function buat(
  kode: string,
  o: { status?: "selesai" | "selesai_terverifikasi" | "dikerjakan" | "ditolak"; hariLalu?: number | null; offsetDetik?: number; asalId?: string; dibuat?: Date } = {},
) {
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode,
      kategoriId,
      keparahan: 3,
      skorPrioritas: 42,
      status: o.status ?? "selesai",
      alamat: `Jl. ${kode}`,
      opdId,
      petugasId: petugas.id,
      kecamatanId,
      lokasi: { x: 110.6, y: -7.6 },
      aduanAsalId: o.asalId,
      jenisUlang: o.asalId ? "belum_beres" : undefined,
      ...(o.dibuat ? { dibuatPada: o.dibuat } : {}),
    })
    .returning();
  id[kode] = a.id;
  if (o.hariLalu !== null) {
    const pada = new Date(Date.now() - (o.hariLalu ?? 1) * HARI + (o.offsetDetik ?? 0) * 1000);
    await testDb.insert(riwayatStatus).values({ aduanId: a.id, dari: "menunggu_cek_bukti", ke: "selesai", dibuatPada: pada });
  }
  return a.id;
}
let nLap = 0;
async function lap(kode: string, pelaporId: string, peran: "utama" | "pendukung", o: { foto?: string | null; deskripsi?: string } = {}) {
  nLap++;
  const [l] = await testDb
    .insert(laporan)
    .values({
      kode: `LPR-TGB-${String(nLap).padStart(3, "0")}`,
      aduanId: id[kode],
      pelaporId,
      peran,
      fotoPath: o.foto === undefined ? `uji/${kode}-${nLap}.jpg` : o.foto,
      lokasi: { x: 110.6, y: -7.6 },
      deskripsi: o.deskripsi,
      statusLaporan: "jadi_aduan",
    })
    .returning();
  return l;
}
async function nilai(kode: string, wargaId: string, n: "beres" | "belum_beres", bintang: number | null, komentar?: string) {
  await testDb.insert(tanggapan).values({ aduanId: id[kode], wargaId, nilai: n, bintang, komentar, lokasi: { x: 110.6, y: -7.6 } });
}
async function buktiLolos(kode: string, o: { ai?: unknown; keputusan?: "lolos" | "perlu_tinjau" | "gagal"; menitLalu?: number } = {}) {
  await testDb.insert(bukti).values({
    aduanId: id[kode],
    petugasId: petugas.id,
    fotoPath: `uji/${kode}-bukti-${o.menitLalu ?? 0}.jpg`,
    lokasi: { x: 110.6, y: -7.6 },
    jarakM: 7.5,
    akurasiM: 8,
    hasilCek: { cek: [], ai: o.ai ?? null },
    keputusan: o.keputusan ?? "lolos",
    diambilPada: new Date(Date.now() - (o.menitLalu ?? 0) * 60000),
  });
}
const ai = (keyakinan: number) => ({
  perbaikanTerlihat: true,
  keyakinan,
  indikasiEditan: false,
  jenisIndikasi: "tidak_ada",
  catatan: "ok",
});

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusAduanUji(KODE);
  warga = await sesiDari(AKUN_DEMO.warga.email);
  admin = await sesiDari(AKUN_DEMO.admin.email);
  operatorDpu = await sesiDari(AKUN_DEMO.operator.email);
  petugas = await sesiDari(AKUN_DEMO.petugas.email);
  lain = await userBaru("Warga Lain Rahasia");
  asing = await userBaru("Warga Asing");
  opdId = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!.id;
  kategoriId = (await testDb.select().from(kategori))[0].id;
  kecamatanId = (await testDb.select().from(kecamatan))[0].id;
}, 60000);
afterEach(async () => {
  await hapusAduanUji(KODE);
});
afterAll(async () => {
  await hapusAduanUji(KODE);
  for (const u of userSementara) {
    await testDb.delete(laporan).where(eq(laporan.pelaporId, u));
    await testDb.delete(profil).where(eq(profil.id, u));
    await auth.deleteUser(u).catch(() => {});
  }
  await closeTestDb();
});

const milikUji = async (s: SesiPengguna, tab: "perlu_dinilai" | "semua" = "semua") =>
  (await listVerifikasiPerbaikan(s, { tab })).filter((x) => KODE.includes(x.kode));

describe("listVerifikasiPerbaikan", () => {
  it("utama dan pendukung melihat, warga lain tidak; satu item bila punya dua baris (utama menang)", async () => {
    await buat(KODE[0]);
    await lap(KODE[0], warga.id, "pendukung");
    await lap(KODE[0], warga.id, "utama");
    await lap(KODE[0], lain.id, "pendukung");
    const w = await milikUji(warga);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({
      aduanId: id[KODE[0]],
      kode: KODE[0],
      alamat: `Jl. ${KODE[0]}`,
      status: "selesai",
      keparahan: 3,
      skor: 42,
      jumlahPelapor: 2,
      peranSaya: "utama",
      bolehMenilai: true,
      tanggapanSaya: null,
      laporanUlang: null,
    });
    expect(w[0].opdNama).toBeTruthy();
    expect(w[0].kategoriNama).toBeTruthy();
    expect(w[0].selesaiPada).toBeInstanceOf(Date);
    expect(w[0].batasTanggapan!.getTime() - w[0].selesaiPada!.getTime()).toBe(14 * HARI);
    expect((await milikUji(lain))[0].peranSaya).toBe("pendukung");
    expect(await milikUji(asing)).toEqual([]);
  });

  it("hanya status selesai/selesai_terverifikasi; laporan ditolak tanpa aduan diabaikan", async () => {
    await buat(KODE[0], { status: "dikerjakan" });
    await lap(KODE[0], warga.id, "utama");
    await buat(KODE[1], { status: "selesai_terverifikasi" });
    await lap(KODE[1], warga.id, "utama");
    await testDb.insert(laporan).values({
      kode: "LPR-TGB-900",
      pelaporId: warga.id,
      peran: "utama",
      lokasi: { x: 110.6, y: -7.6 },
      statusLaporan: "ditolak",
    });
    try {
      const w = await milikUji(warga);
      expect(w.map((x) => x.kode)).toEqual([KODE[1]]);
      expect(w[0].bolehMenilai).toBe(true);
    } finally {
      await testDb.delete(laporan).where(eq(laporan.kode, "LPR-TGB-900"));
    }
  });

  it("batas tepat hari ke-14 memakai jam DB; sudah menilai atau tanpa riwayat selesai: tidak boleh", async () => {
    await buat(KODE[0], { hariLalu: 14, offsetDetik: 60 }); // sisa 60 detik
    await lap(KODE[0], warga.id, "utama");
    await buat(KODE[1], { hariLalu: 14, offsetDetik: -60 }); // lewat 60 detik
    await lap(KODE[1], warga.id, "utama");
    await buat(KODE[2]);
    await lap(KODE[2], warga.id, "utama");
    await nilai(KODE[2], warga.id, "beres", 4, "ok");
    await buat(KODE[3], { hariLalu: null });
    await lap(KODE[3], warga.id, "utama");
    const w = Object.fromEntries((await milikUji(warga)).map((x) => [x.kode, x]));
    expect(w[KODE[0]].bolehMenilai).toBe(true);
    expect(w[KODE[1]].bolehMenilai).toBe(false);
    expect(w[KODE[2]].bolehMenilai).toBe(false);
    expect(w[KODE[2]].tanggapanSaya).toMatchObject({ nilai: "beres", bintang: 4, komentar: "ok" });
    expect(w[KODE[2]].tanggapanSaya!.dibuatPada).toBeInstanceOf(Date);
    expect(w[KODE[3]]).toMatchObject({ selesaiPada: null, batasTanggapan: null, bolehMenilai: false });
    // tab perlu_dinilai memfilter di SQL
    expect((await milikUji(warga, "perlu_dinilai")).map((x) => x.kode)).toEqual([KODE[0]]);
  });

  it("urutan selesaiPada terbaru dulu", async () => {
    await buat(KODE[0], { hariLalu: 5 });
    await buat(KODE[1], { hariLalu: 2 });
    await buat(KODE[2], { hariLalu: 9 });
    for (const k of KODE.slice(0, 3)) await lap(k, warga.id, "utama");
    expect((await milikUji(warga)).map((x) => x.kode)).toEqual([KODE[1], KODE[0], KODE[2]]);
  });

  it("tautan laporan ulang dua arah; beberapa anak: yang terbaru", async () => {
    await buat(KODE[0]);
    await lap(KODE[0], warga.id, "utama");
    await buat(KODE[1], { status: "dikerjakan", asalId: id[KODE[0]], dibuat: new Date(Date.now() - 3 * HARI) });
    await buat(KODE[2], { status: "dikerjakan", asalId: id[KODE[0]], dibuat: new Date(Date.now() - 1 * HARI) });
    const [w] = await milikUji(warga);
    expect(w.laporanUlang).toEqual({ id: id[KODE[2]], kode: KODE[2], status: "dikerjakan" });
    const d = (await getDetailAduan(admin, id[KODE[0]]))!;
    expect(d.aduanAsal).toBeNull();
    expect(d.laporanUlang.map((x) => x.kode)).toEqual([KODE[2], KODE[1]]);
    const anak = (await getDetailAduan(admin, id[KODE[2]]))!;
    expect(anak.aduanAsal).toEqual({ id: id[KODE[0]], kode: KODE[0], jenisUlang: "belum_beres" });
    expect(anak.laporanUlang).toEqual([]);
  });

  it("anak yang ditolak admin tidak tampil sebagai laporan ulang bagi warga (anak sah lebih lama dipilih)", async () => {
    await buat(KODE[0]);
    await lap(KODE[0], warga.id, "utama");
    await buat(KODE[1], { status: "dikerjakan", asalId: id[KODE[0]], dibuat: new Date(Date.now() - 3 * HARI) });
    await buat(KODE[2], { status: "ditolak", asalId: id[KODE[0]], dibuat: new Date(Date.now() - 1 * HARI) });
    expect((await milikUji(warga))[0].laporanUlang).toEqual({ id: id[KODE[1]], kode: KODE[1], status: "dikerjakan" });
    await testDb.update(aduan).set({ status: "ditolak" }).where(eq(aduan.id, id[KODE[1]]));
    expect((await milikUji(warga))[0].laporanUlang).toBeNull();
  });

  it("warga yang bukan warga ditolak", async () => {
    await expect(listVerifikasiPerbaikan(admin, { tab: "semua" })).rejects.toBeInstanceOf(AksesDitolakError);
  });
});

describe("getVerifikasiPerbaikan", () => {
  it("bukan pelapor, tidak ada, bukan uuid, atau status belum selesai: null", async () => {
    await buat(KODE[0]);
    await lap(KODE[0], warga.id, "utama");
    await buat(KODE[1], { status: "dikerjakan" });
    await lap(KODE[1], warga.id, "utama");
    expect(await getVerifikasiPerbaikan(asing, id[KODE[0]])).toBeNull();
    expect(await getVerifikasiPerbaikan(warga, "00000000-0000-4000-8000-000000000000")).toBeNull();
    expect(await getVerifikasiPerbaikan(warga, "bukan-uuid")).toBeNull();
    expect(await getVerifikasiPerbaikan(warga, id[KODE[1]])).toBeNull();
    expect(await getVerifikasiPerbaikan(warga, id[KODE[0]], { urlFoto: urlStub })).not.toBeNull();
  });

  it("foto sebelum/sesudah, jarak, skorAi dibulatkan; bukti lolos terakhir", async () => {
    await buat(KODE[0]);
    await lap(KODE[0], warga.id, "utama", { foto: "uji/sebelum.jpg" });
    await buktiLolos(KODE[0], { ai: ai(0.834), menitLalu: 30 });
    await buktiLolos(KODE[0], { ai: ai(0.912), menitLalu: 10 });
    await buktiLolos(KODE[0], { ai: ai(0.5), keputusan: "gagal", menitLalu: 1 });
    const d = (await getVerifikasiPerbaikan(warga, id[KODE[0]], { urlFoto: urlStub }))!;
    expect(d.fotoSebelumUrl).toBe("https://x/laporan/uji/sebelum.jpg");
    expect(d.fotoSesudahUrl).toBe(`https://x/bukti/uji/${KODE[0]}-bukti-10.jpg`);
    expect(d.jarakM).toBe(7.5);
    expect(d.skorAi).toBe(91);
    expect(d.kode).toBe(KODE[0]);
    expect(d.bolehMenilai).toBe(true);
  });

  it("disahkan admin: ai null -> skorAi null; keyakinan rendah ditampilkan apa adanya", async () => {
    await buat(KODE[0]);
    await lap(KODE[0], warga.id, "utama");
    await buktiLolos(KODE[0], { ai: null });
    expect((await getVerifikasiPerbaikan(warga, id[KODE[0]], { urlFoto: urlStub }))!.skorAi).toBeNull();
    await buat(KODE[1]);
    await lap(KODE[1], warga.id, "utama");
    await buktiLolos(KODE[1], { ai: ai(0.3) });
    expect((await getVerifikasiPerbaikan(warga, id[KODE[1]], { urlFoto: urlStub }))!.skorAi).toBe(30);
  });

  it("foto hilang atau URL gagal: null, tidak melempar", async () => {
    await buat(KODE[0]);
    await lap(KODE[0], warga.id, "utama", { foto: null });
    const d = (await getVerifikasiPerbaikan(warga, id[KODE[0]], { urlFoto: urlStub }))!;
    expect(d).toMatchObject({ fotoSebelumUrl: null, fotoSesudahUrl: null, jarakM: null, skorAi: null });
    await buat(KODE[1]);
    await lap(KODE[1], warga.id, "utama");
    await buktiLolos(KODE[1], { ai: ai(0.8) });
    const gagal = async () => {
      throw new Error("storage mati");
    };
    const e = (await getVerifikasiPerbaikan(warga, id[KODE[1]], { urlFoto: gagal }))!;
    expect(e.fotoSebelumUrl).toBeNull();
    expect(e.fotoSesudahUrl).toBeNull();
    expect(e.skorAi).toBe(80);
  });

  it("ringkasan: beres, belum beres, rata-rata 1 desimal; tanpa identitas pelapor lain", async () => {
    await buat(KODE[0]);
    await lap(KODE[0], warga.id, "utama");
    await lap(KODE[0], lain.id, "pendukung", { deskripsi: "rahasia-deskripsi" });
    const lain2 = await userBaru("Warga Tiga");
    await lap(KODE[0], lain2.id, "pendukung");
    await nilai(KODE[0], lain.id, "beres", 5, "komentar-rahasia");
    await nilai(KODE[0], lain2.id, "beres", 4, "komentar-lain");
    await nilai(KODE[0], asing.id, "beres", 4);
    await nilai(KODE[0], admin.id, "belum_beres", null);
    const d = (await getVerifikasiPerbaikan(warga, id[KODE[0]], { urlFoto: urlStub }))!;
    expect(d.ringkasan).toEqual({ beres: 3, belumBeres: 1, rataBintang: 4.3 });
    const json = JSON.stringify(d);
    for (const rahasia of [lain.id, lain2.id, asing.id, "Warga Lain Rahasia", "komentar-rahasia", "komentar-lain", "rahasia-deskripsi", admin.nama]) {
      expect(json).not.toContain(rahasia);
    }
    expect(d.jumlahPelapor).toBe(3);
    await buat(KODE[1]);
    await lap(KODE[1], warga.id, "utama");
    expect((await getVerifikasiPerbaikan(warga, id[KODE[1]], { urlFoto: urlStub }))!.ringkasan).toEqual({
      beres: 0,
      belumBeres: 0,
      rataBintang: null,
    });
  });
});

describe("getDetailAduan: tanggapan", () => {
  it("ringkasan tanggapan di detail untuk admin, operator, dan petugas", async () => {
    await buat(KODE[0]);
    await lap(KODE[0], warga.id, "utama");
    await nilai(KODE[0], warga.id, "beres", 5);
    await nilai(KODE[0], lain.id, "belum_beres", null, "x");
    for (const s of [admin, operatorDpu, petugas]) {
      const d = (await getDetailAduan(s, id[KODE[0]]))!;
      expect(d.tanggapan).toEqual({ beres: 1, belumBeres: 1, rataBintang: 5 });
      expect(d.aduanAsal).toBeNull();
      expect(d.laporanUlang).toEqual([]);
    }
  });
});
