import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { aduan, kategori, kecamatan, laporan, opd, profil, riwayatStatus, tanggapan } from "@/db/schema";
import { GET } from "@/app/api/cron/proses-ai/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { buatProfilWarga } from "@/server/dal/profil";
import { hapusFotoLaporan, simpanFotoLaporan } from "@/server/foto";
import { catatTanggapan } from "@/server/dal/tanggapan";
import { prosesTanggapan } from "@/server/tanggapan/kirim";
import { tutupMasaTanggapan } from "@/server/tanggapan/tutup";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, hapusAduanUji, testDb } from "./helpers";

// Route cron: tahap tutup bisa dikendalikan; secara bawaan meneruskan ke fungsi asli.
const m = vi.hoisted(() => ({
  revalidateTag: vi.fn(),
  tutup: null as null | ((...a: unknown[]) => Promise<unknown>),
}));
vi.mock("next/cache", async (impor) => ({ ...(await impor<typeof import("next/cache")>()), revalidateTag: m.revalidateTag }));
vi.mock("@/server/tanggapan/tutup", async (impor) => {
  const asli = await impor<typeof import("@/server/tanggapan/tutup")>();
  return { ...asli, tutupMasaTanggapan: (...a: unknown[]) => (m.tutup ? m.tutup(...a) : (asli.tutupMasaTanggapan as (...x: unknown[]) => unknown)(...a)) };
});
vi.mock("@/server/ai/analisis-laporan", async (impor) => ({
  ...(await impor<typeof import("@/server/ai/analisis-laporan")>()),
  analisisFotoLaporan: vi.fn(async () => ({ status: "tidak_tersedia", alasan: "tanpa_kunci" })),
}));
vi.mock("@/server/ai/bandingkan-bukti", async (impor) => ({
  ...(await impor<typeof import("@/server/ai/bandingkan-bukti")>()),
  bandingkanBukti: vi.fn(async () => ({ status: "tidak_tersedia", alasan: "tanpa_kunci" })),
}));

const auth = adminAuthClient();
const HARI = 24 * 3600 * 1000;
const KODE = Array.from({ length: 6 }, (_, i) => `ADH-TUT-00${i + 1}`);
const CATATAN = "Masa penilaian berakhir tanpa keberatan.";
const LOKASI = { x: 111.7, y: -7.7 };
let utama: SesiPengguna;
let dua: SesiPengguna;
let petugas: SesiPengguna;
let dpuId: string;
let kat: typeof kategori.$inferSelect;
let kecamatanId: string;
const users: string[] = [];
const tersimpan: string[] = [];
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function userBaru(nama: string): Promise<SesiPengguna> {
  const { data, error } = await auth.createUser({
    email: `tut-${crypto.randomUUID()}@aduhai.test`,
    password: "rahasia-123456",
    email_confirm: true,
  });
  if (error) throw error;
  users.push(data.user.id);
  await buatProfilWarga(data.user.id, nama);
  return { id: data.user.id, role: "warga", opdId: null, nama };
}
async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

/** `selesaiMsLalu`: kapan riwayat `selesai` dibuat (ms lalu); null = tanpa riwayat. Batas = + 14 hari. */
async function buat(
  kode: string,
  o: { status?: (typeof aduan.$inferInsert)["status"]; selesaiMsLalu?: number | null } = {},
): Promise<string> {
  const [a] = await testDb
    .insert(aduan)
    .values({
      kode,
      kategoriId: kat.id,
      keparahan: 4,
      skorPrioritas: 42,
      status: o.status ?? "selesai",
      alamat: `Jl. ${kode}`,
      opdId: dpuId,
      petugasId: petugas.id,
      targetSelesai: "2026-11-01",
      kecamatanId,
      lokasi: LOKASI,
    })
    .returning();
  if (o.selesaiMsLalu !== null) {
    await testDb.insert(riwayatStatus).values({
      aduanId: a.id,
      dari: "menunggu_cek_bukti",
      ke: "selesai",
      dibuatPada: new Date(Date.now() - (o.selesaiMsLalu ?? 15 * HARI)),
    });
  }
  return a.id;
}
let nLap = 0;
async function lap(aduanId: string, s: SesiPengguna, peran: "utama" | "pendukung") {
  nLap++;
  const [l] = await testDb
    .insert(laporan)
    .values({
      kode: `LPR-TUT-${String(nLap).padStart(4, "0")}`,
      aduanId,
      pelaporId: s.id,
      peran,
      fotoPath: `uji/tut-${nLap}.jpg`,
      lokasi: LOKASI,
      statusLaporan: peran === "utama" ? "jadi_aduan" : "digabung",
      dibuatPada: new Date(Date.now() - 20 * HARI),
    })
    .returning();
  return l;
}
const ambil = async (aduanId: string) => (await testDb.select().from(aduan).where(eq(aduan.id, aduanId)))[0];
const riwayatDari = (aduanId: string) =>
  testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, aduanId)).orderBy(asc(riwayatStatus.dibuatPada));
