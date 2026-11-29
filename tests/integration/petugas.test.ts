import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aduan, bukti, kategori, kecamatan, opd, riwayatStatus } from "@/db/schema";
import { AKUN_DEMO } from "@/lib/akun-demo";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import {
  listPerluTindakLanjut,
  listTugasPetugas,
  ringkasanBerandaPetugas,
} from "@/server/dal/petugas";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

const auth = adminAuthClient();
const K = {
  baru: "ADH-UPT-001",
  dekat: "ADH-UPT-002",
  foto: "ADH-UPT-003",
  buka: "ADH-UPT-004",
  cek: "ADH-UPT-005",
  tinjau: "ADH-UPT-006",
  selesai: "ADH-UPT-007",
  verif: "ADH-UPT-008",
  lain: "ADH-UPT-009",
  ulang: "ADH-UPT-010",
};
const SEMUA = Object.values(K);
const id: Record<string, string> = {};
let petDpu: SesiPengguna;
let petDishub: SesiPengguna;
let operator: SesiPengguna;
let awal: Awaited<ReturnType<typeof ringkasanBerandaPetugas>>;

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

const milikku = (kode: string) => SEMUA.includes(kode);

afterAll(async () => {
  await hapusAduanUji(SEMUA);
  await closeTestDb();
});

