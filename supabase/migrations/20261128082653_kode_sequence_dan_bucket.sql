-- Sequence kode aduan/laporan: nilai awal dihitung dari kode yang sudah ada,
-- sehingga nextval pertama = angka terbesar + 1 (aman di DB baru maupun DB berisi seed).
create sequence if not exists public.kode_aduan_seq;
--> statement-breakpoint
create sequence if not exists public.kode_laporan_seq;
--> statement-breakpoint
select setval('public.kode_aduan_seq',
  greatest(coalesce(max(substring(kode from '[0-9]+$')::int), 0), 1),
  max(substring(kode from '[0-9]+$')::int) is not null) from public.aduan;
--> statement-breakpoint
select setval('public.kode_laporan_seq',
  greatest(coalesce(max(substring(kode from '[0-9]+$')::int), 0), 1),
  max(substring(kode from '[0-9]+$')::int) is not null) from public.laporan;
--> statement-breakpoint
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('laporan', 'laporan', false, 2097152, '{image/jpeg,image/webp}')
on conflict (id) do nothing;
