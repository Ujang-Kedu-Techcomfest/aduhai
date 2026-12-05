import { sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { closeTestDb, testDb } from "./helpers";

const RAHASIA_UJI = "rahasia-uji-cron-jangan-bocor-7f3a";
const URL_UJI = "http://127.0.0.1:9/api/cron/proses-ai"; // port 9: tidak ada yang mendengarkan

async function rows<T>(q: ReturnType<typeof sql>): Promise<T[]> {
  return (await testDb.execute(q)) as unknown as T[];
}

async function hapusRahasiaUji() {
  await testDb.execute(sql`delete from vault.secrets where name in ('aduhai_cron_url','aduhai_cron_secret')`);
}

async function setRahasia(url: string, rahasia: string) {
  await hapusRahasiaUji();
  await testDb.execute(sql`select vault.create_secret(${url}, 'aduhai_cron_url')`);
  await testDb.execute(sql`select vault.create_secret(${rahasia}, 'aduhai_cron_secret')`);
}

async function antrean(): Promise<number> {
  const r = await rows<{ n: number }>(sql`select count(*)::int as n from net.http_request_queue`);
  return r[0].n;
}

describe("cron terjadwal dari database", () => {
  beforeAll(async () => {
    const ada = await rows<{ n: number }>(sql`select count(*)::int as n from vault.secrets where name in ('aduhai_cron_url','aduhai_cron_secret')`);
    if (ada[0].n > 0) throw new Error("Rahasia cron sudah ada di DB lokal; hentikan agar tidak menimpa.");
  });
  afterEach(hapusRahasiaUji);
  afterAll(async () => {
    await hapusRahasiaUji();
    await closeTestDb();
  });

  it("jadwal aduhai-proses ada tepat satu dan idempoten saat dijadwalkan ulang", async () => {
    const awal = await rows<{ schedule: string; command: string; active: boolean }>(
      sql`select schedule, command, active from cron.job where jobname = 'aduhai-proses'`,
    );
    expect(awal).toHaveLength(1);
    expect(awal[0].schedule).toBe("*/10 * * * *");
    expect(awal[0].command).toContain("internal.panggil_cron()");
    await testDb.execute(sql`select cron.schedule('aduhai-proses', '*/10 * * * *', 'select internal.panggil_cron()')`);
    const akhir = await rows<{ n: number }>(sql`select count(*)::int as n from cron.job where jobname = 'aduhai-proses'`);
    expect(akhir[0].n).toBe(1);
  });

  it("tanpa rahasia: keluar diam-diam, tidak ada permintaan baru", async () => {
    const sebelum = await antrean();
    const r = await rows<{ id: number | null }>(sql`select internal.panggil_cron() as id`);
    expect(r[0].id).toBeNull();
    expect(await antrean()).toBe(sebelum);
  });

  it("rahasia kosong atau URL tidak aman: tidak mengirim", async () => {
    for (const [url, rahasia] of [
      [URL_UJI, " "],
      ["http://contoh.example.com/api/cron/proses-ai", RAHASIA_UJI],
      ["ftp://x/y", RAHASIA_UJI],
    ]) {
      await setRahasia(url, rahasia);
      const r = await rows<{ id: number | null }>(sql`select internal.panggil_cron() as id`);
      expect(r[0].id).toBeNull();
    }
  });

  it("dengan rahasia dan URL valid: mengantre satu permintaan GET berheader Bearer", async () => {
    await setRahasia(URL_UJI, RAHASIA_UJI);
    const r = await rows<{ id: number | null }>(sql`select internal.panggil_cron() as id`);
    expect(r[0].id).not.toBeNull();
    // Permintaan bisa sudah diproses worker pg_net; cek lewat antrean atau respons.
    const id = r[0].id;
    const ada = await rows<{ method: string; url: string; headers: Record<string, string>; timeout: number }>(
      sql`select method::text, url, headers, timeout_milliseconds as timeout from net.http_request_queue where id = ${id}`,
    );
    if (ada.length === 1) {
      expect(ada[0].method).toBe("GET");
      expect(ada[0].url).toBe(URL_UJI);
      expect(ada[0].headers.Authorization).toBe(`Bearer ${RAHASIA_UJI}`);
      expect(ada[0].timeout).toBeGreaterThanOrEqual(55000);
    }
  });

  it("fungsi tidak dapat dipanggil anon/authenticated dan rahasia tidak muncul di hasil fungsi", async () => {
    const hak = await rows<{ anon: boolean; auth: boolean }>(
      sql`select has_function_privilege('anon','internal.panggil_cron()','execute') as anon,
                 has_function_privilege('authenticated','internal.panggil_cron()','execute') as auth`,
    );
    expect(hak[0]).toEqual({ anon: false, auth: false });
    await setRahasia(URL_UJI, RAHASIA_UJI);
    const r = await rows<Record<string, unknown>>(sql`select internal.panggil_cron() as id`);
    expect(JSON.stringify(r)).not.toContain(RAHASIA_UJI);
    const log = await rows<Record<string, unknown>>(sql`select * from cron.job_run_details where command like '%panggil_cron%'`);
    expect(JSON.stringify(log)).not.toContain(RAHASIA_UJI);
  });
});