const anakDari = (aduanId: string) => testDb.select().from(aduan).where(eq(aduan.aduanAsalId, aduanId));
const jalan = (ids: string[], limit = 100, extra: Record<string, unknown> = {}) =>
  tutupMasaTanggapan(limit, { aduanIds: ids, ...extra } as Parameters<typeof tutupMasaTanggapan>[1]);
const deps = () => ({
  simpanFoto: vi.fn(async (f: Parameters<typeof simpanFotoLaporan>[0]) => {
    const p = await simpanFotoLaporan(f);
    tersimpan.push(p);
    return p;
  }),
  hapusFoto: vi.fn((p: string) => hapusFotoLaporan(p)),
  dataPublikBerubah: vi.fn(),
});

async function tungguTertahan(n: number) {
  for (let i = 0; i < 300; i++) {
    const [r] = await testDb.execute<{ n: number }>(sql`
      select count(*)::int as n from pg_stat_activity
      where datname = current_database() and pid <> pg_backend_pid() and wait_event_type = 'Lock'`);
    if (Number(r.n) >= n) return;
    await sleep(25);
  }
  throw new Error(`barrier: tidak ada ${n} permintaan yang tertahan`);
}
async function serempak<T>(aduanId: string, mulai: Array<() => Promise<T>>): Promise<PromiseSettledResult<T>[]> {
  const janji: Promise<T>[] = [];
  await testDb.transaction(async (tx) => {
    await tx.execute(sql`select 1 from aduan where id = ${aduanId} for update`);
    for (const [i, f] of mulai.entries()) {
      const p = f();
      p.catch(() => {});
      janji.push(p);
      await tungguTertahan(i + 1);
    }
  });
  return Promise.allSettled(janji);
}
const nilaiHasil = <T>(r: PromiseSettledResult<T>): T => {
  if (r.status === "rejected") throw r.reason;
  return r.value;
};

async function bersihkan() {
  // Semua keturunan (laporan ulang) ikut dihapus.
  const baris = await testDb.execute<{ kode: string }>(sql`
    with recursive r as (
      select id, kode from aduan where kode in (${sql.join(KODE.map((k) => sql`${k}`), sql`, `)})
      union select a.id, a.kode from aduan a join r on a.aduan_asal_id = r.id)
    select kode from r`);
  await hapusAduanUji(baris.map((b) => b.kode));
  if (users.length) await testDb.delete(laporan).where(inArray(laporan.pelaporId, users));
  if (tersimpan.length) await createAdminClient().storage.from("laporan").remove(tersimpan.splice(0));
}

beforeAll(async () => {
  await seed(testDb, auth);
  await bersihkan();
  petugas = await sesiDari(AKUN_DEMO.petugas.email);
  utama = await userBaru("Warga Utama");
  dua = await userBaru("Warga Dua");
  dpuId = (await testDb.select().from(opd)).find((o) => o.singkatan === "DPU")!.id;
  kat = (await testDb.select().from(kategori)).find((k) => k.kode === "jalan_jembatan")!;
  kecamatanId = (await testDb.select().from(kecamatan))[0].id;
}, 60000);
beforeEach(() => {
  m.tutup = null;
  m.revalidateTag.mockClear();
});
afterEach(bersihkan);
afterAll(async () => {
  await bersihkan();
  for (const u of users) {
    await testDb.delete(profil).where(eq(profil.id, u));
    await auth.deleteUser(u).catch(() => {});
  }
  await closeTestDb();
});

