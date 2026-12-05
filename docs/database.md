# Database

Postgres di Supabase dengan ekstensi PostGIS. Skema ditulis di `src/db/schema.ts` (Drizzle). Migrasi dibuat dengan `npm run db:generate` dan disimpan di `supabase/migrations/`.

Konvensi:
- Nama tabel dan kolom memakai snake_case di database dan camelCase di TypeScript.
- Semua id memakai `uuid`. Semua waktu memakai `timestamptz`.
- Lokasi memakai `geometry(point, 4326)` dengan index GiST. **x = longitude, y = latitude.** Jarak dalam meter dihitung dengan cast ke `geography`.
- RLS aktif di semua tabel `public`. Satu-satunya policy: `notifikasi_milik_sendiri` (select, role `authenticated`, hanya baris milik `auth.uid()`). Koneksi Drizzle melewati RLS, jadi hak akses per role ditegakkan di `src/server/dal/`.
- Kolom nilai terbatas (role, status, jenis, keputusan, dan sejenisnya) memakai enum Postgres dengan nilai persis spec §6/§7.
- Tipe `geometry(point, 4326)` dan `geometry(multipolygon, 4326)` ditulis lewat `src/db/geometri.ts`, karena `geometry()` bawaan Drizzle tidak menyimpan SRID dan tidak mendukung multipolygon.
- Index: GiST di setiap kolom `lokasi`. Btree di `aduan(status)`, `aduan(opd_id)`, `aduan(petugas_id)`, `laporan(pelapor_id)`.
- Index btree `aduan_aduan_asal_id_idx` pada `aduan(aduan_asal_id)` (menelusuri laporan ulang).
- Sub-rencana 06 (migrasi `20261201145052_glorious_black_cat`, hanya menambah): index `aduan_dibuat_pada_idx` pada `aduan(dibuat_pada)` (jendela 12 bulan statistik/titik rawan dan periode bulanan) dan `riwayat_status_ke_dibuat_pada_idx` pada `riwayat_status(ke, dibuat_pada)` (peristiwa `selesai`/`dikerjakan` per periode). Pada data lokal yang kecil planner tetap memilih seq scan; indeks ini dipasang karena pertumbuhan data, bukan terbukti lewat `explain` kecil. `aduan(kategori_id, status)` tidak ditambah: klaster memartisi per kategori lewat window sort, bukan pencarian indeks.
- Laporan ulang (sub-rencana 06): enum `jenis_ulang` (`belum_beres`, `otomatis`) dan kolom `aduan.jenis_ulang` (null). Check `aduan_jenis_ulang_asal`: `jenis_ulang` terisi bila dan hanya bila `aduan_asal_id` terisi. `belum_beres` = anak dari penilaian warga (`catatTanggapan`); `otomatis` = laporan biasa (kirim langsung atau cron AI) yang jatuh dalam `pengaturan.radius_duplikat_m` dari aduan sekategori berstatus `selesai`/`selesai_terverifikasi` yang selesai (`selesaiPadaSql`, jam DB) <= 180 hari lalu. Migrasi `laporan_ulang_otomatis` hanya menambah: membuat enum dan kolom, mengisi `belum_beres` pada semua baris ber-`aduan_asal_id` (aman di data cloud, semua baris lama adalah anak penilaian), baru lalu memasang check. Tautan otomatis ditetapkan saat aduan dibuat; koreksi kategori oleh admin sesudahnya tidak menautkan atau melepas ulang.
- **Gerbang deploy wajib untuk migrasi `20261130153723_adorable_tempest`** (sub-rencana 05): sebelum dipasang ke DB cloud, kedua query ini harus mengembalikan 0 baris, kalau tidak pembuatan unique index/constraint gagal. Migrasi tidak mengubah data.
  - `select aduan_id, jenis, count(*) from sengketa where status = 'terbuka' group by 1, 2 having count(*) > 1;`
  - `select aduan_id, warga_id, count(*) from tanggapan group by 1, 2 having count(*) > 1;`
- `laporan.foto_path` boleh null (laporan tanpa foto; frontend memakai `FOTO_PLACEHOLDER`).
- Index btree `tanggapan_laporan_id_idx` pada `tanggapan(laporan_id)` (FK ke laporan tanpa indeks otomatis; dipakai saat laporan ulang dihapus/ditelusuri).
- Index btree tambahan di `aduan_id` pada `laporan`, `bukti`, `tanggapan`, `riwayat_status`, `sengketa`, `perpanjangan`, dan di `notifikasi(penerima_id)` (ditambah `notifikasi(penerima_id, dibaca, dibuat_pada desc)` di migrasi `20261205143556_notifikasi_kategori_kunci`).
- `riwayat_status` append-only di level database: trigger `riwayat_status_append_only` menolak UPDATE, DELETE, dan TRUNCATE (migrasi `*_riwayat_status_append_only.sql`).
- `sengketa` dan `perpanjangan` punya `dibuat_pada` (timestamptz, default now()).
- Migrasi pertama (`*_enable_postgis.sql`) membuat ekstensi PostGIS di schema `extensions`. Migrasi tabel berikutnya.

