import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { aduan, kategori, kecamatan, kendala, opd } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { createAdminClient } from "@/lib/supabase/admin";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { getDetailAduan } from "@/server/dal/admin-aduan";
import { AksesDitolakError } from "@/server/dal/aduan";
import { listKendala, tindaklanjutiKendala } from "@/server/dal/kendala";
import { getDetailTugasPetugas } from "@/server/dal/petugas";
import { hapusFoto, simpanFoto } from "@/server/foto";
import { type DepsLaporKendala, prosesLaporkanKendala } from "@/server/kendala/lapor";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const K = {
  kerja: "ADH-UKD-001",
  cek: "ADH-UKD-002",
  foto: "ADH-UKD-003",
  lain: "ADH-UKD-004",
  dishub: "ADH-UKD-005",
  balap: "ADH-UKD-006",
  gagal: "ADH-UKD-007",
};
const id: Record<string, string> = {};
let petDpu: SesiPengguna;
let petDishub: SesiPengguna;
let opDpu: SesiPengguna;
let opDishub: SesiPengguna;
let admin: SesiPengguna;
let warga: SesiPengguna;

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const fotoFile = () => new File([JPEG], "k.jpg", { type: "image/jpeg" });
const tersimpan: string[] = [];

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

function deps(): DepsLaporKendala & { simpanFoto: ReturnType<typeof vi.fn>; hapusFoto: ReturnType<typeof vi.fn> } {
  return {
    simpanFoto: vi.fn(async (f) => {
      const p = await simpanFoto("bukti", f);
      tersimpan.push(p);
      return p;
    }),
    hapusFoto: vi.fn((p: string) => hapusFoto("bukti", p)),
  };
}

const masuk = (aduanId: string, o: Record<string, unknown> = {}) => ({
  aduanId,
  alasan: "cuaca",
  catatan: "Hujan deras, pengaspalan tidak bisa dilakukan",
  usulanHari: undefined as unknown,
  foto: null as File | null,
  mobile: true,
  ...o,
});

const ada = async (path: string) => !(await createAdminClient().storage.from("bukti").download(path)).error;

afterAll(async () => {
  if (tersimpan.length) await createAdminClient().storage.from("bukti").remove(tersimpan);
  await hapusAduanUji(Object.values(K));
  await closeTestDb();
});

