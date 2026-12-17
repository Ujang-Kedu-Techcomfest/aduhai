import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { aduan, kategori, opd, riwayatStatus } from "@/db/schema";
import { AKUN_DEMO, AKUN_DEMO_TAMBAHAN } from "../../scripts/akun-demo";
import { TransisiTidakSahError } from "@/domain/status";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import {
  AduanTidakDitemukanError,
  AksesDitolakError,
  CatatanWajibError,
  cariAduanDalamRadius,
  getAduan,
  listAduan,
  ubahStatusAduan,
} from "@/server/dal/aduan";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();

const K = {
  dikerjakanDpu: "ADH-UJI-001",
  menungguVerifikasi: "ADH-UJI-002",
  disposisiDishub: "ADH-UJI-003",
  radiusDekat: "ADH-UJI-004",
  radiusJauh: "ADH-UJI-005",
  ditolakDekat: "ADH-UJI-006",
  kembalikanDpu: "ADH-UJI-007",
};
const SEMUA_KODE = Object.values(K);

let sesiWarga: SesiPengguna;
let sesiAdmin: SesiPengguna;
let sesiOperatorDpu: SesiPengguna;
let sesiPetugasDpu: SesiPengguna;
const id: Record<keyof typeof K, string> = {} as never;

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

async function jumlahRiwayat(aduanId: string): Promise<number> {
  const r = await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, aduanId));
  return r.length;
}

