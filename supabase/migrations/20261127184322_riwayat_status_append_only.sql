create or replace function public.riwayat_status_tolak_ubah() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'riwayat_status hanya bisa ditambah, tidak bisa diubah atau dihapus';
end;
$$;
--> statement-breakpoint
create trigger riwayat_status_append_only
before update or delete on public.riwayat_status
for each row execute function public.riwayat_status_tolak_ubah();
--> statement-breakpoint
create trigger riwayat_status_no_truncate
before truncate on public.riwayat_status
for each statement execute function public.riwayat_status_tolak_ubah();