describe("kendala petugas", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    await hapusAduanUji(Object.values(K));
    petDpu = await sesiDari(AKUN_DEMO.petugas.email);
    petDishub = await sesiDari("petugas.dishub@demo.aduhai.id");
    opDpu = await sesiDari(AKUN_DEMO.operator.email);
    opDishub = await sesiDari("operator.dishub@demo.aduhai.id");
    admin = await sesiDari(AKUN_DEMO.admin.email);
    warga = await sesiDari(AKUN_DEMO.warga.email);
    const opds = await testDb.select().from(opd);
    const dpu = opds.find((o) => o.singkatan === "DPU")!;
    const dishub = opds.find((o) => o.singkatan === "Dishub")!;
    const kat = (await testDb.select().from(kategori))[0];
    const kec = (await testDb.select().from(kecamatan))[0];
    const sisip = async (kode: string, v: Partial<typeof aduan.$inferInsert> = {}) => {
      const [a] = await testDb
        .insert(aduan)
        .values({
          kode, kategoriId: kat.id, keparahan: 3, skorPrioritas: 10, status: "dikerjakan",
          opdId: dpu.id, petugasId: petDpu.id, kecamatanId: kec.id, lokasi: { x: 110.6, y: -7.6 }, ...v,
        })
        .returning();
      id[kode] = a.id;
    };
    await sisip(K.kerja);
    await sisip(K.cek, { status: "menunggu_cek_bukti" });
    await sisip(K.foto, { status: "foto_ulang" });
    await sisip(K.lain, { petugasId: petDishub.id, opdId: dishub.id });
    await sisip(K.dishub, { petugasId: petDishub.id, opdId: dishub.id });
    await sisip(K.balap);
    await sisip(K.gagal);
  }, 60000);

  describe("prosesLaporkanKendala", () => {
    it("tanpa foto: tersimpan, fotoPath null, usulanHari null", async () => {
      const d = deps();
      const h = await prosesLaporkanKendala(petDpu, masuk(id[K.kerja]), d);
      expect(h.ok).toBe(true);
      expect(d.simpanFoto).not.toHaveBeenCalled();
      const [r] = await testDb.select().from(kendala).where(eq(kendala.aduanId, id[K.kerja]));
      expect(r).toMatchObject({ petugasId: petDpu.id, alasan: "cuaca", usulanHari: null, fotoPath: null, status: "baru" });
    });

    it("File kosong (size 0) dianggap tanpa foto, juga di non-mobile; status foto_ulang diizinkan", async () => {
      const d = deps();
      const h = await prosesLaporkanKendala(
        petDpu,
        masuk(id[K.foto], { foto: new File([], "k.jpg"), mobile: false, usulanHari: "7", catatan: "  Menunggu material datang  " }),
        d,
      );
      expect(h.ok).toBe(true);
      expect(d.simpanFoto).not.toHaveBeenCalled();
      const [r] = await testDb.select().from(kendala).where(eq(kendala.aduanId, id[K.foto]));
      expect(r).toMatchObject({ usulanHari: 7, catatan: "Menunggu material datang", fotoPath: null });
    });

    it("dengan foto di HP: foto di bucket bukti, fotoUrl pada daftar operator", async () => {
      const d = deps();
      const h = await prosesLaporkanKendala(petDpu, masuk(id[K.kerja], { foto: fotoFile(), usulanHari: 3 }), d);
      expect(h.ok).toBe(true);
      const rows = await testDb.select().from(kendala).where(eq(kendala.aduanId, id[K.kerja]));
      const r = rows.find((x) => x.fotoPath)!;
      expect(r.usulanHari).toBe(3);
      expect(r.fotoPath).toMatch(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.jpg$/);
      expect(await ada(r.fotoPath!)).toBe(true);
      const daftar = await listKendala(opDpu, {});
      const item = daftar.find((x) => x.id === r.id)!;
      expect(item.fotoUrl).toMatch(/^https?:\/\//);
      expect(item.fotoUrl).not.toBeNull();
    });

    it("foto tanpa HP ditolak dan tidak diunggah", async () => {
      const d = deps();
      const h = await prosesLaporkanKendala(petDpu, masuk(id[K.balap], { foto: fotoFile(), mobile: false }), d);
      expect(h).toEqual({ ok: false, pesan: "Foto kondisi hanya bisa diambil lewat HP." });
      expect(d.simpanFoto).not.toHaveBeenCalled();
    });

    it("foto tidak valid ditolak tanpa unggah", async () => {
      const d = deps();
      const png = new File([new Uint8Array([1, 2, 3, 4])], "x.png", { type: "image/png" });
      expect(await prosesLaporkanKendala(petDpu, masuk(id[K.balap], { foto: png }), d)).toEqual({
        ok: false,
        pesan: "Foto harus berformat JPEG atau WebP.",
      });
      expect(d.simpanFoto).not.toHaveBeenCalled();
    });

    it("usulan hari selain 1/3/7 dan field tidak valid ditolak (tanpa unggah, tanpa baris)", async () => {
      const d = deps();
      const f = fotoFile();
      expect(await prosesLaporkanKendala(petDpu, masuk(id[K.balap], { usulanHari: 2, foto: f }), d)).toEqual({
        ok: false,
        pesan: "Usulan tambahan waktu hanya 1, 3, atau 7 hari.",
      });
      expect(await prosesLaporkanKendala(petDpu, masuk(id[K.balap], { catatan: "abc", foto: f }), d)).toEqual({
        ok: false,
        pesan: "Catatan 5–500 karakter.",
      });
      expect(await prosesLaporkanKendala(petDpu, masuk(id[K.balap], { alasan: "x" }), d)).toEqual({
        ok: false,
        pesan: "Alasan kendala tidak valid.",
      });
      expect(d.simpanFoto).not.toHaveBeenCalled();
      expect(await testDb.select().from(kendala).where(eq(kendala.aduanId, id[K.balap]))).toHaveLength(0);
    });

    it("bukan pemilik, petugas OPD lain, id tidak ada: ditolak tanpa unggah foto", async () => {
      const d = deps();
      const pesan = "Aduan tidak ditemukan atau bukan wewenang Anda.";
      expect(await prosesLaporkanKendala(petDpu, masuk(id[K.lain], { foto: fotoFile() }), d)).toEqual({ ok: false, pesan });
      expect(await prosesLaporkanKendala(petDishub, masuk(id[K.balap], { foto: fotoFile() }), d)).toEqual({ ok: false, pesan });
      expect(
        await prosesLaporkanKendala(petDpu, masuk("00000000-0000-4000-8000-000000000000", { foto: fotoFile() }), d),
      ).toEqual({ ok: false, pesan });
      expect(d.simpanFoto).not.toHaveBeenCalled();
    });

    it("status tidak diizinkan: ditolak tanpa unggah foto", async () => {
      const d = deps();
      const h = await prosesLaporkanKendala(petDpu, masuk(id[K.cek], { foto: fotoFile() }), d);
      expect(h).toEqual({ ok: false, pesan: "Kendala hanya bisa dilaporkan untuk tugas yang sedang dikerjakan." });
      expect(d.simpanFoto).not.toHaveBeenCalled();
    });

    it("role selain petugas: AksesDitolakError", async () => {
      await expect(prosesLaporkanKendala(opDpu, masuk(id[K.kerja]), deps())).rejects.toBeInstanceOf(AksesDitolakError);
    });

    it("status berubah setelah pre-check: insert ditolak di bawah kunci dan foto dihapus", async () => {
      const d = deps();
      d.simpanFoto.mockImplementationOnce(async (f) => {
        const p = await simpanFoto("bukti", f);
        tersimpan.push(p);
        await testDb.update(aduan).set({ status: "menunggu_cek_bukti" }).where(eq(aduan.id, id[K.gagal]));
        return p;
      });
      const h = await prosesLaporkanKendala(petDpu, masuk(id[K.gagal], { foto: fotoFile() }), d);
      expect(h).toEqual({ ok: false, pesan: "Kendala hanya bisa dilaporkan untuk tugas yang sedang dikerjakan." });
      expect(d.hapusFoto).toHaveBeenCalledOnce();
      expect(await ada(d.hapusFoto.mock.calls[0][0])).toBe(false);
      expect(await testDb.select().from(kendala).where(eq(kendala.aduanId, id[K.gagal]))).toHaveLength(0);
    });

    it("gagal menyimpan foto: pesan, tanpa baris", async () => {
      const d = deps();
      d.simpanFoto.mockRejectedValueOnce(new Error("storage mati"));
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      const h = await prosesLaporkanKendala(petDpu, masuk(id[K.balap], { foto: fotoFile() }), d);
      spy.mockRestore();
      expect(h).toEqual({ ok: false, pesan: "Gagal menyimpan foto. Coba lagi." });
      expect(await testDb.select().from(kendala).where(eq(kendala.aduanId, id[K.balap]))).toHaveLength(0);
    });
  });

  describe("listKendala", () => {
    it("operator hanya OPD-nya, admin semua, role lain ditolak", async () => {
      const dpu = await listKendala(opDpu, {});
      const kode = dpu.map((x) => x.aduan.kode);
      expect(kode).toContain(K.kerja);
      expect(kode).not.toContain(K.dishub);
      expect(dpu[0]).toMatchObject({ petugasNama: expect.any(String), status: "baru" });
      expect(Object.keys(dpu[0]).sort()).toEqual(
        ["aduan", "alasan", "catatan", "dibuatPada", "fotoUrl", "id", "petugasNama", "status", "usulanHari"].sort(),
      );
      expect(Object.keys(dpu[0].aduan).sort()).toEqual(["id", "kategoriNama", "kode"]);

      await prosesLaporkanKendala(petDishub, masuk(id[K.dishub]), deps());
      const dishub = (await listKendala(opDishub, {})).map((x) => x.aduan.kode);
      expect(dishub).toContain(K.dishub);
      expect(dishub).not.toContain(K.kerja);
      expect((await listKendala(opDpu, {})).map((x) => x.aduan.kode)).not.toContain(K.dishub);

      const semua = (await listKendala(admin, {})).map((x) => x.aduan.kode);
      expect(semua).toEqual(expect.arrayContaining([K.kerja, K.dishub]));

      for (const s of [petDpu, warga]) await expect(listKendala(s, {})).rejects.toBeInstanceOf(AksesDitolakError);
    });

    it("terbaru dulu dan filter status", async () => {
      const daftar = (await listKendala(opDpu, {})).filter((x) => x.aduan.kode === K.kerja);
      const waktu = daftar.map((x) => x.dibuatPada.getTime());
      expect(waktu).toEqual([...waktu].sort((a, b) => b - a));
      expect((await listKendala(opDpu, { status: "ditindaklanjuti" })).filter((x) => x.aduan.kode === K.kerja)).toHaveLength(0);
      expect((await listKendala(opDpu, { status: "baru" })).length).toBeGreaterThan(0);
    });

    it("foto signed URL gagal: fotoUrl null, daftar tetap ada", async () => {
      const [a] = await testDb.select().from(kendala).where(eq(kendala.aduanId, id[K.foto]));
      await testDb.update(kendala).set({ fotoPath: "uji/tidak-ada.jpg" }).where(eq(kendala.id, a.id));
      const item = (await listKendala(opDpu, {})).find((x) => x.id === a.id)!;
      expect(item.fotoUrl).toBeNull();
    });
  });

  describe("tindaklanjutiKendala", () => {
    it("operator OPD: baru → ditindaklanjuti; kedua kali pesan", async () => {
      const [k] = await testDb.select().from(kendala).where(eq(kendala.aduanId, id[K.foto]));
      expect(await tindaklanjutiKendala(opDpu, k.id)).toEqual({ ok: true });
      const [r] = await testDb.select().from(kendala).where(eq(kendala.id, k.id));
      expect(r).toMatchObject({ status: "ditindaklanjuti", ditindaklanjutiOleh: opDpu.id });
      expect(r.ditindaklanjutiPada).toBeInstanceOf(Date);
      expect(await tindaklanjutiKendala(opDpu, k.id)).toEqual({ ok: false, pesan: "Kendala ini sudah ditindaklanjuti." });
      expect((await listKendala(opDpu, { status: "ditindaklanjuti" })).map((x) => x.id)).toContain(k.id);
    });

    it("dua panggilan serempak: tepat satu ok, satunya pesan sudah", async () => {
      await prosesLaporkanKendala(petDpu, masuk(id[K.balap]), deps());
      const [k] = await testDb.select().from(kendala).where(eq(kendala.aduanId, id[K.balap]));
      const hasil = await Promise.all([tindaklanjutiKendala(opDpu, k.id), tindaklanjutiKendala(opDpu, k.id)]);
      expect(hasil.filter((h) => h.ok)).toHaveLength(1);
      expect(hasil.filter((h) => !h.ok)).toEqual([{ ok: false, pesan: "Kendala ini sudah ditindaklanjuti." }]);
    });

    it("operator OPD lain, admin, petugas, warga, id tidak ada: AksesDitolakError", async () => {
      const [k] = await testDb.select().from(kendala).where(eq(kendala.aduanId, id[K.kerja]));
      for (const s of [opDishub, admin, petDpu, warga]) {
        await expect(tindaklanjutiKendala(s, k.id)).rejects.toBeInstanceOf(AksesDitolakError);
      }
      await expect(tindaklanjutiKendala(opDpu, "00000000-0000-4000-8000-000000000000")).rejects.toBeInstanceOf(
        AksesDitolakError,
      );
      const [sesudah] = await testDb.select().from(kendala).where(eq(kendala.id, k.id));
      expect(sesudah.status).toBe("baru");
    });
  });

  describe("getDetailAduan", () => {
    it("kendala hanya untuk operator OPD dan admin", async () => {
      const op = await getDetailAduan(opDpu, id[K.kerja]);
      expect(op!.kendala!.length).toBeGreaterThan(0);
      expect(op!.kendala![0]).toMatchObject({ petugasNama: expect.any(String), alasan: "cuaca", status: expect.any(String) });
      expect(op!.kendala![0].aduan.kode).toBe(K.kerja);
      const ad = await getDetailAduan(admin, id[K.kerja]);
      expect(ad!.kendala!.length).toBe(op!.kendala!.length);
      expect((await getDetailAduan(opDpu, id[K.cek]))!.kendala).toEqual([]);
    });

    it("petugas, operator OPD lain, dan warga tidak melihat kendala", async () => {
      const p = await getDetailAduan(petDpu, id[K.kerja]);
      expect(p).not.toBeNull();
      expect("kendala" in p!).toBe(false);
      expect(await getDetailAduan(opDishub, id[K.kerja])).toBeNull();
      expect(await getDetailAduan(petDishub, id[K.kerja])).toBeNull();
      expect(await getDetailAduan(warga, id[K.kerja])).toBeNull();
    });

    it("getDetailTugasPetugas tetap memakai bentuk kendalanya sendiri", async () => {
      const d = await getDetailTugasPetugas(petDpu, id[K.kerja]);
      expect(Object.keys(d!.kendala[0]).sort()).toEqual(["alasan", "catatan", "dibuatPada", "id", "status", "usulanHari"]);
    });
  });
});
