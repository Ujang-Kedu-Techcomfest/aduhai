import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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

  it("tabel lain tidak ikut dipublikasikan oleh migrasi ini (hanya notifikasi di public)", async () => {
    const rows = await testDb.execute<{ tablename: string }>(
      sql`select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'`,
    );
    expect(rows.map((r) => r.tablename)).toEqual(["notifikasi"]);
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
    if (!(await realtimeTerjangkau())) ctx.skip("Realtime lokal tidak terjangkau (supabase start belum jalan)");
    const diA: string[] = [];
    const diBAsli: string[] = [];
    const diBSadap: string[] = [];
    const siap = (k: SupabaseClient, id: string, sink: string[]) =>
      new Promise<() => void>((res, rej) => {
        const t = setTimeout(() => rej(new Error("subscribe timeout")), 8000);
        const berhenti = berlanggananNotifikasi(
          k,
          id,
          { onBaru: (b) => sink.push(`baru:${b.judul}`), onBerubah: (b) => sink.push(`ubah:${b.judul}`) },
          (status) => {
            if (status === "SUBSCRIBED") {
              clearTimeout(t);
              res(berhenti);
            }
          },
        );
      });
    const lepasA = await siap(klienA, idA, diA);
    const lepasB = await siap(klienB, idB, diBAsli);
    // Penyadapan: B memasang filter penerima A langsung di klien mentah (tanpa pagar klien).
    const sadap = klienB
      .channel("sadap-a")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifikasi", filter: `penerima_id=eq.${idA}` },
        (p) => diBSadap.push(JSON.stringify(p.new)),
      )
      .subscribe();
    await tunggu(1500);

    const [baris] = await testDb
      .insert(notifikasi)
      .values({ penerimaId: idA, jenis: "uji", judul: "rt-1" })
      .returning();
    await testDb.execute(sql`update notifikasi set dibaca = true where id = ${baris.id}`);
    await tunggu(3000);

    expect(diA).toEqual(["baru:rt-1", "ubah:rt-1"]);
    expect(diBAsli).toEqual([]);
    expect(diBSadap).toEqual([]);
    lepasA();
    lepasB();
    await klienB.removeChannel(sadap);
  }, 30000);
});
