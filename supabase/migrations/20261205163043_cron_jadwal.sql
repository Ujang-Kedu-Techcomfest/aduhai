-- Cron terjadwal dari database: pg_cron memanggil internal.panggil_cron() tiap 10 menit,
-- yang mengantre GET ke route /api/cron/proses-ai lewat pg_net. Rahasia ada di Supabase Vault
-- (aduhai_cron_url, aduhai_cron_secret), bukan di migrasi. Idempoten dan hanya menambah.
create extension if not exists pg_cron with schema pg_catalog;--> statement-breakpoint
create extension if not exists pg_net;--> statement-breakpoint
create schema if not exists internal;--> statement-breakpoint
revoke all on schema internal from public, anon, authenticated;--> statement-breakpoint
create or replace function internal.panggil_cron() returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_rahasia text;
begin
  select btrim(decrypted_secret) into v_url
    from vault.decrypted_secrets where name = 'aduhai_cron_url' limit 1;
  select btrim(decrypted_secret) into v_rahasia
    from vault.decrypted_secrets where name = 'aduhai_cron_secret' limit 1;

  -- Rahasia belum diatur: keluar diam-diam (pesan tanpa nilai rahasia).
  if coalesce(v_url, '') = '' or coalesce(v_rahasia, '') = '' then
    raise notice 'aduhai cron: rahasia Vault belum diatur, dilewati';
    return null;
  end if;

  -- Hanya https (atau http ke localhost/127.0.0.1 untuk uji lokal) agar rahasia tidak bocor
  -- lewat koneksi tanpa enkripsi atau ke alamat yang salah ketik.
  if v_url !~* '^https://[^/[:space:]]+'
     and v_url !~* '^http://(localhost|127\.0\.0\.1)(:[0-9]+)?(/|$)' then
    raise notice 'aduhai cron: aduhai_cron_url bukan https, dilewati';
    return null;
  end if;

  -- pg_net asinkron: fungsi hanya mengantre permintaan dan tidak menunggu hasilnya.
  -- Timeout 60 detik = maxDuration route. Hasil ada di net._http_response.
  return net.http_get(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_rahasia),
    timeout_milliseconds := 60000
  );
end;
$$;--> statement-breakpoint
revoke all on function internal.panggil_cron() from public, anon, authenticated, service_role;--> statement-breakpoint
-- cron.schedule dengan nama yang sama memperbarui job (upsert), jadi aman dijalankan ulang.
select cron.schedule('aduhai-proses', '*/10 * * * *', 'select internal.panggil_cron()');