Status: **Tersedia** (sub-rencana 01, Task 3).

## ERD

```mermaid
erDiagram
    kabupaten_kota ||--o{ kecamatan : punya
    kabupaten_kota ||--o{ opd : punya
    opd ||--o{ opd_kategori : menangani
    kategori ||--o{ opd_kategori : ditangani
    opd ||--o{ profil : "operator/petugas"
    kecamatan ||--o{ profil : domisili
    kategori ||--o{ aduan : jenis
    opd ||--o{ aduan : menangani
    profil ||--o{ aduan : "petugas"
    kecamatan ||--o{ aduan : lokasi
    aduan ||--o{ aduan : "laporan ulang (aduan_asal_id)"
    aduan ||--o{ laporan : terdiri_dari
    profil ||--o{ laporan : pelapor
    aduan ||--o{ bukti : punya
    profil ||--o{ bukti : petugas
    aduan ||--o{ tanggapan : dinilai
    profil ||--o{ tanggapan : warga
    aduan ||--o{ sengketa : punya
    aduan ||--o{ perpanjangan : punya
    aduan ||--o{ riwayat_status : tercatat
    profil ||--o{ riwayat_status : oleh
    profil ||--o{ notifikasi : penerima
    profil ||--o{ cek_kemiripan : pelapor
    aduan ||--o{ cek_kemiripan : kandidat
    aduan ||--o{ kandidat_duplikat : "aduan baru"
    aduan ||--o{ kandidat_duplikat : "aduan mirip"

    aduan {
        uuid id PK
        text kode UK "ADH-000123"
        uuid kategori_id FK
        uuid opd_id FK "null sampai disposisi"
        uuid petugas_id FK "null sampai ditugaskan"
        status_aduan status
        geometry lokasi
        text alamat
        uuid kecamatan_id FK
        smallint keparahan "1-5"
        smallint skor_prioritas "0-100"
        date target_selesai
        uuid aduan_asal_id FK "null"
        enum jenis_ulang "null: belum_beres atau otomatis"
        timestamptz dibuat_pada
        timestamptz diperbarui_pada
    }
    laporan {
        uuid id PK
        text kode UK "ADU-2026-0391"
        uuid aduan_id FK "null sebelum digabung"
        uuid pelapor_id FK
        text peran "utama | pendukung"
        text foto_path "null = tanpa foto"
        geometry lokasi
        text alamat "null"
        text deskripsi
        jsonb hasil_ai
        text status_laporan
        text alasan_tolak
    }
    bukti {
        uuid id PK
        uuid aduan_id FK
        uuid petugas_id FK
        text foto_path
        geometry lokasi
        real jarak_m
        timestamptz diambil_pada "waktu server"
        jsonb hasil_cek
        text keputusan "lolos | perlu_tinjau | gagal"
    }
    profil {
        uuid id PK "= auth.users.id"
        text nama
        text role "warga | admin | operator | petugas"
        uuid opd_id FK
        uuid kecamatan_id FK
        boolean aktif
        text nik "unik, warga"
        text no_hp "unik, 62..."
        text kelurahan
    }
```

## Tabel