describe("DAL aduan ber-role", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    await hapusAduanUji(SEMUA_KODE);
    sesiWarga = await sesiDari(AKUN_DEMO.warga.email);
    sesiAdmin = await sesiDari(AKUN_DEMO.admin.email);
    sesiOperatorDpu = await sesiDari(AKUN_DEMO.operator.email);
    sesiPetugasDpu = await sesiDari(AKUN_DEMO.petugas.email);
    const [kat] = await testDb.select().from(kategori).limit(1);
    const opds = await testDb.select().from(opd);
    const dpu = opds.find((o) => o.singkatan === "DPU")!;
    const dishub = opds.find((o) => o.singkatan === "Dishub")!;
    const dasar = { kategoriId: kat.id, keparahan: 3, skorPrioritas: 50 };
    const sisip = async (kode: string, v: Partial<typeof aduan.$inferInsert>) => {
      const [a] = await testDb
        .insert(aduan)
        .values({ ...dasar, kode, status: "dikerjakan", lokasi: { x: 110.5, y: -7.05 }, ...v })
        .returning();
      return a.id;
    };
    id.dikerjakanDpu = await sisip(K.dikerjakanDpu, {
      opdId: dpu.id,
      petugasId: sesiPetugasDpu.id,
    });
    id.menungguVerifikasi = await sisip(K.menungguVerifikasi, { status: "menunggu_verifikasi" });
    id.disposisiDishub = await sisip(K.disposisiDishub, {
      opdId: dishub.id,
      status: "didisposisikan",
    });
    id.kembalikanDpu = await sisip(K.kembalikanDpu, {
      opdId: dpu.id,
      status: "didisposisikan",
    });
    id.radiusDekat = await sisip(K.radiusDekat, { lokasi: { x: 110.42, y: -7.000135 } });
    id.radiusJauh = await sisip(K.radiusJauh, { lokasi: { x: 110.42, y: -7.000225 } });
    id.ditolakDekat = await sisip(K.ditolakDekat, {
      status: "ditolak",
      lokasi: { x: 110.42, y: -7.00005 },
    });
  }, 60000);

  afterAll(async () => {
    await hapusAduanUji(SEMUA_KODE);
    await closeTestDb();
  });

  it("operator DPU hanya melihat aduan OPD-nya; aduan Dishub → null", async () => {
    const daftar = await listAduan(sesiOperatorDpu, { limit: 500 });
    expect(daftar.length).toBeGreaterThan(0);
    for (const a of daftar) expect(a.opdId).toBe(sesiOperatorDpu.opdId);
    expect(await getAduan(sesiOperatorDpu, id.disposisiDishub)).toBeNull();
    expect((await getAduan(sesiOperatorDpu, id.dikerjakanDpu))?.kode).toBe(K.dikerjakanDpu);
  });

  it("admin melihat semua aduan", async () => {
    const [{ n }] = await testDb.execute<{ n: number }>(sql`select count(*)::int n from aduan`);
    const daftar = await listAduan(sesiAdmin, { limit: 100000 });
    expect(daftar).toHaveLength(n);
  });

  it("petugas hanya melihat aduan yang ditugaskan padanya", async () => {
    const daftar = await listAduan(sesiPetugasDpu);
    expect(daftar.length).toBeGreaterThan(0);
    for (const a of daftar) expect(a.petugasId).toBe(sesiPetugasDpu.id);
    expect(await getAduan(sesiPetugasDpu, id.menungguVerifikasi)).toBeNull();
  });

  it("warga hanya melihat aduan yang punya laporannya (aduan uji tanpa laporan tidak)", async () => {
    const daftar = await listAduan(sesiWarga, { limit: 500 });
    expect(daftar.length).toBeGreaterThan(0);
    expect(daftar.some((a) => SEMUA_KODE.includes(a.kode))).toBe(false);
    expect(await getAduan(sesiWarga, id.dikerjakanDpu)).toBeNull();
  });

  it("urutan skor desc, filter status, dan limit", async () => {
    const daftar = await listAduan(sesiAdmin, { status: ["dikerjakan"], limit: 3 });
    expect(daftar.length).toBeLessThanOrEqual(3);
    for (const a of daftar) expect(a.status).toBe("dikerjakan");
    for (let i = 1; i < daftar.length; i++) {
      expect(daftar[i - 1].skorPrioritas).toBeGreaterThanOrEqual(daftar[i].skorPrioritas);
    }
    expect((await listAduan(sesiAdmin)).length).toBeLessThanOrEqual(50);
  });

  it("radius: 15 m ditemukan, 25 m tidak (radius 20), jarak 13..17", async () => {
    const hasil = await cariAduanDalamRadius({ lat: -7.0, lng: 110.42 }, 20);
    const dekat = hasil.find((h) => h.kode === K.radiusDekat);
    expect(dekat).toBeDefined();
    expect(dekat!.jarakM).toBeGreaterThan(13);
    expect(dekat!.jarakM).toBeLessThan(17);
    expect(hasil.some((h) => h.kode === K.radiusJauh)).toBe(false);
    for (let i = 1; i < hasil.length; i++) {
      expect(hasil[i - 1].jarakM).toBeLessThanOrEqual(hasil[i].jarakM);
    }
  });

  it("radius statusAktifSaja mengecualikan ditolak/selesai", async () => {
    const semua = await cariAduanDalamRadius({ lat: -7.0, lng: 110.42 }, 20);
    expect(semua.some((h) => h.kode === K.ditolakDekat)).toBe(true);
    const aktif = await cariAduanDalamRadius({ lat: -7.0, lng: 110.42 }, 20, {
      statusAktifSaja: true,
    });
    expect(aktif.some((h) => h.kode === K.ditolakDekat)).toBe(false);
    expect(aktif.some((h) => h.kode === K.radiusDekat)).toBe(true);
  });

  it("petugas DPU tidak boleh ke selesai: TransisiTidakSahError, riwayat tetap", async () => {
    const sebelum = await jumlahRiwayat(id.dikerjakanDpu);
    await expect(
      ubahStatusAduan({ sesi: sesiPetugasDpu }, id.dikerjakanDpu, "selesai"),
    ).rejects.toBeInstanceOf(TransisiTidakSahError);
    expect(await jumlahRiwayat(id.dikerjakanDpu)).toBe(sebelum);
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id.dikerjakanDpu));
    expect(a.status).toBe("dikerjakan");
  });

  it("admin menyetujui: status berubah, tepat satu riwayat dengan oleh=admin", async () => {
    const sebelum = await jumlahRiwayat(id.menungguVerifikasi);
    const [dpu] = (await testDb.select().from(opd)).filter((o) => o.singkatan === "DPU");
    await ubahStatusAduan({ sesi: sesiAdmin }, id.menungguVerifikasi, "didisposisikan", "uji", {
      opdId: dpu.id,
    });
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id.menungguVerifikasi));
    expect(a.status).toBe("didisposisikan");
    const r = await testDb
      .select()
      .from(riwayatStatus)
      .where(eq(riwayatStatus.aduanId, id.menungguVerifikasi));
    expect(r).toHaveLength(sebelum + 1);
    const baru = r[r.length - 1];
    expect(baru).toMatchObject({
      oleh: sesiAdmin.id,
      dari: "menunggu_verifikasi",
      ke: "didisposisikan",
      catatan: "uji",
    });
  });

  it("operator DPU mengubah aduan Dishub → AksesDitolakError, status tetap", async () => {
    await expect(
      ubahStatusAduan({ sesi: sesiOperatorDpu }, id.disposisiDishub, "dikerjakan"),
    ).rejects.toBeInstanceOf(AksesDitolakError);
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id.disposisiDishub));
    expect(a.status).toBe("didisposisikan");
  });

  it("operator mengembalikan disposisi: tanpa catatan → CatatanWajibError, dengan catatan berhasil", async () => {
    const sebelum = await jumlahRiwayat(id.kembalikanDpu);
    for (const c of [undefined, "   "]) {
      await expect(
        ubahStatusAduan({ sesi: sesiOperatorDpu }, id.kembalikanDpu, "menunggu_verifikasi", c),
      ).rejects.toBeInstanceOf(CatatanWajibError);
    }
    expect(await jumlahRiwayat(id.kembalikanDpu)).toBe(sebelum);
    const [a1] = await testDb.select().from(aduan).where(eq(aduan.id, id.kembalikanDpu));
    expect(a1.status).toBe("didisposisikan");

    await ubahStatusAduan(
      { sesi: sesiOperatorDpu },
      id.kembalikanDpu,
      "menunggu_verifikasi",
      "Bukan kewenangan DPU",
    );
    expect(await jumlahRiwayat(id.kembalikanDpu)).toBe(sebelum + 1);
    const [a2] = await testDb.select().from(aduan).where(eq(aduan.id, id.kembalikanDpu));
    expect(a2.status).toBe("menunggu_verifikasi");
  });

  it("operator Dishub boleh mengerjakan aduan Dishub-nya", async () => {
    const dishub = AKUN_DEMO_TAMBAHAN.find((x) => x.email === "operator.dishub@demo.aduhai.id")!;
    const sesi = await sesiDari(dishub.email);
    const petugasDishub = await sesiDari("petugas.dishub@demo.aduhai.id");
    await ubahStatusAduan({ sesi }, id.disposisiDishub, "dikerjakan", undefined, {
      petugasId: petugasDishub.id,
    });
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id.disposisiDishub));
    expect(a.status).toBe("dikerjakan");
  });

  it("aktor sistem: oleh null; aduan tak ada → error", async () => {
    // dikerjakanDpu masih 'dikerjakan'; sistem tidak boleh dikerjakan→selesai
    await expect(ubahStatusAduan("sistem", id.dikerjakanDpu, "selesai")).rejects.toBeInstanceOf(
      TransisiTidakSahError,
    );
    await testDb.update(aduan).set({ status: "menunggu_cek_bukti" }).where(eq(aduan.id, id.dikerjakanDpu));
    await ubahStatusAduan("sistem", id.dikerjakanDpu, "selesai");
    const r = await testDb
      .select()
      .from(riwayatStatus)
      .where(eq(riwayatStatus.aduanId, id.dikerjakanDpu));
    expect(r[r.length - 1]).toMatchObject({ oleh: null, dari: "menunggu_cek_bukti", ke: "selesai" });
    await expect(
      ubahStatusAduan("sistem", "00000000-0000-0000-0000-000000000000", "selesai"),
    ).rejects.toBeInstanceOf(AduanTidakDitemukanError);
  });

  it("sistem menunggu_cek_bukti → dikerjakan tanpa set tetap berhasil", async () => {
    await testDb.update(aduan).set({ status: "menunggu_cek_bukti" }).where(eq(aduan.id, id.ditolakDekat));
    await ubahStatusAduan("sistem", id.ditolakDekat, "dikerjakan");
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id.ditolakDekat));
    expect(a.status).toBe("dikerjakan");
  });

  describe("penugasan atomik dan efek", () => {
    const acak = "00000000-0000-0000-0000-000000000000";

    beforeEach(async () => {
      const [dpu] = (await testDb.select().from(opd)).filter((o) => o.singkatan === "DPU");
      await testDb
        .update(aduan)
        .set({ status: "didisposisikan", opdId: dpu.id, petugasId: null })
        .where(eq(aduan.id, id.kembalikanDpu));
    });

    it("didisposisikan → dikerjakan tanpa set.petugasId: error, status tetap", async () => {
      const [a0] = await testDb.select().from(aduan).where(eq(aduan.id, id.kembalikanDpu));
      expect(a0.status).toBe("didisposisikan");
      await expect(
        ubahStatusAduan({ sesi: sesiOperatorDpu }, id.kembalikanDpu, "dikerjakan"),
      ).rejects.toThrow("petugasId wajib untuk dikerjakan");
      const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id.kembalikanDpu));
      expect(a.status).toBe("didisposisikan");
      expect(a.petugasId).toBeNull();
    });

    it("dengan set.petugasId: status dan petugas_id tersimpan bersama", async () => {
      await ubahStatusAduan({ sesi: sesiOperatorDpu }, id.kembalikanDpu, "dikerjakan", undefined, {
        petugasId: sesiPetugasDpu.id,
        targetSelesai: "2030-01-31",
      });
      const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id.kembalikanDpu));
      expect(a.status).toBe("dikerjakan");
      expect(a.petugasId).toBe(sesiPetugasDpu.id);
      expect(a.targetSelesai).toBe("2030-01-31");
    });

    it("didisposisikan wajib set.opdId; dengan opdId tersimpan", async () => {
      const [dishub] = (await testDb.select().from(opd)).filter((o) => o.singkatan === "Dishub");
      // siapkan status awal yang sah untuk disposisi
      await testDb.update(aduan).set({ status: "menunggu_verifikasi" }).where(eq(aduan.id, id.radiusDekat));
      await expect(
        ubahStatusAduan({ sesi: sesiAdmin }, id.radiusDekat, "didisposisikan", "uji"),
      ).rejects.toThrow("opdId wajib untuk didisposisikan");
      await ubahStatusAduan({ sesi: sesiAdmin }, id.radiusDekat, "didisposisikan", "uji", {
        opdId: dishub.id,
      });
      const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id.radiusDekat));
      expect(a).toMatchObject({ status: "didisposisikan", opdId: dishub.id });
    });

    it("admin pada id acak → AduanTidakDitemukanError", async () => {
      await expect(
        ubahStatusAduan({ sesi: sesiAdmin }, acak, "didisposisikan", "uji", { opdId: null }),
      ).rejects.toBeInstanceOf(AduanTidakDitemukanError);
    });

    it("efek yang melempar membatalkan seluruh transaksi", async () => {
      await testDb.update(aduan).set({ status: "menunggu_verifikasi", opdId: null }).where(eq(aduan.id, id.menungguVerifikasi));
      const sebelum2 = await jumlahRiwayat(id.menungguVerifikasi);
      const [dishub] = (await testDb.select().from(opd)).filter((o) => o.singkatan === "Dishub");
      await expect(
        ubahStatusAduan(
          { sesi: sesiAdmin },
          id.menungguVerifikasi,
          "didisposisikan",
          "uji",
          { opdId: dishub.id },
          async (tx) => {
            await tx.update(aduan).set({ alamat: "DIUBAH-EFEK" }).where(eq(aduan.id, id.menungguVerifikasi));
            throw new Error("efek gagal");
          },
        ),
      ).rejects.toThrow("efek gagal");
      const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id.menungguVerifikasi));
      expect(a.status).toBe("menunggu_verifikasi");
      expect(a.opdId).toBeNull();
      expect(a.alamat).not.toBe("DIUBAH-EFEK");
      expect(await jumlahRiwayat(id.menungguVerifikasi)).toBe(sebelum2);
    });

    it("efek yang sukses ikut tersimpan", async () => {
      await testDb.update(aduan).set({ status: "menunggu_verifikasi", opdId: null }).where(eq(aduan.id, id.menungguVerifikasi));
      const [dishub] = (await testDb.select().from(opd)).filter((o) => o.singkatan === "Dishub");
      await ubahStatusAduan(
        { sesi: sesiAdmin },
        id.menungguVerifikasi,
        "didisposisikan",
        "uji",
        { opdId: dishub.id },
        async (tx) => {
          await tx.update(aduan).set({ alamat: "DARI-EFEK" }).where(eq(aduan.id, id.menungguVerifikasi));
        },
      );
      const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id.menungguVerifikasi));
      expect(a).toMatchObject({ status: "didisposisikan", alamat: "DARI-EFEK" });
    });
  });
});