describe("tutupMasaTanggapan", () => {
  it("lewat masa: selesai_terverifikasi dengan riwayat sistem; hasil dihitung", async () => {
    const a = await buat(KODE[0]);
    expect(await jalan([a])).toEqual({ diproses: 1, ditutup: 1, gagal: 0 });
    expect((await ambil(a)).status).toBe("selesai_terverifikasi");
    expect((await riwayatDari(a)).at(-1)).toMatchObject({ dari: "selesai", ke: "selesai_terverifikasi", oleh: null, catatan: CATATAN });
    // Idempoten: aduan sudah tertutup tidak diproses lagi.
    expect(await jalan([a])).toEqual({ diproses: 0, ditutup: 0, gagal: 0 });
    expect((await riwayatDari(a)).filter((r) => r.ke === "selesai_terverifikasi")).toHaveLength(1);
  });

  it("belum lewat (satu menit lagi) tidak ditutup; tepat setelah batas ditutup", async () => {
    const belum = await buat(KODE[0], { selesaiMsLalu: 14 * HARI - 60_000 });
    const lewat = await buat(KODE[1], { selesaiMsLalu: 14 * HARI + 1000 });
    expect(await jalan([belum, lewat])).toEqual({ diproses: 1, ditutup: 1, gagal: 0 });
    expect((await ambil(belum)).status).toBe("selesai");
    expect((await ambil(lewat)).status).toBe("selesai_terverifikasi");
  });

  it("riwayat selesai terbaru menentukan batas (bukan yang lama)", async () => {
    const a = await buat(KODE[0], { selesaiMsLalu: 30 * HARI });
    await testDb.insert(riwayatStatus).values({ aduanId: a, dari: "dibuka_kembali", ke: "selesai", dibuatPada: new Date(Date.now() - HARI) });
    expect(await jalan([a])).toEqual({ diproses: 0, ditutup: 0, gagal: 0 });
    expect((await ambil(a)).status).toBe("selesai");
  });

  it("tanpa riwayat selesai: tidak pernah ditutup", async () => {
    const a = await buat(KODE[0], { selesaiMsLalu: null });
    expect(await jalan([a])).toEqual({ diproses: 0, ditutup: 0, gagal: 0 });
    expect((await ambil(a)).status).toBe("selesai");
  });

  it("status selain selesai tidak disentuh", async () => {
    const a = await buat(KODE[0], { status: "dikerjakan" });
    const b = await buat(KODE[1], { status: "selesai_terverifikasi" });
    expect(await jalan([a, b])).toEqual({ diproses: 0, ditutup: 0, gagal: 0 });
    expect((await ambil(a)).status).toBe("dikerjakan");
    expect(await riwayatDari(b)).toHaveLength(1);
  });

  it("ada belum_beres: tidak ditutup; hanya beres: ditutup", async () => {
    const a = await buat(KODE[0]);
    const l = await lap(a, utama, "utama");
    await testDb.insert(tanggapan).values({ aduanId: a, wargaId: utama.id, nilai: "belum_beres", komentar: "Rusak lagi", laporanId: l.id });
    const b = await buat(KODE[1]);
    await lap(b, dua, "utama");
    await testDb.insert(tanggapan).values({ aduanId: b, wargaId: dua.id, nilai: "beres", bintang: 5 });
    expect(await jalan([a, b])).toEqual({ diproses: 1, ditutup: 1, gagal: 0 });
    expect((await ambil(a)).status).toBe("selesai");
    expect((await ambil(b)).status).toBe("selesai_terverifikasi");
  });

  it("belum_beres dari pendukung (bukan pelapor utama) juga menahan penutupan oleh cron", async () => {
    const a = await buat(KODE[0]);
    await lap(a, utama, "utama");
    const l2 = await lap(a, dua, "pendukung");
    await testDb.insert(tanggapan).values({ aduanId: a, wargaId: dua.id, nilai: "belum_beres", komentar: "Masih rusak", laporanId: l2.id });
    expect(await jalan([a])).toEqual({ diproses: 0, ditutup: 0, gagal: 0 });
    expect((await ambil(a)).status).toBe("selesai");
  });

  it("terlama dulu dan batas limit", async () => {
    const baru = await buat(KODE[0], { selesaiMsLalu: 15 * HARI });
    const lama = await buat(KODE[1], { selesaiMsLalu: 40 * HARI });
    const tengah = await buat(KODE[2], { selesaiMsLalu: 20 * HARI });
    expect(await jalan([baru, lama, tengah], 2)).toEqual({ diproses: 2, ditutup: 2, gagal: 0 });
    expect((await ambil(lama)).status).toBe("selesai_terverifikasi");
    expect((await ambil(tengah)).status).toBe("selesai_terverifikasi");
    expect((await ambil(baru)).status).toBe("selesai");
  });

  it("item rusak dicatat gagal, tidak menghalangi yang lain, dan tidak menghabiskan kuota batch", async () => {
    const [a, b, c] = [await buat(KODE[0], { selesaiMsLalu: 40 * HARI }), await buat(KODE[1], { selesaiMsLalu: 30 * HARI }), await buat(KODE[2], { selesaiMsLalu: 20 * HARI })];
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const asli = await import("@/server/dal/tanggapan");
    const h = await jalan([a, b, c], 2, {
      tutupSatu: async (id: string) => {
        if (id === a) throw new Error("rusak");
        return asli.tutupAduanBilaMasaHabis(id);
      },
    });
    log.mockRestore();
    expect(h).toEqual({ diproses: 3, ditutup: 2, gagal: 1 });
    expect((await ambil(a)).status).toBe("selesai");
    expect((await ambil(b)).status).toBe("selesai_terverifikasi");
    expect((await ambil(c)).status).toBe("selesai_terverifikasi");
  });

  it("pengambilan kandidat gagal di iterasi berikutnya: hasil sebagian dikembalikan; di panggilan pertama dilempar", async () => {
    const a = await buat(KODE[0], { selesaiMsLalu: 40 * HARI });
    const asli = await import("@/server/dal/tanggapan");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    let n = 0;
    const h = await jalan([a], 5, {
      listKandidat: async (...x: Parameters<typeof asli.listAduanPenutupan>) => {
        if (n++ > 0) throw new Error("db putus");
        return asli.listAduanPenutupan(...x);
      },
    });
    expect(h).toEqual({ diproses: 1, ditutup: 1, gagal: 1 });
    expect((await ambil(a)).status).toBe("selesai_terverifikasi");
    await expect(
      jalan([a], 5, { listKandidat: async () => { throw new Error("db putus"); } }),
    ).rejects.toThrow("db putus");
    log.mockRestore();
  });
});