| Tabel | Isi | Catatan |
|---|---|---|
| `kabupaten_kota` | Daftar kabupaten/kota | Saat ini hanya Kota Semarang. Disiapkan untuk cakupan nasional |
| `kecamatan` | 16 kecamatan Semarang | Kolom batas wilayah boleh kosong |
| `kategori` | 8 kategori aduan + batas waktu penanganan (hari) | Jalan & jembatan, drainase & saluran, trotoar, lampu penerangan, rambu & marka, pohon & taman, halte, taman bermain |
| `opd` | Dinas (DPU, Dishub, DLH, Disperkim) | Terikat ke satu kabupaten/kota. Indeks unik `opd_kota_singkatan_lower_idx` pada `(kabupaten_kota_id, lower(singkatan))`: singkatan unik per kabupaten/kota tanpa membedakan huruf besar/kecil |
| `opd_kategori` | Kategori yang ditangani tiap OPD | Dasar saran disposisi |
| `profil` | Data pengguna dan role-nya | `id` sama dengan `auth.users.id`. `aktif = false` berarti tidak bisa masuk. Data warga (diisi saat daftar mandiri, `null` untuk admin/dinas): `nik` (16 digit, indeks unik `profil_nik_unik`), `no_hp` (format `62` + nomor tanpa `+`, indeks unik `profil_no_hp_unik`), `kelurahan` (text); kota tersimpan lewat `kecamatan_id` → `kecamatan.kabupaten_kota_id` |
| `lokasi_penting` | Sekolah, rumah sakit, jalan utama + radius pengaruh | `tambahan_skor` (0–30, bawaan 10): faktor lokasi aduan = skor terbesar dari lokasi yang radiusnya (10–2000 m) mencakup aduan ÷ 30. Koordinat dibatasi Indonesia (lat −11…6, lng 95…141) saat disimpan lewat DAL. Indeks GiST `lokasi_penting_lokasi_gist` dipakai prefilter |
| `pengaturan` | Satu baris: bobot prioritas, ambang AI, radius | Diubah admin. Kolom: `bobot_keparahan` 40, `bobot_lokasi_penting` 20, `bobot_pelapor` 20, `bobot_umur` 20, `ambang_keyakinan_ai` 0,75 (hanya 0,65 / 0,75 / 0,85 yang diterima saat menyimpan; nilai lama di luar himpunan tetap tersimpan dan hanya dipetakan ke tingkat terdekat untuk tampilan), `radius_duplikat_m` 20, `radius_bukti_m` 30, `radius_verifikasi_warga_m` 500, `masa_tanggapan_hari` 14, `ambang_belum_beres` 2, `akurasi_gps_maks_m` 50 (integer, akurasi GPS terburuk yang diterima untuk foto bukti), `batas_foto_ulang_hari` 3 (integer, target foto ulang = hari ini + nilai ini; sub-rencana 05). Kolom `id` boolean dengan `check (id)` menjaga hanya ada satu baris |
| `aduan` | Tiket yang ditangani OPD | Satu aduan bisa berisi banyak laporan. `mulai_dikerjakan_pada` (timestamptz, null) diisi saat petugas mulai mengerjakan |
| `laporan` | Laporan dari warga | Laporan pertama = `utama`, laporan berikutnya dalam 20 m = `pendukung`. `kategori_id` (FK `kategori`, null) dan `keparahan` (smallint 1-5, null) adalah pilihan warga, bisa hasil edit saran AI; data seed lama boleh null. `alamat` (text, null) adalah alamat teks dari warga, dipakai saat laporan `menunggu_ai` dijadikan aduan. `percobaan_ai` (smallint, not null, default 0) menghitung percobaan analisis AI cron yang gagal; di 3 laporan ditolak otomatis, dan antrean cron mengurutkan `percobaan_ai` kecil lebih dulu |
| `bukti` | Foto bukti perbaikan dari petugas | Hasil cek sistem dan AI disimpan di `hasil_cek` dengan bentuk `{ cek: CekBukti[], ai: HasilBukti \| null }` (`ai` null sampai diputuskan atau bila foto sebelum tidak tersedia). `akurasi_m` (real, null): akurasi GPS foto dalam meter. `percobaan_ai` (smallint, not null, default 0): percobaan analisis AI cron yang gagal, maksimal 3. Semantik `keputusan`: `null` = menunggu AI; `perlu_tinjau` = menunggu keputusan admin; `lolos`, `gagal` = sudah diputuskan (hanya keduanya yang masuk persen lolos pertama). Indeks `bukti_petugas_diambil_idx` pada `(petugas_id, diambil_pada)` (anti-spam kirim bukti per petugas) dan indeks parsial `bukti_antrean_ai_idx` pada `(percobaan_ai, diambil_pada) where keputusan is null` (antrean cron AI) |
| `kendala` | Kendala di lapangan yang dilaporkan petugas (material, cuaca, koordinasi) | Kolom: `aduan_id` (FK `aduan`), `petugas_id` (FK `profil`), `alasan` (enum `alasan_kendala`: `menunggu_material`, `cuaca`, `koordinasi_dinas`, `lainnya`), `catatan` (text, wajib), `usulan_hari` (smallint, null, CHECK 1, 3, atau 7), `foto_path` (text, null; bucket `bukti`), `status` (enum `status_kendala`: `baru` bawaan, `ditindaklanjuti`), `dibuat_pada`, `ditindaklanjuti_oleh` (FK `profil`, null), `ditindaklanjuti_pada` (null). Index `kendala_aduan_id_idx`. RLS aktif tanpa policy |
| `tanggapan` | Penilaian pelapor "beres / belum beres" | Satu per warga per aduan (unique `tanggapan_aduan_warga_unik` pada `aduan_id, warga_id`). `laporan_id` (FK `laporan`, null): laporan ulang yang dibuat atau digabung oleh penilaian "belum beres" (atau laporan lama warga itu di laporan ulang tersebut). Pada "belum beres" `komentar` = alasan dan `foto_path` = foto di bucket `laporan`; `lokasi` null. Baris otomatis dikenali dari `laporan.dibuat_pada = tanggapan.dibuat_pada`. Foto "belum beres" opsional (spec §16) |
| `sengketa` | Bukti yang diragukan AI (jenis `keberatan_warga` dan `banding_opd` tetap ada di enum tetapi tidak dipakai lagi, spec §16) | Diputuskan admin, catatan wajib. Kolom tambahan: `bukti_id` (FK `bukti`, null), `diputuskan_oleh` (FK `profil`, null), `diputuskan_pada` (timestamptz, null). Unique parsial `sengketa_satu_terbuka_idx` pada `(aduan_id, jenis) where status = 'terbuka'`: paling banyak satu sengketa terbuka per aduan per jenis |
| `perpanjangan` | Pengajuan tambahan waktu dari OPD | Disetujui atau ditolak admin. Kolom: `aduan_id`, `tambahan_hari` (1-14, dicek di skema aksi), `alasan`, `status` (enum `status_perpanjangan`: `diajukan` bawaan, `disetujui`, `ditolak`), `dibuat_pada`, `diajukan_oleh` (FK `profil`, null di skema demi baris lama; selalu diisi oleh kode), `diputuskan_oleh` (FK `profil`, null), `diputuskan_pada` (timestamptz, null), `catatan_keputusan` (text, null). Indeks unik parsial `perpanjangan_satu_diajukan_idx` pada `(aduan_id) where status = 'diajukan'`: paling banyak satu pengajuan menunggu keputusan per aduan, juga saat pengajuan serentak |
| `riwayat_status` | Setiap perubahan status | Hanya bisa ditambah (dijaga trigger). Salah satu dari tiga sumber Log Aktivitas (bersama `riwayat_pengaturan` dan `log_aktivitas`) |
| `log_aktivitas` | Log aktivitas non-status admin dan akun OPD (07A) | Kolom: `id`, `pelaku_id` (uuid, null = sistem; tanpa FK), `peran`, `tindakan` (kode, lihat `docs/api.md` Log Aktivitas), `objek_jenis`, `objek_id` (uuid, null; tanpa FK), `objek_label` (kode aduan, singkatan OPD, nama akun), `rincian` (jsonb singkat tanpa NIK/HP/email/kata sandi), `dibuat_pada`. Hanya bisa ditambah: trigger `log_aktivitas_append_only` menolak update/delete dan `log_aktivitas_no_truncate` menolak truncate. RLS aktif tanpa policy. Indeks `(dibuat_pada desc)`, `(pelaku_id, dibuat_pada desc)`, `(objek_jenis, objek_id)`. Tidak pakai FK agar menghapus profil/objek tidak mengubah baris log |
| `cek_kemiripan` | Hasil perbandingan foto warga dengan foto aduan kandidat oleh AI (ditulis server saat `cekDuplikat`) | Kolom: `pelapor_id` (FK `profil`), `foto_sha256` (SHA-256 foto warga), `batch_id` (uuid, satu per panggilan AI; dihitung untuk batas 20 panggilan per pelapor per 60 menit dan tidak unik per baris), `aduan_id` (FK `aduan`, kandidat yang dibandingkan), `sama` (boolean), `keyakinan` (real 0-1), `alasan`, `dibuat_pada`. Index `(pelapor_id, foto_sha256)`. Dibaca `catatKandidatDuplikat` (jendela 60 menit) saat laporan dikirim, dan dipakai ulang `cekDuplikat` untuk foto yang sama dalam 60 menit; klien tidak bisa menulisnya |
| `kandidat_duplikat` | Aduan baru yang menurut AI sama dengan aduan lain, tetapi warga tetap membuat aduan baru: bahan cek silang admin | Kolom: `aduan_id` (aduan baru), `aduan_mirip_id` (aduan yang diduga sama), `keyakinan` (real), `alasan`, `status` (enum `status_kandidat_duplikat`: `terbuka` bawaan, `digabung`, `diabaikan`), `dibuat_pada`, `diputuskan_oleh` (FK `profil`, null), `diputuskan_pada` (null). Unique `(aduan_id, aduan_mirip_id)`. Keputusan admin (Task 5) mengubah `status` |
| `notifikasi` | Notifikasi di dalam web, satu sumber untuk semua role (07A) | Kolom: `penerima_id` (FK `profil`, cascade), `jenis` (text), `kategori` (text, null: tab per role penerima dari `src/domain/notifikasi.ts`; admin `laporan`/`verifikasi_bukti`/`persetujuan`/`batas_waktu`, operator & petugas `tugas`/`hasil_cek`/`keputusan_admin`, warga `status`/`penilaian`; diisi penulis saat insert, baris sebelum 07A kosong dan dipetakan dari `jenis` saat dibaca, tanpa migrasi data), `judul`, `isi`, `tautan`, `dibaca`, `dibuat_pada`, `kunci` (text, null: penanda unik per penerima untuk notifikasi terjadwal/berulang; format `lewat_batas:<aduanId>:<tgl target>`, `pengingat_batas:<aduanId>:<tgl target>`, `ringkasan:<tgl Jakarta>`, `masa_penilaian:<aduanId>`). Indeks `notifikasi_penerima_dibaca_waktu_idx (penerima_id, dibaca, dibuat_pada desc)` untuk badge dan daftar; unik parsial `notifikasi_penerima_kunci_uq (penerima_id, kunci) where kunci is not null` (`on conflict do nothing`). Satu-satunya tabel yang bisa dibaca lewat Realtime (pemilik saja); masuk publication `supabase_realtime` lewat migrasi `20261205150142_notifikasi_realtime` (idempoten, tanpa `replica identity full`); policy RLS pemilik membatasi event Realtime ke pemilik baris |

