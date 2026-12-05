-- Realtime untuk notifikasi: badge dan daftar berubah tanpa muat ulang.
-- Idempoten (aman dijalankan ulang) dan tidak gagal bila publication belum ada.
-- Tanpa replica identity full: payload UPDATE membawa baris baru lengkap, dan klien
-- hanya membutuhkan itu. RLS notifikasi_milik_sendiri membatasi event ke pemilik baris.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifikasi'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifikasi;
  END IF;
END
$$;