describe("serempak dengan penilaian (barrier, fungsi asli)", () => {
  it("cron lebih dulu dari belum beres: aduan ditutup, penilaian terlambat ditolak tanpa baris", async () => {
    const a = await buat(KODE[0]);
    await lap(a, utama, "utama");
    await lap(a, dua, "pendukung");
    const r = await serempak<unknown>(a, [
      () => jalan([a]),
      () => catatTanggapan(dua, { aduanId: a, nilai: "belum_beres", alasan: "Lubang muncul lagi" }),
    ]);
    // `catatTanggapan` langsung (tanpa pra-cek) supaya benar-benar mengantre di kunci; ditolak karena masa sudah lewat.
    expect(nilaiHasil(r[0])).toEqual({ diproses: 1, ditutup: 1, gagal: 0 });
    expect(nilaiHasil(r[1])).toEqual({ ok: false, pesan: "Masa penilaian sudah berakhir." });
    expect((await ambil(a)).status).toBe("selesai_terverifikasi");
    expect(await testDb.select().from(tanggapan).where(eq(tanggapan.aduanId, a))).toEqual([]);
    expect(await anakDari(a)).toEqual([]);
  });

  it("belum beres mulai di dalam masa, cron mulai setelah batas: kunci memutuskan, aduan tidak ditutup", async () => {
    // Batas 1,5 dtk lagi.
    const a = await buat(KODE[0], { selesaiMsLalu: 14 * HARI - 1500 });
    await lap(a, utama, "utama");
    await lap(a, dua, "pendukung");
    const r = await serempak<unknown>(a, [
      () => prosesTanggapan(dua, { aduanId: a, nilai: "belum_beres", alasan: "Lubang muncul lagi" } as never, deps()),
      async () => {
        await sleep(2200); // lewati batas sebelum cron mengambil kandidat
        return jalan([a]);
      },
    ]);
    expect(nilaiHasil(r[0])).toMatchObject({ ok: true, status: "selesai", laporanUlang: { baru: true } });
    expect(nilaiHasil(r[1])).toEqual({ diproses: 1, ditutup: 0, gagal: 0 });
    expect((await ambil(a)).status).toBe("selesai");
    expect((await riwayatDari(a)).filter((x) => x.ke === "selesai_terverifikasi")).toEqual([]);
    expect(await anakDari(a)).toHaveLength(1);
    expect(await testDb.select().from(tanggapan).where(eq(tanggapan.aduanId, a))).toHaveLength(1);
  });

  it("beres utama mulai di dalam masa lebih dulu dari cron: satu keputusan, satu riwayat terverifikasi", async () => {
    const a = await buat(KODE[0], { selesaiMsLalu: 14 * HARI - 1500 });
    await lap(a, utama, "utama");
    const r = await serempak<unknown>(a, [
      () => prosesTanggapan(utama, { aduanId: a, nilai: "beres", bintang: 5 } as never, deps()),
      async () => {
        await sleep(2200);
        return jalan([a]);
      },
    ]);
    expect(nilaiHasil(r[0])).toEqual({ ok: true, status: "selesai_terverifikasi", laporanUlang: null });
    expect(nilaiHasil(r[1])).toEqual({ diproses: 1, ditutup: 0, gagal: 0 });
    expect((await riwayatDari(a)).filter((x) => x.ke === "selesai_terverifikasi")).toHaveLength(1);
    expect(await testDb.select().from(tanggapan).where(eq(tanggapan.aduanId, a))).toHaveLength(1);
  });

  it("dua cron bersamaan: tepat satu riwayat terverifikasi", async () => {
    const a = await buat(KODE[0]);
    const r = (await serempak<Awaited<ReturnType<typeof jalan>>>(a, [() => jalan([a]), () => jalan([a])])).map(nilaiHasil);
    expect(r.reduce((n, x) => n + x.ditutup, 0)).toBe(1);
    expect((await riwayatDari(a)).filter((x) => x.ke === "selesai_terverifikasi")).toHaveLength(1);
  });
});

