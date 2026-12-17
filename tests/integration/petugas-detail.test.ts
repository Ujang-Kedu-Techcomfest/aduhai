import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, bukti, kategori, kecamatan, kendala, laporan, opd, riwayatStatus } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { getDetailTugasPetugas, mulaiKerjakan } from "@/server/dal/petugas";
import { eq } from "drizzle-orm";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const K = {
  baru: "ADH-UPD-001",
  kerja: "ADH-UPD-002",
  cek: "ADH-UPD-003",
  selesai: "ADH-UPD-004",
  foto: "ADH-UPD-005",
  lain: "ADH-UPD-006",
  disposisi: "ADH-UPD-007",
};
const L = { utama: "LPR-UPD-001", pend: "LPR-UPD-002" };
const id: Record<string, string> = {};
let petDpu: SesiPengguna;
let petDishub: SesiPengguna;
let operator: SesiPengguna;
let wargaId: string;

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

afterAll(async () => {
  await hapusAduanUji(Object.values(K));
  await closeTestDb();
});

describe("petugas: detail tugas dan mulai kerjakan", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    await hapusAduanUji(Object.values(K));
    petDpu = await sesiDari(AKUN_DEMO.petugas.email);
    petDishub = await sesiDari("petugas.dishub@demo.aduhai.id");
    operator = await sesiDari(AKUN_DEMO.operator.email);
    wargaId = (await sesiDari(AKUN_DEMO.warga.email)).id;
    const opdDpu = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!;
    const kat = (await testDb.select().from(kategori))[0];
    const kec = (await testDb.select().from(kecamatan))[0];
    const hari = hariIniJakarta();

    const sisip = async (kode: string, v: Partial<typeof aduan.$inferInsert>) => {
      const [a] = await testDb
        .insert(aduan)
        .values({
          kode,
          kategoriId: kat.id,
          keparahan: 3,
          skorPrioritas: 50,
          status: "dikerjakan",
          opdId: opdDpu.id,
          petugasId: petDpu.id,
          kecamatanId: kec.id,
          mulaiDikerjakanPada: new Date(),
          targetSelesai: tambahHari(hari, 4),
          lokasi: { x: 110.6, y: -7.6 },
          ...v,
        })
        .returning();
      id[kode] = a.id;
    };
    await sisip(K.baru, { mulaiDikerjakanPada: null });
    await sisip(K.kerja, {});
    await sisip(K.cek, { status: "menunggu_cek_bukti" });
    await sisip(K.selesai, { status: "selesai" });
    await sisip(K.foto, { status: "foto_ulang", mulaiDikerjakanPada: null });
    await sisip(K.lain, { petugasId: petDishub.id, mulaiDikerjakanPada: null });
    await sisip(K.disposisi, { status: "didisposisikan", petugasId: null, mulaiDikerjakanPada: null });

    // Pendukung ~ 0.001 derajat lintang (~111 m) dari titik utama.
    await testDb.insert(laporan).values([
      { kode: L.utama, aduanId: id[K.kerja], pelaporId: wargaId, peran: "utama", fotoPath: "uji/u.jpg", lokasi: { x: 110.6, y: -7.6 }, statusLaporan: "jadi_aduan", deskripsi: "utama" },
      { kode: L.pend, aduanId: id[K.kerja], pelaporId: wargaId, peran: "pendukung", fotoPath: "uji/p.jpg", lokasi: { x: 110.6, y: -7.601 }, statusLaporan: "digabung", deskripsi: "pendukung" },
    ]);
    const t = Date.now();
    await testDb.insert(riwayatStatus).values([
      { aduanId: id[K.kerja], dari: "menunggu_verifikasi", ke: "didisposisikan", oleh: null, catatan: "Lama", dibuatPada: new Date(t - 5000) },
      { aduanId: id[K.kerja], dari: "menunggu_verifikasi", ke: "didisposisikan", oleh: null, catatan: "Segera perbaiki", dibuatPada: new Date(t - 3000) },
      { aduanId: id[K.kerja], dari: "didisposisikan", ke: "dikerjakan", oleh: null, dibuatPada: new Date(t - 1000) },
    ]);
    await testDb.insert(bukti).values({
      aduanId: id[K.kerja], petugasId: petDpu.id, fotoPath: "uji/b.jpg", lokasi: { x: 110.6, y: -7.6 },
      jarakM: 5, akurasiM: 10, keputusan: "gagal", catatan: "x",
    });
    await testDb.insert(kendala).values({
      aduanId: id[K.kerja], petugasId: petDpu.id, alasan: "cuaca", catatan: "Hujan deras", usulanHari: 3,
    });
  }, 60000);

  it("berisi pendukung dengan jarak, instruksi admin, bukti, dan kendala", async () => {
    const d = await getDetailTugasPetugas(petDpu, id[K.kerja]);
    expect(d).not.toBeNull();
    expect(d!.laporanPendukung).toHaveLength(1);
    expect(d!.laporanPendukung[0].kode).toBe(L.pend);
    expect(Math.abs(d!.laporanPendukung[0].jarakDariUtamaM - 111.2)).toBeLessThan(2);
    // Foto uji tidak ada di storage: URL gagal dibuat tanpa menggagalkan detail.
    expect(d!.laporanPendukung[0].fotoUrl).toBeNull();
    expect(d!.riwayatBukti[0].fotoUrl).toBeNull();
    expect(d!.instruksiAdmin?.catatan).toBe("Segera perbaiki");
    expect(d!.progres.diterimaPada).toBeInstanceOf(Date);
    expect(d!.riwayatBukti).toHaveLength(1);
    expect(d!.riwayatBukti[0]).toMatchObject({ jarakM: 5, akurasiM: 10, keputusan: "gagal", catatan: "x" });
    expect(d!.kendala).toHaveLength(1);
    expect(d!.kendala[0]).toMatchObject({ alasan: "cuaca", catatan: "Hujan deras", usulanHari: 3, status: "baru" });
  });

  it("instruksi admin null dan pendukung kosong bila tidak ada", async () => {
    const d = await getDetailTugasPetugas(petDpu, id[K.baru]);
    expect(d!.instruksiAdmin).toBeNull();
    expect(d!.laporanPendukung).toEqual([]);
    expect(d!.riwayatBukti).toEqual([]);
    expect(d!.kendala).toEqual([]);
    expect(d!.progres.diterimaPada).toBeNull();
  });

  it("progres per status", async () => {
    const p = async (k: string) => (await getDetailTugasPetugas(petDpu, id[k]))!.progres;
    expect(await p(K.baru)).toMatchObject({ langkah: "diterima", mulaiDikerjakanPada: null, sisaHari: 4 });
    expect((await p(K.kerja)).langkah).toBe("dikerjakan");
    expect((await p(K.kerja)).mulaiDikerjakanPada).toBeInstanceOf(Date);
    expect(await p(K.foto)).toMatchObject({ langkah: "dikerjakan", sisaHari: 4 });
    expect(await p(K.cek)).toMatchObject({ langkah: "diperiksa", sisaHari: null });
    expect(await p(K.selesai)).toMatchObject({ langkah: "selesai", sisaHari: null });
  });

  it("petugas lain, operator, dan aduan bukan tugasnya: null / ditolak", async () => {
    expect(await getDetailTugasPetugas(petDishub, id[K.kerja])).toBeNull();
    expect(await getDetailTugasPetugas(petDpu, id[K.lain])).toBeNull();
    await expect(getDetailTugasPetugas(operator, id[K.kerja])).rejects.toBeInstanceOf(AksesDitolakError);
  });

  it("mulaiKerjakan idempoten: waktu pertama tetap", async () => {
    expect(await mulaiKerjakan(petDpu, id[K.baru])).toEqual({ ok: true });
    const [a1] = await testDb.select().from(aduan).where(eq(aduan.id, id[K.baru]));
    expect(a1.mulaiDikerjakanPada).toBeInstanceOf(Date);
    await new Promise((r) => setTimeout(r, 20));
    expect(await mulaiKerjakan(petDpu, id[K.baru])).toEqual({ ok: true });
    const [a2] = await testDb.select().from(aduan).where(eq(aduan.id, id[K.baru]));
    expect(a2.mulaiDikerjakanPada!.getTime()).toBe(a1.mulaiDikerjakanPada!.getTime());
    expect((await getDetailTugasPetugas(petDpu, id[K.baru]))!.progres.langkah).toBe("dikerjakan");
  });

  it("mulaiKerjakan serempak: satu waktu, keduanya ok", async () => {
    await testDb.update(aduan).set({ mulaiDikerjakanPada: null }).where(eq(aduan.id, id[K.kerja]));
    const h = await Promise.all([mulaiKerjakan(petDpu, id[K.kerja]), mulaiKerjakan(petDpu, id[K.kerja])]);
    expect(h).toEqual([{ ok: true }, { ok: true }]);
    const [a] = await testDb.select().from(aduan).where(eq(aduan.id, id[K.kerja]));
    expect(a.mulaiDikerjakanPada).toBeInstanceOf(Date);
    const t = a.mulaiDikerjakanPada!.getTime();
    await mulaiKerjakan(petDpu, id[K.kerja]);
    const [b] = await testDb.select().from(aduan).where(eq(aduan.id, id[K.kerja]));
    expect(b.mulaiDikerjakanPada!.getTime()).toBe(t);
  });

  it("mulaiKerjakan: foto_ulang boleh; status lain dan bukan miliknya ditolak", async () => {
    expect(await mulaiKerjakan(petDpu, id[K.foto])).toEqual({ ok: true });
    const pesan = { ok: false, pesan: "Tugas ini tidak dapat dimulai." };
    expect(await mulaiKerjakan(petDpu, id[K.cek])).toEqual(pesan);
    expect(await mulaiKerjakan(petDpu, id[K.selesai])).toEqual(pesan);
    expect(await mulaiKerjakan(petDpu, id[K.lain])).toEqual(pesan);
    expect(await mulaiKerjakan(petDpu, id[K.disposisi])).toEqual(pesan);
    expect(await mulaiKerjakan(petDpu, "00000000-0000-4000-8000-000000000000")).toEqual(pesan);
    const [lain] = await testDb.select().from(aduan).where(eq(aduan.id, id[K.lain]));
    expect(lain.mulaiDikerjakanPada).toBeNull();
    await expect(mulaiKerjakan(operator, id[K.kerja])).rejects.toBeInstanceOf(AksesDitolakError);
  });
});
