import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, kategori, kecamatan, opd, profil, riwayatStatus } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { jalankanAksi } from "@/server/aksi";
import { AksesDitolakError } from "@/server/dal/aduan";
import {
  gantiPetugas,
  kembalikanDisposisi,
  listPetugasUntukPenugasan,
  listTugasAktif,
  listTugasMasuk,
  terimaDanTugaskan,
} from "@/server/dal/opd-tugas";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const K = {
  a: "ADH-UOP-001",
  b: "ADH-UOP-002",
  c: "ADH-UOP-003",
  dishub: "ADH-UOP-004",
  aktif: "ADH-UOP-005",
  lewat: "ADH-UOP-006",
  cek: "ADH-UOP-007",
  selesai: "ADH-UOP-008",
  ganti: "ADH-UOP-009",
  salahStatus: "ADH-UOP-010",
};
const SEMUA = Object.values(K);
const id: Record<string, string> = {};
let admin: SesiPengguna;
let opDpu: SesiPengguna;
let opDishub: SesiPengguna;
let petDpu: SesiPengguna;
let petDishub: SesiPengguna;
let opdDpuId: string;
let opdDishubId: string;
let kecId: string;

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

async function dapat(kode: string) {
  return (await testDb.select().from(aduan).where(eq(aduan.id, id[kode])))[0];
}

afterAll(async () => {
  await hapusAduanUji(SEMUA);
  await closeTestDb();
});