Nilai `status_aduan` dan artinya ada di [arsitektur.md](arsitektur.md#status-aduan).

## Sequence kode

`public.kode_aduan_seq` dan `public.kode_laporan_seq` menghasilkan nomor urut untuk kode `ADU-<tahun>-NNNN` dan `ADH-NNNNNN`. Nilai awal dihitung di migrasi `kode_sequence_dan_bucket` dari angka terbesar di akhir kode yang sudah ada, jadi `nextval` pertama = angka terbesar + 1 (seed ADH-000014 berarti 15). Data contoh sub-rencana 05: n=8 `dikerjakan`, n=13 laporan ulang (`aduan_asal_id` = n=10, `jenis_ulang` = `belum_beres`, status `didisposisikan`, plus satu `tanggapan` "belum beres" pada n=10), dan aduan `perlu_tinjau_bukti` mendapat sengketa `bukti_ragu` terbuka (`bukti_id` null) bila belum punya sengketa. Baris seed yang sudah ada tidak diubah (seed hanya menambah), jadi database lama tidak berganti bentuk tanpa reset. `scripts/seed.ts` menyinkronkan ulang kedua sequence di akhir seed karena seed menyisipkan kode eksplisit.

## Cron terjadwal (pg_cron + pg_net)

Migrasi `cron_jadwal` mengaktifkan `pg_cron` (schema `pg_catalog`) dan `pg_net`, membuat schema `internal` (tanpa akses `anon`/`authenticated`) berisi `internal.panggil_cron()`, dan menjadwalkan job `aduhai-proses` tiap 10 menit. Rahasia berada di Supabase Vault (`aduhai_cron_url`, `aduhai_cron_secret`), bukan di migrasi atau tabel aplikasi. Tanpa kedua rahasia job berjalan tanpa efek. Cara mengisi, memeriksa, dan mematikan: [panduan-setup.md](panduan-setup.md#cron-terjadwal-dari-database-pg_cron--pg_net).

## Storage

Bucket `laporan` (migrasi `kode_sequence_dan_bucket`, idempoten): `public = false`, `file_size_limit = 2097152` (2 MB), `allowed_mime_types = {image/jpeg,image/webp}`. Foto diakses lewat server (admin client / signed URL), bukan publik. Path foto baru: `{yyyy}/{mm}/{uuid}.{jpg|webp}` (Asia/Jakarta, tanpa id pelapor); path lama `{userId}/{uuid}` tetap valid.

Bucket `bukti` (migrasi `bucket_bukti`, `on conflict do nothing`): privat, 2 MB, `image/jpeg,image/webp`. Menyimpan foto bukti perbaikan (`bukti.foto_path`) dan foto kendala (`kendala.foto_path`) dengan format path yang sama seperti `laporan`.