describe("route GET /api/cron/proses-ai (tahap tanggapan)", () => {
  const req = () => new Request("http://localhost/api/cron/proses-ai", { headers: { authorization: "Bearer rahasia-uji" } });
  beforeEach(() => vi.stubEnv("CRON_SECRET", "rahasia-uji"));

  it("respons {tanggapan, laporan, bukti}; tutup dipanggil pertama dengan limit 100; revalidate bila ditutup", async () => {
    const urutan: string[] = [];
    m.tutup = vi.fn(async (...a: unknown[]) => {
      urutan.push(`tutup:${String(a[0])}`);
      return { diproses: 1, ditutup: 1, gagal: 0 };
    });
    const res = await GET(req());
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(Object.keys(j).sort()).toEqual(["bukti", "laporan", "tanggapan"]);
    expect(j.tanggapan).toEqual({ diproses: 1, ditutup: 1, gagal: 0 });
    expect(urutan).toEqual(["tutup:100"]);
    expect(m.revalidateTag).toHaveBeenCalledWith("aduan-publik", "max");
  });

  it("tanpa yang ditutup: tidak revalidate dari tahap ini", async () => {
    m.tutup = async () => ({ diproses: 0, ditutup: 0, gagal: 0 });
    await GET(req());
    expect(m.revalidateTag).not.toHaveBeenCalled();
  });

  it("tahap tanggapan melempar: 500, tanggapan null, laporan dan bukti tetap jalan", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    m.tutup = async () => {
      throw new Error("db mati");
    };
    const res = await GET(req());
    log.mockRestore();
    expect(res.status).toBe(500);
    const j = await res.json();
    expect(j.tanggapan).toBeNull();
    expect(Object.keys(j.laporan).sort()).toEqual(["diproses", "ditolak", "gagal", "jadiAduan", "tertunda"]);
    expect(Object.keys(j.bukti).sort()).toEqual(["diproses", "gagal", "perluTinjau", "selesai", "tertunda"]);
  });
});