describe("operator: tugas masuk, penugasan, kembalikan", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    await hapusAduanUji(SEMUA);
    admin = await sesiDari(AKUN_DEMO.admin.email);
    opDpu = await sesiDari(AKUN_DEMO.operator.email);
    opDishub = await sesiDari("operator.dishub@demo.aduhai.id");
    petDpu = await sesiDari(AKUN_DEMO.petugas.email);
    petDishub = await sesiDari("petugas.dishub@demo.aduhai.id");
    const opds = await testDb.select().from(opd);
    opdDpuId = opds.find((o) => o.singkatan === "DPU")!.id;
    opdDishubId = opds.find((o) => o.singkatan === "Dishub")!.id;
    const kat = (await testDb.select().from(kategori))[0];
    kecId = (await testDb.select().from(kecamatan))[0].id;
    const hari = hariIniJakarta();

    const sisip = async (kode: string, v: Partial<typeof aduan.$inferInsert>, skor: number, y: number) => {
      const [a] = await testDb
        .insert(aduan)
        .values({
          kode,
          kategoriId: kat.id,
          keparahan: 3,
          skorPrioritas: skor,
          status: "didisposisikan",
          opdId: opdDpuId,
          kecamatanId: kecId,
          targetSelesai: tambahHari(hari, 5),
          lokasi: { x: 110.6, y: -7.6 - y / 100 },
          ...v,
        })
        .returning();
      id[kode] = a.id;
    };
    await sisip(K.a, {}, 90, 1);
    await sisip(K.b, {}, 70, 2);
    await sisip(K.c, {}, 80, 3);
    await sisip(K.dishub, { opdId: opdDishubId }, 99, 4);
    await sisip(K.aktif, { status: "dikerjakan", petugasId: petDpu.id }, 10, 5);
    await sisip(K.lewat, { status: "foto_ulang", petugasId: petDpu.id, targetSelesai: tambahHari(hari, -3) }, 10, 6);
    await sisip(K.cek, { status: "menunggu_cek_bukti", petugasId: petDpu.id, targetSelesai: tambahHari(hari, -2) }, 10, 7);
    await sisip(K.selesai, { status: "selesai", petugasId: petDpu.id, targetSelesai: tambahHari(hari, -4) }, 10, 8);
    await sisip(K.ganti, { status: "dikerjakan", petugasId: petDpu.id }, 10, 9);
    await sisip(K.salahStatus, { status: "menunggu_cek_bukti", petugasId: petDpu.id }, 10, 10);
    // Catatan disposisi dari admin.
    await testDb.insert(riwayatStatus).values([
      { aduanId: id[K.a], dari: null, ke: "menunggu_verifikasi", oleh: null },
      { aduanId: id[K.a], dari: "menunggu_verifikasi", ke: "didisposisikan", oleh: admin.id, catatan: "Mohon segera" },
    ]);
  }, 60000);

  it("listTugasMasuk: hanya OPD sesi, skor desc, dengan catatan disposisi", async () => {
    const d = await listTugasMasuk(opDpu);
    const kode = d.map((x) => x.kode);
    expect(kode).not.toContain(K.dishub);
    for (const x of d) expect(x.status).toBe("didisposisikan");
    for (let i = 1; i < d.length; i++) expect(d[i - 1].skorPrioritas).toBeGreaterThanOrEqual(d[i].skorPrioritas);
    expect(kode.indexOf(K.a)).toBeLessThan(kode.indexOf(K.c));
    expect(kode.indexOf(K.c)).toBeLessThan(kode.indexOf(K.b));
    const a = d.find((x) => x.kode === K.a)!;
    expect(a.catatanDisposisi).toBe("Mohon segera");
    expect(a.targetSelesai).toBe(tambahHari(hariIniJakarta(), 5));
    expect(d.find((x) => x.kode === K.b)!.catatanDisposisi).toBeNull();
    const dishub = await listTugasMasuk(opDishub);
    expect(dishub.map((x) => x.kode)).toContain(K.dishub);
    expect(dishub.map((x) => x.kode)).not.toContain(K.a);
  });

  it("listTugasAktif: pengelompokan status, petugasNama, sisaHari", async () => {
    const semua = (await listTugasAktif(opDpu)).map((x) => x.kode);
    expect(semua).toEqual(expect.arrayContaining([K.aktif, K.lewat, K.cek, K.selesai]));
    expect(semua).not.toContain(K.a);
    const dik = await listTugasAktif(opDpu, { status: "dikerjakan" });
    expect(dik.map((x) => x.kode)).toEqual(expect.arrayContaining([K.aktif, K.lewat]));
    expect(dik.map((x) => x.kode)).not.toContain(K.cek);
    const lewat = dik.find((x) => x.kode === K.lewat)!;
    expect(lewat.sisaHari).toBe(-3);
    expect(lewat.petugasNama).toBe(petDpu.nama);
    expect(dik.find((x) => x.kode === K.aktif)!.sisaHari).toBe(5);
    const cek = await listTugasAktif(opDpu, { status: "menunggu_cek" });
    expect(cek.map((x) => x.kode)).toContain(K.cek);
    // Dibekukan seperti petugas: target sudah lewat tetapi sisaHari null.
    expect(cek.find((x) => x.kode === K.cek)!.sisaHari).toBeNull();
    const sel = await listTugasAktif(opDpu, { status: "selesai" });
    expect(sel.map((x) => x.kode)).toContain(K.selesai);
    expect(sel.find((x) => x.kode === K.selesai)!.sisaHari).toBeNull();
    expect((await listTugasAktif(opDishub)).map((x) => x.kode)).not.toContain(K.aktif);
  });

  it("listPetugasUntukPenugasan: petugas OPD saja, tugasAktif, disarankan", async () => {
    const [orig] = await testDb.select().from(profil).where(eq(profil.id, petDpu.id));
    await testDb.update(profil).set({ kecamatanId: kecId }).where(eq(profil.id, petDpu.id));
    try {
      const d = await listPetugasUntukPenugasan(opDpu, id[K.a]);
      expect(d.map((p) => p.id)).toContain(petDpu.id);
      expect(d.map((p) => p.id)).not.toContain(petDishub.id);
      const p = d.find((x) => x.id === petDpu.id)!;
      expect(p.disarankan).toBe(true);
      expect(p.tugasAktif).toBeGreaterThanOrEqual(4);
      expect(d[0].disarankan).toBe(true);
      // Aduan OPD lain: tidak terlihat.
      expect(await listPetugasUntukPenugasan(opDpu, id[K.dishub])).toEqual([]);
    } finally {
      await testDb.update(profil).set({ kecamatanId: orig.kecamatanId }).where(eq(profil.id, petDpu.id));
    }
  });

  it("terimaDanTugaskan: petugas OPD sendiri -> dikerjakan + petugas_id + riwayat", async () => {
    const h = await terimaDanTugaskan(opDpu, id[K.a], petDpu.id);
    expect(h).toEqual({ ok: true });
    const a = await dapat(K.a);
    expect(a.status).toBe("dikerjakan");
    expect(a.petugasId).toBe(petDpu.id);
    const r = await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, id[K.a]));
    expect(r.some((x) => x.ke === "dikerjakan" && x.oleh === opDpu.id)).toBe(true);
  });

  it("terimaDanTugaskan: petugas OPD lain atau nonaktif ditolak, status tetap", async () => {
    const h = await terimaDanTugaskan(opDpu, id[K.b], petDishub.id);
    expect(h).toEqual({ ok: false, pesan: "Petugas tidak valid untuk OPD ini." });
    expect((await dapat(K.b)).status).toBe("didisposisikan");
    expect((await dapat(K.b)).petugasId).toBeNull();

    // bukan petugas (operator)
    expect(await terimaDanTugaskan(opDpu, id[K.b], opDpu.id)).toEqual({
      ok: false,
      pesan: "Petugas tidak valid untuk OPD ini.",
    });
    await testDb.update(profil).set({ aktif: false }).where(eq(profil.id, petDpu.id));
    try {
      expect(await terimaDanTugaskan(opDpu, id[K.b], petDpu.id)).toEqual({
        ok: false,
        pesan: "Petugas tidak valid untuk OPD ini.",
      });
    } finally {
      await testDb.update(profil).set({ aktif: true }).where(eq(profil.id, petDpu.id));
    }
    expect((await dapat(K.b)).status).toBe("didisposisikan");
  });

  it("terimaDanTugaskan: OPD operator nonaktif ditolak, status tetap", async () => {
    await testDb.update(opd).set({ aktif: false }).where(eq(opd.id, opdDpuId));
    try {
      expect(await terimaDanTugaskan(opDpu, id[K.b], petDpu.id)).toEqual({ ok: false, pesan: "OPD Anda sedang nonaktif." });
    } finally {
      await testDb.update(opd).set({ aktif: true }).where(eq(opd.id, opdDpuId));
    }
    expect((await dapat(K.b)).status).toBe("didisposisikan");
  });

  it("operator OPD lain tidak dapat menugaskan (lewat jalankanAksi -> ok:false)", async () => {
    const h = await jalankanAksi(() => terimaDanTugaskan(opDishub, id[K.b], petDishub.id));
    expect(h).toEqual({ ok: false, pesan: "Aduan tidak ditemukan atau bukan wewenang Anda." });
    await expect(terimaDanTugaskan(opDishub, id[K.b], petDishub.id)).rejects.toBeInstanceOf(AksesDitolakError);
    expect((await dapat(K.b)).status).toBe("didisposisikan");
    await expect(kembalikanDisposisi(opDishub, id[K.b], { alasan: "bukan" })).rejects.toBeInstanceOf(AksesDitolakError);
    await expect(gantiPetugas(opDishub, id[K.aktif], petDishub.id)).rejects.toBeInstanceOf(AksesDitolakError);
  });

  it("kembalikanDisposisi: opd_id/target dihapus, riwayat berisi alasan + saran", async () => {
    const h = await kembalikanDisposisi(opDpu, id[K.c], { alasan: "Bukan wewenang DPU.", saranOpdId: opdDishubId });
    expect(h).toEqual({ ok: true });
    const a = await dapat(K.c);
    expect(a.status).toBe("menunggu_verifikasi");
    expect(a.opdId).toBeNull();
    expect(a.targetSelesai).toBeNull();
    const [nm] = await testDb.select().from(opd).where(eq(opd.id, opdDishubId));
    const r = (await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, id[K.c]))).find(
      (x) => x.ke === "menunggu_verifikasi",
    )!;
    expect(r.catatan).toBe(`Bukan wewenang DPU. Saran OPD: ${nm.nama}`);
  });

  it("kembalikanDisposisi: tanpa alasan -> CatatanWajibError; saran OPD tak dikenal -> pesan", async () => {
    await expect(kembalikanDisposisi(opDpu, id[K.b], { alasan: "  " })).rejects.toThrow();
    expect((await dapat(K.b)).status).toBe("didisposisikan");
    const h = await kembalikanDisposisi(opDpu, id[K.b], {
      alasan: "Bukan wewenang",
      saranOpdId: "00000000-0000-4000-8000-000000000000",
    });
    expect(h).toEqual({ ok: false, pesan: "OPD saran tidak ditemukan." });
    expect((await dapat(K.b)).status).toBe("didisposisikan");
  });

  it("gantiPetugas: hanya saat dikerjakan; validasi petugas; tanpa ubah status", async () => {
    expect(await gantiPetugas(opDpu, id[K.ganti], petDishub.id)).toEqual({
      ok: false,
      pesan: "Petugas tidak valid untuk OPD ini.",
    });
    expect(await gantiPetugas(opDpu, id[K.salahStatus], petDpu.id)).toEqual({
      ok: false,
      pesan: "Petugas hanya dapat diganti saat aduan sedang dikerjakan.",
    });
    // Seed hanya punya satu petugas DPU: pindahkan petugas.dishub ke DPU sementara.
    const asli = { opd: petDishub.opdId };
    await testDb.update(profil).set({ opdId: opdDpuId }).where(eq(profil.id, petDishub.id));
    try {
      const mulai = new Date("2026-11-20T03:00:00Z");
      await testDb.update(aduan).set({ mulaiDikerjakanPada: mulai }).where(eq(aduan.id, id[K.ganti]));
      // Petugas sama: mulai_dikerjakan_pada tidak berubah.
      expect(await gantiPetugas(opDpu, id[K.ganti], petDpu.id)).toEqual({ ok: true });
      expect((await dapat(K.ganti)).mulaiDikerjakanPada?.getTime()).toBe(mulai.getTime());
      // Petugas berbeda: penanda mulai dikosongkan.
      expect(await gantiPetugas(opDpu, id[K.ganti], petDishub.id)).toEqual({ ok: true });
      const a = await dapat(K.ganti);
      expect(a.petugasId).toBe(petDishub.id);
      expect(a.status).toBe("dikerjakan");
      expect(a.mulaiDikerjakanPada).toBeNull();
    } finally {
      await testDb.update(profil).set({ opdId: asli.opd }).where(eq(profil.id, petDishub.id));
    }
  });

  it("admin dapat membaca daftar tugas semua OPD", async () => {
    const d = await listTugasMasuk(admin);
    expect(d.map((x) => x.kode)).toContain(K.dishub);
  });
});
