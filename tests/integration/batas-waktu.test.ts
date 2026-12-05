import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, kabupatenKota, kategori, opd, pengaturan, profil } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import type { SesiPengguna } from "@/server/auth";
import { disposisikanAduan } from "@/server/dal/admin-aduan";
import { listPetugasOpd } from "@/server/dal/akun-dinas";
import { getBerandaOperator } from "@/server/dal/beranda-opd";
import { getDashboardAdmin } from "@/server/dal/dashboard-admin";
import { getKinerjaOpd } from "@/server/dal/kinerja";
import { muatNotifikasiAdmin } from "@/server/dal/notifikasi-admin";
import { listTugasAktif } from "@/server/dal/opd-tugas";
import { listTugasPetugas, ringkasanBerandaPetugas } from "@/server/dal/petugas";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const KOTA = "Kota Uji Batas Waktu";
const KODE = Array.from({ length: 20 }, (_, i) => `ADH-BWK-${String(i + 1).padStart(3, "0")}`);
const HARI = hariIniJakarta();
const rel = (n: number) => tambahHari(HARI, n);
let nKode = 0;
let opdId: string;
let petugasId: string;
let katId: string;
let katBatasAsli: number;
let jamAsli: boolean;
let sesiAdmin: SesiPengguna;
const K: Record<string, string> = {};

const sesi = (role: SesiPengguna["role"], oid: string | null, id = "00000000-0000-4000-8000-000000000001"): SesiPengguna => ({ id, role, opdId: oid, nama: "Uji" });
const operator = () => sesi("operator", opdId);

async function buat(status: StatusAduan, o: Partial<typeof aduan.$inferInsert> = {}) {
  const [a] = await testDb
    .insert(aduan)
    .values({ kode: KODE[nKode++], kategoriId: katId, status, opdId, keparahan: 3, lokasi: { x: 121.9, y: -2.9 }, ...o })
    .returning();
  return a;
}
const setJam = (v: boolean) => testDb.update(pengaturan).set({ jamBerhentiSaatCek: v });

async function hapusSisa() {
  await hapusAduanUji(KODE);
  const { data } = await auth.listUsers({ perPage: 1000 });
  for (const u of data.users.filter((x) => x.email?.startsWith("batas-waktu-uji-"))) await auth.deleteUser(u.id);
  const kotas = await testDb.select({ id: kabupatenKota.id }).from(kabupatenKota).where(eq(kabupatenKota.nama, KOTA));
  if (kotas.length) {
    const ids = kotas.map((k) => k.id);
    await testDb.delete(opd).where(inArray(opd.kabupatenKotaId, ids));
    await testDb.delete(kabupatenKota).where(inArray(kabupatenKota.id, ids));
  }
}

beforeAll(async () => {
  await seed(testDb, auth);
  await hapusSisa();
  jamAsli = (await bacaPengaturan()).jamBerhentiSaatCek;
  const [k] = await testDb.select().from(kategori).limit(1);
  katId = k.id;
  katBatasAsli = k.batasWaktuHari;
  const [adm] = await testDb.select({ id: profil.id }).from(profil).where(eq(profil.role, "admin")).limit(1);
  sesiAdmin = sesi("admin", null, adm.id);
  const [kota] = await testDb.insert(kabupatenKota).values({ nama: KOTA }).returning();
  const [o] = await testDb.insert(opd).values({ kabupatenKotaId: kota.id, nama: "Uji Batas Waktu", singkatan: "UBW" }).returning();
  opdId = o.id;
  const { data, error } = await auth.createUser({ email: "batas-waktu-uji-p@aduhai.test", password: "sementara123", email_confirm: true });
  if (error) throw error;
  petugasId = data.user.id;
  await testDb.insert(profil).values({ id: petugasId, nama: "Petugas Batas", role: "petugas", opdId }).onConflictDoNothing();
  const mk = async (nama: string, status: StatusAduan, target: string) => {
    K[nama] = (await buat(status, { targetSelesai: target, petugasId })).id;
  };
  await mk("jalan", "dikerjakan", rel(-2)); // berjalan, lewat
  await mk("cek", "menunggu_cek_bukti", rel(-5)); // beku, lewat
  await mk("tinjau", "perlu_tinjau_bukti", rel(-5)); // beku, lewat
  await mk("selesai", "selesai", rel(-9));
  await mk("tolak", "ditolak", rel(-9));
});

afterAll(async () => {
  await setJam(jamAsli);
  await testDb.update(kategori).set({ batasWaktuHari: katBatasAsli }).where(eq(kategori.id, katId));
  await hapusSisa();
  await closeTestDb();
});

