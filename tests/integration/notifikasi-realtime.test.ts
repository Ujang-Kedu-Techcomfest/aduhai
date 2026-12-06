import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { notifikasi, profil } from "@/db/schema";
import { berlanggananNotifikasi } from "@/lib/notifikasi-realtime";
import { adminAuthClient, closeTestDb, testDb } from "./helpers";

const auth = adminAuthClient();
const EMAIL_A = "rt-a@aduhai.test";
const EMAIL_B = "rt-b@aduhai.test";
const PASSWORD = "Rt-uji-aman-12345";
const opsi = { auth: { persistSession: false, autoRefreshToken: false } };
let idA: string;
let idB: string;
let klienA: SupabaseClient;
let klienB: SupabaseClient;

async function hapusUser() {
  const { data } = await auth.listUsers({ perPage: 1000 });
  for (const u of data?.users ?? []) {
    if (u.email === EMAIL_A || u.email === EMAIL_B) await auth.deleteUser(u.id); // profil + notifikasi cascade
  }
}

async function masuk(email: string) {
  const k = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    opsi,
  );
  const { data, error } = await k.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  k.realtime.setAuth(data.session!.access_token);
  return k;
}

async function realtimeTerjangkau() {
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/realtime/v1/api/health`, {
      signal: AbortSignal.timeout(2000),
    });
    return r.status < 500;
  } catch {
    return false;
  }
}

const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));

/*
 * Status SUBSCRIBED dari klien hanya berarti join kanal diterima; langganan postgres_changes di sisi server (slot
 * replikasi tenant Realtime) bisa siap belakangan, terutama saat tenant dingin atau DB sibuk. INSERT yang terjadi di
 * celah itu hilang tanpa jejak (dugaan penyebab uji ini kadang gagal di suite penuh dan lulus sendirian). Maka sebelum
 * menyuntik data uji, kirim baris "probe" berulang sampai penerimanya benar-benar menerima event.
 */
async function pastikanSiap(penerimaId: string, sink: string[]) {
  for (let i = 0; i < 40; i++) {
    await testDb.insert(notifikasi).values({ penerimaId, jenis: "uji", judul: `probe-${i}` });
    await tunggu(250);
    if (sink.some((s) => s.startsWith("baru:probe-"))) return;
  }
  throw new Error("langganan Realtime tidak pernah siap (tidak ada event probe diterima)");
}

describe("notifikasi realtime", () => {
  beforeAll(async () => {
    await hapusUser();
    for (const [email, nama] of [
      [EMAIL_A, "RT A"],
      [EMAIL_B, "RT B"],
    ] as const) {
      const { data, error } = await auth.createUser({ email, password: PASSWORD, email_confirm: true });
      if (error) throw error;
      await testDb.insert(profil).values({ id: data.user.id, nama, role: "warga" });
      if (email === EMAIL_A) idA = data.user.id;
      else idB = data.user.id;
    }
    klienA = await masuk(EMAIL_A);
    klienB = await masuk(EMAIL_B);
  });

  afterAll(async () => {
    await klienA?.removeAllChannels();
    await klienB?.removeAllChannels();
    await hapusUser();
    await closeTestDb();
  });

  it("tabel notifikasi ada di publication supabase_realtime (satu kali)", async () => {
    const rows = await testDb.execute<{ n: string }>(
      sql`select count(*)::text n from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifikasi'`,
    );
    expect(rows[0].n).toBe("1");
  });

  it("RLS: B hanya melihat notifikasi miliknya lewat select", async () => {
    await testDb.insert(notifikasi).values([
      { penerimaId: idA, jenis: "uji", judul: "untuk A" },
      { penerimaId: idB, jenis: "uji", judul: "untuk B" },
    ]);
    const b = await klienB.from("notifikasi").select("penerima_id, judul");
    expect(b.error).toBeNull();
    expect(b.data).toEqual([{ penerima_id: idB, judul: "untuk B" }]);
    const a = await klienA.from("notifikasi").select("penerima_id");
    expect(a.data).toEqual([{ penerima_id: idA }]);
    // B tidak bisa memfilter ke id A.
    const tebak = await klienB.from("notifikasi").select("id").eq("penerima_id", idA);
    expect(tebak.data).toEqual([]);
  });

  it("realtime nyata: A menerima INSERT/UPDATE miliknya; B yang menyadap filter A tidak menerima apa pun", async (ctx) => {
    if (!(await realtimeTerjangkau())) {
      if (process.env.AKTIFKAN_UJI_REALTIME === "1") throw new Error("Realtime lokal tidak terjangkau");
      ctx.skip("Realtime lokal tidak terjangkau (supabase start belum jalan)");
    }
    await testDb.execute(sql`delete from notifikasi where penerima_id in (${idA}, ${idB})`); // bersihkan baris uji RLS
    const diA: string[] = [];
    const diBAsli: string[] = [];
    const diBSadap: string[] = [];
    const status = (k: SupabaseClient, id: string, sink: string[]) =>
      new Promise<() => void>((res, rej) => {
        const t = setTimeout(() => rej(new Error("subscribe timeout")), 8000);
        const berhenti = berlanggananNotifikasi(
          k,
          id,
          { onBaru: (b) => sink.push(`baru:${b.judul}`), onBerubah: (b) => sink.push(`ubah:${b.judul}`) },
          (st) => {
            if (st === "SUBSCRIBED") {
              clearTimeout(t);
              res(berhenti);
            }
          },
        );
      });
    const lepasA = await status(klienA, idA, diA);
    const lepasB = await status(klienB, idB, diBAsli);
    // Penyadapan: B memasang filter penerima A langsung di klien mentah (tanpa pagar klien).
    let sadap!: ReturnType<SupabaseClient["channel"]>;
    await new Promise<void>((res, rej) => {
      const t = setTimeout(() => rej(new Error("sadap subscribe timeout")), 8000);
      sadap = klienB
        .channel("sadap-a")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "notifikasi", filter: `penerima_id=eq.${idA}` },
          (p) => diBSadap.push(JSON.stringify(p.new)),
        )
        .subscribe((st) => {
          if (st === "SUBSCRIBED") {
            clearTimeout(t);
            res();
          }
        });
    });

    await pastikanSiap(idA, diA);
    await pastikanSiap(idB, diBAsli);
    await tunggu(500); // biarkan event probe yang masih di perjalanan tiba, lalu abaikan lewat filter rt-1
    const [baris] = await testDb
      .insert(notifikasi)
      .values({ penerimaId: idA, jenis: "uji", judul: "rt-1" })
      .returning();
    await testDb.execute(sql`update notifikasi set dibaca = true where id = ${baris.id}`);
    const hanyaUji = (sink: string[]) => sink.filter((s) => s.endsWith(":rt-1"));
    await vi.waitFor(() => expect(hanyaUji(diA)).toEqual(["baru:rt-1", "ubah:rt-1"]), { timeout: 10000, interval: 100 });
    await tunggu(1500); // masa tenggang untuk yang negatif
    expect(hanyaUji(diBAsli)).toEqual([]);
    expect(diBSadap).toEqual([]);
    lepasA();
    lepasB();
    await klienB.removeChannel(sadap);
  }, 30000);
});