describe("petugas: beranda dan daftar tugas", () => {
  beforeAll(async () => {
    await seed(testDb, auth);
    await hapusAduanUji(SEMUA);
    petDpu = await sesiDari(AKUN_DEMO.petugas.email);
    petDishub = await sesiDari("petugas.dishub@demo.aduhai.id");
    operator = await sesiDari(AKUN_DEMO.operator.email);
    awal = await ringkasanBerandaPetugas(petDpu);
    const opdDpu = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!;
    const kat = (await testDb.select().from(kategori))[0];
    const kec = (await testDb.select().from(kecamatan))[0];
    const hari = hariIniJakarta();
    const mulai = new Date();

    const sisip = async (kode: string, v: Partial<typeof aduan.$inferInsert>, skor: number, y: number) => {
      const [a] = await testDb
        .insert(aduan)
        .values({
          kode,
          kategoriId: kat.id,
          keparahan: 3,
          skorPrioritas: skor,
          status: "dikerjakan",
          opdId: opdDpu.id,
          petugasId: petDpu.id,
          kecamatanId: kec.id,
          mulaiDikerjakanPada: mulai,
          lokasi: { x: 110.6, y: -7.6 - y / 1000 },
          ...v,
        })
        .returning();
      id[kode] = a.id;
    };
    await sisip(K.baru, { mulaiDikerjakanPada: null, targetSelesai: tambahHari(hari, 5) }, 50, 1);
    await sisip(K.dekat, { targetSelesai: tambahHari(hari, 1) }, 80, 2);
    await sisip(K.foto, { status: "foto_ulang", targetSelesai: tambahHari(hari, -2) }, 60, 3);
    await sisip(K.buka, { status: "dibuka_kembali", targetSelesai: tambahHari(hari, 10) }, 80, 4);
    await sisip(K.cek, { status: "menunggu_cek_bukti", targetSelesai: tambahHari(hari, 3) }, 10, 5);
    await sisip(K.tinjau, { status: "perlu_tinjau_bukti", targetSelesai: null }, 10, 6);
    await sisip(K.selesai, { status: "selesai", targetSelesai: tambahHari(hari, 3) }, 10, 7);
    await sisip(K.verif, { status: "selesai_terverifikasi" }, 10, 8);
    await sisip(K.lain, { petugasId: petDishub.id }, 99, 9);
    await sisip(K.ulang, { aduanAsalId: id[K.selesai], targetSelesai: tambahHari(hari, 7) }, 5, 10);

    await testDb.insert(riwayatStatus).values([
      { aduanId: id[K.foto], dari: "menunggu_cek_bukti", ke: "foto_ulang", oleh: null, catatan: "Foto lama", dibuatPada: new Date(Date.now() - 60000) },
      { aduanId: id[K.foto], dari: "menunggu_cek_bukti", ke: "foto_ulang", oleh: null, catatan: "Foto buram", dibuatPada: new Date(Date.now() - 1000) },
      { aduanId: id[K.selesai], dari: "menunggu_cek_bukti", ke: "selesai", oleh: null },
      { aduanId: id[K.verif], dari: "menunggu_cek_bukti", ke: "selesai", oleh: null },
    ]);
    const pt = { x: 110.6, y: -7.6 };
    const b = (kode: string, diambil: Date, keputusan: "lolos" | "gagal") => ({
      aduanId: id[kode],
      petugasId: petDpu.id,
      fotoPath: `uji/${kode}.jpg`,
      lokasi: pt,
      diambilPada: diambil,
      keputusan,
    });
    await testDb.insert(bukti).values([
      b(K.selesai, new Date(Date.now() - 3000), "lolos"),
      // bukti pertama gagal, kedua lolos: tidak dihitung lolos pertama.
      b(K.verif, new Date(Date.now() - 5000), "gagal"),
      b(K.verif, new Date(Date.now() - 2000), "lolos"),
    ]);
  }, 60000);

  it("hanya melihat tugasnya sendiri, per tab", async () => {
    const aktif = (await listTugasPetugas(petDpu, { tab: "aktif" })).map((x) => x.kode);
    expect(aktif).toEqual(expect.arrayContaining([K.baru, K.dekat, K.foto, K.buka, K.ulang]));
    expect(aktif).not.toContain(K.lain);
    expect(aktif).not.toContain(K.cek);
    const cek = (await listTugasPetugas(petDpu, { tab: "menunggu_cek" })).map((x) => x.kode);
    expect(cek).toEqual(expect.arrayContaining([K.cek, K.tinjau]));
    expect(cek).not.toContain(K.baru);
    const sel = (await listTugasPetugas(petDpu, { tab: "selesai" })).map((x) => x.kode);
    expect(sel).toEqual(expect.arrayContaining([K.selesai, K.verif]));
    const dishub = (await listTugasPetugas(petDishub, { tab: "aktif" })).map((x) => x.kode);
    expect(dishub).toContain(K.lain);
    expect(dishub).not.toContain(K.baru);
  });

  it("sisaHari, baruDiterima, label", async () => {
    const aktif = await listTugasPetugas(petDpu, { tab: "aktif" });
    const f = (k: string) => aktif.find((x) => x.kode === k)!;
    expect(f(K.baru).baruDiterima).toBe(true);
    expect(f(K.baru).label).toBe("baru_diterima");
    expect(f(K.baru).sisaHari).toBe(5);
    expect(f(K.dekat).baruDiterima).toBe(false);
    expect(f(K.dekat).label).toBeNull();
    expect(f(K.foto).label).toBe("foto_ulang");
    expect(f(K.foto).sisaHari).toBe(-2);
    expect(f(K.buka).label).toBe("dibuka_kembali");
    expect(f(K.ulang).label).toBe("laporan_ulang");
    const cek = await listTugasPetugas(petDpu, { tab: "menunggu_cek" });
    expect(cek.find((x) => x.kode === K.cek)!.sisaHari).toBeNull();
    expect(cek.find((x) => x.kode === K.tinjau)!.sisaHari).toBeNull();
    expect(cek.find((x) => x.kode === K.cek)!.targetSelesai).not.toBeNull();
  });

  it("urut skor desc lalu sisaHari asc", async () => {
    const aktif = await listTugasPetugas(petDpu, { tab: "aktif" });
    for (let i = 1; i < aktif.length; i++) {
      const a = aktif[i - 1];
      const b = aktif[i];
      expect(a.skorPrioritas).toBeGreaterThanOrEqual(b.skorPrioritas);
      if (a.skorPrioritas === b.skorPrioritas && a.sisaHari !== null && b.sisaHari !== null) {
        expect(a.sisaHari).toBeLessThanOrEqual(b.sisaHari);
      }
    }
    const kode = aktif.map((x) => x.kode);
    // skor sama 80: sisa 1 hari lebih dulu dari 10 hari.
    expect(kode.indexOf(K.dekat)).toBeLessThan(kode.indexOf(K.buka));
    expect(kode.indexOf(K.buka)).toBeLessThan(kode.indexOf(K.foto));
  });

  it("jarakM dari posisi, null tanpa posisi", async () => {
    const tanpa = await listTugasPetugas(petDpu, { tab: "aktif" });
    expect(tanpa.every((x) => x.jarakM === null)).toBe(true);
    const dengan = await listTugasPetugas(petDpu, { tab: "aktif", posisi: { lat: -7.6, lng: 110.6 } });
    const baru = dengan.find((x) => x.kode === K.baru)!;
    // 0,001 derajat lintang ~ 111 m
    expect(baru.jarakM).toBeGreaterThan(100);
    expect(baru.jarakM).toBeLessThan(125);
    const jauh = dengan.find((x) => x.kode === K.ulang)!;
    expect(jauh.jarakM!).toBeGreaterThan(baru.jarakM!);
  });

  it("listPerluTindakLanjut: foto_ulang dengan catatan terakhir", async () => {
    const d = await listPerluTindakLanjut(petDpu);
    const x = d.find((t) => t.kode === K.foto)!;
    expect(x.catatan).toBe("Foto buram");
    expect(d.every((t) => t.status === "foto_ulang")).toBe(true);
    expect(d.map((t) => t.kode)).not.toContain(K.lain);
  });

  it("ringkasan menghitung tiap angka", async () => {
    const r = await ringkasanBerandaPetugas(petDpu);
    // Tambahan dari data uji: aktif 5 (baru, dekat, foto, buka, ulang).
    expect(r.tugasAktif - awal.tugasAktif).toBe(5);
    expect(r.baruDiterima - awal.baruDiterima).toBe(1);
    expect(r.dikerjakan - awal.dikerjakan).toBe(3); // baru, dekat, ulang
    expect(r.mendekatiBatas - awal.mendekatiBatas).toBe(1); // dekat
    expect(r.menungguHasilCek - awal.menungguHasilCek).toBe(2);
    expect(r.perluTindakLanjut - awal.perluTindakLanjut).toBe(1);
    expect(r.lewatBatas - awal.lewatBatas).toBe(1); // foto
    expect(r.kerjakanDulu.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < r.kerjakanDulu.length; i++) {
      expect(r.kerjakanDulu[i - 1].skorPrioritas).toBeGreaterThanOrEqual(r.kerjakanDulu[i].skorPrioritas);
    }
    const dekat = r.perluPerhatian.find((p) => p.aduanId === id[K.dekat])!;
    expect(dekat.jenis).toBe("mendekati_batas");
    expect(dekat.keterangan).toBe("Sisa 1 hari, belum ada foto bukti");
    expect(dekat.kategoriNama).toBeTruthy();
    const foto = r.perluPerhatian.find((p) => p.aduanId === id[K.foto] && p.jenis === "foto_ulang")!;
    expect(foto.keterangan).toBe("Foto buram");
    expect(r.perluPerhatian.some((p) => p.aduanId === id[K.lain])).toBe(false);
    expect(r.kinerjaBulanIni.selesai - awal.kinerjaBulanIni.selesai).toBe(2);
    if (awal.kinerjaBulanIni.selesai === 0) expect(r.kinerjaBulanIni.persenLolosPertama).toBe(50);
    expect(milikku(K.baru)).toBe(true);
  });

  it("kinerja null bila tidak ada aduan selesai", async () => {
    const r = await ringkasanBerandaPetugas(petDishub);
    if (r.kinerjaBulanIni.selesai === 0) expect(r.kinerjaBulanIni.persenLolosPertama).toBeNull();
  });

  it("selain petugas -> AksesDitolakError", async () => {
    await expect(listTugasPetugas(operator, { tab: "aktif" })).rejects.toBeInstanceOf(AksesDitolakError);
    await expect(listPerluTindakLanjut(operator)).rejects.toBeInstanceOf(AksesDitolakError);
    await expect(ringkasanBerandaPetugas(operator)).rejects.toBeInstanceOf(AksesDitolakError);
  });
});