describe("disposisi: Kritis mendapat setengah batas kategori", () => {
  const disposisi = async (skor: number, batas: number, extra: { targetSelesai?: string } = {}) => {
    await testDb.update(kategori).set({ batasWaktuHari: batas }).where(eq(kategori.id, katId));
    const a = await buat("menunggu_verifikasi", { skorPrioritas: skor, opdId: null, petugasId: null, lokasi: { x: 121.91, y: -2.91 } });
    expect(await disposisikanAduan(sesiAdmin, a.id, { opdId, ...extra })).toEqual({ ok: true });
    return (await testDb.select().from(aduan).where(eq(aduan.id, a.id)))[0].targetSelesai;
  };

  it("kritis: ceil(hari/2), hari ganjil dibulatkan ke atas", async () => {
    expect(await disposisi(100, 7)).toBe(rel(4));
    expect(await disposisi(100, 8)).toBe(rel(4));
  });
  it("kritis: minimal 1 hari", async () => {
    expect(await disposisi(100, 1)).toBe(rel(1));
  });
  it("non-kritis: batas kategori penuh", async () => {
    expect(await disposisi(0, 7)).toBe(rel(7));
    expect(await disposisi(0, 1)).toBe(rel(1));
  });
  it("target eksplisit admin dipakai apa adanya, tanpa dibagi dua", async () => {
    expect(await disposisi(100, 7, { targetSelesai: rel(6) })).toBe(rel(6));
  });
});

describe("saklar jam berhenti: semua penghitung memakai aturan yang sama", () => {
  const bekuLewatDb = async () => {
    const [r] = await testDb.execute<{ n: number; terlama: number | null }>(sql`
      select count(*)::int as n from aduan
      where target_selesai < ${HARI}::date and status::text in ('menunggu_cek_bukti', 'perlu_tinjau_bukti')`);
    return r.n;
  };
  const baca = async () => {
    const [adm, notif, kin, ber, ptgOpd, aktif, ptg] = await Promise.all([
      getDashboardAdmin(sesiAdmin, { hari: null }),
      muatNotifikasiAdmin(sesiAdmin),
      getKinerjaOpd(operator(), { periode: 1 }),
      getBerandaOperator(operator()),
      listPetugasOpd(operator()),
      listTugasAktif(operator(), {}),
      listTugasPetugas(sesi("petugas", opdId, petugasId), { tab: "menunggu_cek" }),
    ]);
    return {
      admin: adm.perluTindakan.lewatBatas.jumlah,
      notif: notif.lewatBatas.jumlah,
      kinerja: kin!.ringkasan.lewatBatas,
      beranda: ber.lewatBatas,
      petugas: ptgOpd.find((p) => p.id === petugasId)!.lewatBatas,
      sisaAktif: Object.fromEntries(aktif.map((t) => [t.id, t.sisaHari])),
      sisaPetugas: Object.fromEntries(ptg.map((t) => [t.id, t.sisaHari])),
    };
  };

  it("nyala (bawaan): bukti diperiksa dibekukan, tidak lewat batas, tanpa sisa hari", async () => {
    await setJam(true);
    const h = await baca();
    expect([h.kinerja, h.beranda, h.petugas]).toEqual([1, 1, 1]);
    expect(h.sisaAktif[K.cek]).toBeNull();
    expect(h.sisaAktif[K.tinjau]).toBeNull();
    expect(h.sisaPetugas[K.cek]).toBeNull();
    expect(h.sisaAktif[K.jalan]).toBe(-2);
  });

  it("mati: aduan bukti diperiksa tetap berjalan, lewat batas sama di admin, kinerja, beranda, petugas", async () => {
    await setJam(true);
    const sebelum = await baca();
    const bekuDb = await bekuLewatDb();
    await setJam(false);
    const h = await baca();
    expect([h.kinerja, h.beranda, h.petugas]).toEqual([3, 3, 3]); // jalan + cek + tinjau; selesai/ditolak tetap tidak
    expect(h.admin - sebelum.admin).toBe(bekuDb);
    expect(h.notif - sebelum.notif).toBe(bekuDb);
    expect(h.sisaAktif[K.cek]).toBe(-5);
    expect(h.sisaAktif[K.tinjau]).toBe(-5);
    expect(h.sisaPetugas[K.cek]).toBe(-5);
    expect(h.sisaPetugas[K.tinjau]).toBe(-5);
    expect(h.sisaAktif[K.selesai]).toBeNull();
  });

  it("mendekati batas: operator dan petugas sama saat saklar mati (bukti diperiksa ikut dihitung), tidak saat nyala", async () => {
    await buat("menunggu_cek_bukti", { targetSelesai: rel(1), petugasId });
    const dekat = async () => ({
      operator: (await getBerandaOperator(operator())).mendekatiBatas,
      petugas: (await ringkasanBerandaPetugas(sesi("petugas", opdId, petugasId))).mendekatiBatas,
    });
    await setJam(true);
    const nyala = await dekat();
    await setJam(false);
    const mati = await dekat();
    expect(mati.operator - nyala.operator).toBe(1);
    expect(mati.petugas - nyala.petugas).toBe(1);
  });
});
