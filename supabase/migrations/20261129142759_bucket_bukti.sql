insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bukti', 'bukti', false, 2097152, '{image/jpeg,image/webp}')
on conflict (id) do nothing;
