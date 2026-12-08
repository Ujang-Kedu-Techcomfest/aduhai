# Status Role Admin

Per 3 Desember 2026. Semua halaman admin (19 halaman + 6 tab Pengaturan) sudah dicek di desktop dan HP: tidak ada error konsol, tabel bisa digeser di HP, tidak ada halaman kosong.

## Sudah selesai

- Dasbor, Daftar Aduan, Detail Aduan, Verifikasi Bukti, Kinerja OPD, Log Aktivitas, Unduh data.
- OPD & Petugas (daftar, tambah, detail, edit, nonaktifkan), Petugas Lapangan, Warga (daftar, detail, tangguhkan).
- Pengaturan: Prioritas & Batas Waktu, Kategori, Wilayah (peta batas 16 kecamatan dari OpenStreetMap), Lokasi Penting, Verifikasi & Tanggapan, Notifikasi.
- Notifikasi di aplikasi dan browser: aduan baru, perubahan status, perpanjangan, lewat batas waktu, pengingat, ringkasan harian 07.00 (lewat cron `/api/cron/proses-ai`).
- Halaman 404 dan error (admin dan umum), Bantuan (FAQ), toast di atas-tengah.

## Daftar Penyempurnaan Menuju 100% (Admin)

> Diperbarui 8 Des 2026: bagian A–E selesai dan dicek di browser 1536×776. Catatan keputusan:
> tombol `Tolak laporan` tetap putih bergaris (DESIGN.md §3) dengan teks/ikon merah dan hover merah lembut;
> kolom pertama Kinerja OPD diberi label `Peringkat` (isinya peringkat OPD, bukan nomor urut);
> koreksi jenis kerusakan dari daftar kategori (opsional) belum dibuat. Bagian F menunggu keputusan tim karena butuh backend baru.

### A. Peta `01 Dashboard` (`src/components/admin/dashboard-admin.tsx` & `peta-aduan.tsx`)
- [x] **Filter `Semua OPD` di atas peta Dashboard belum jalan (*mati*)**: `filterStatusPeta` sudah menyaring titik peta, tetapi state `filterOpdPeta` belum dipakai untuk menyaring `titikPeta`, dan daftar opsinya masih *hardcode* string (`"dpu"`, `"dishub"`, dst.) — perlu mengambil daftar OPD asli dari database dan menyaring berdasarkan `opdId`.
- [x] **Kanvas bawah peta Dashboard terpotong ~108px**: pembungkus di `dashboard-admin.tsx` memakai `h-[280px] sm:h-[312px] overflow-hidden`, sedangkan `peta-aduan.tsx` mengunci `min-h-[420px]`, sehingga sepertiga bawah peta (termasuk atribusi & posisi tengah Semarang) terpotong di bawah.
- [x] **Klik titik di peta Dashboard munculkan popup ringkasan langsung di samping/dekat titik**: saat ini `dipilihPeta` baru melakukan *zoom* ke titik tanpa menampilkan apa-apa — harus memunculkan *anchored popup* ringkasan laporan tepat di samping/atas titik yang diklik (mengikuti koordinat titik saat peta digeser, berisi kategori & jalan, kecamatan/kode, badge prioritas & status/laporan ulang, serta klik untuk buka detail/verifikasi, sesuai Figma `01 Dashboard`).

### B. Sambungan Data Asli `01 Dashboard` (`src/server/dal/dashboard-admin.ts` → UI)
- [x] **Grafik tren masih gambar statis (`grafik-tren.svg`) & filter `Per kategori` belum aktif**: sambungkan ke hasil `tren.titik` dan `tren.perKategori` dari `getDashboardAdmin` / `muatDashboardAksi`.
- [x] **Kartu `Kinerja OPD` di kanan bawah Dashboard masih memakai `KINERJA_OPD_CONTOH`**: sambungkan ke array `kinerja` (5 OPD teratas asli) dari `getDashboardAdmin`.
- [x] **Subteks KPI & pemilihan periode Dashboard**: sambungkan angka perbandingan periode sebelumnya (`perubahanPersen`) dan rata-rata bintang `kepuasan.nilai` asli dari `getDashboardAdmin` saat periode diubah.

### C. `02 Laporan Masuk` (`src/components/admin/laporan-masuk.tsx`, `src/server/dal/admin-aduan.ts` & `scripts/seed.ts`)
- [x] **Bar faktor ke-2 `Dekat fasilitas penting` hilang di rincian `Skor prioritas`**: di backend (`hitungUlangSkor`) kedekatan `lokasi_penting` sudah ikut dihitung 20 poin, tapi `getDetailAduan` belum mengembalikan `lokasiPentingTerdekat` (`{ nama, jarakM }`) dan `laporan-masuk.tsx` baru merender 3 bar (`Tingkat keparahan`, `Jumlah pelapor`, `Umur laporan`) — tambahkan bar ke-2 **`Dekat fasilitas penting`** lengkap dengan nama fasilitas & jaraknya (mis. `SD Negeri Pedurungan 02 · 120 m` atau `Tidak ada dalam radius`, sesuai Figma `02 Laporan Masuk`).
- [x] **Bug `Jenis kerusakan` tampil `-` pada data seed**: `scripts/seed.ts` menyimpan key JSON `jenis_kerusakan` (*snake_case*), sedangkan `bacaAi()` di `laporan-masuk.tsx` hanya membaca `o.jenisKerusakan` (*camelCase*) — baca keduanya (`o.jenisKerusakan ?? o.jenis_kerusakan`) dan selaraskan `seed.ts` ke skema `HasilAi` supaya `Jenis kerusakan` + judul laporan (`Jalan berlubang`, `Lampu PJU mati`, dst.) tampil benar.
- [x] **Detail blok `Hasil analisis AI` sesuai Figma `02 Laporan Masuk`**: tambahkan label `Deskripsi` di atas kotak deskripsi AI, dan (opsional sesuai Figma) dukung pemilihan/koreksi `Jenis kerusakan` berdasarkan daftar jenis kerusakan kategori terpilih.
- [x] **Pemilih tanggal kustom Bahasa Indonesia (`InputTanggal`) untuk `Target selesai` (`02 Laporan Masuk`) & `PilihPeriode` (`01 Dashboard`, `03 Daftar Aduan`, `06 Kinerja OPD`, `12 Log Aktivitas`, `Unduh`)**: ganti seluruh `<input type="date">` mentah bawaan browser (`mm/dd/yyyy` Inggris, highlight `mm` *cyan* menyilaukan, ikon kalender pucat tak terlihat) dengan komponen pemilih tanggal kustom berkalender Bahasa Indonesia (ikon `Calendar` Lucide jelas, format `11 Des 2026`, tanpa *cyan*), di mana pada `02 Laporan Masuk` otomatis terisi default SLA kategori (`hariIni + batasWaktuHari`), langsung menampilkan **`11 Des 2026 · batas waktu 7 hari`** secara *live*, dan dikunci wajib terisi sebelum kirim (`disabled={!opdId || !target}`).
- [x] **Gaya tombol `Tolak laporan` di bilah aksi bawah**: konfirmasi apakah tetap putih bergaris sesuai `DESIGN.md` §3 (*bahaya merah solid hanya di modal konfirmasi*), diberi aksen merah lembut (teks & ikon merah `#B91C1C` + hover `#FEE2E2`), atau merah penuh.

### D. `07 Pengaturan` — Peta Modal, Posisi Filter, & Jumlah Baris Tabel (`src/components/admin/pengaturan-admin.tsx`)
- [x] **Modal `Tambah Lokasi` & `Edit Lokasi` (`07d Lokasi Penting`) belum ada Peta Pemilih Titik**: tambahkan peta interaktif MapLibre di dalam modal agar admin cukup klik peta / geser pin untuk mengisi `Lintang (lat)` & `Bujur (lng)` otomatis (tetap sinkron dua arah dengan input angka), lengkap dengan pratinjau lingkaran `Radius pengaruh` secara langsung.
- [x] **Posisi pil filter `07d Lokasi Penting` turun ke bawah kotak cari & gayanya beda**: di Figma `07d`, baris toolbar berada **di atas kartu tabel** (bukan di dalam header kartu), pil filter berbingkai (`h-10 rounded-full border`, aktif navy — seragam dengan `Daftar Warga` & `Daftar Aduan`) duduk **sebaris tepat di sebelah kanan kotak cari** (lebar search dirampingkan agar tidak membungkus ke baris kedua), lalu di ujung kanan ada pemilih `Tampilkan [X] baris`.
- [x] **Tabel `07d Lokasi Penting` belum punya pemilih jumlah baris (`Tampilkan [8 / 10 / 25 / 50] baris`)**: saat ini `usePaging` terkunci *hardcode* 8 baris tanpa dropdown pengatur jumlah baris.
- [x] **Tabel `07c Wilayah` belum punya pemilih jumlah baris & posisi toolbar**: keluarkan kotak cari ke atas kartu tabel sesuai Figma `07c` dan tambahkan `Tampilkan [8 / 16 / 25] baris` di sebelah kanan agar admin bisa melihat semua 16 kecamatan sekaligus bila diinginkan.
- [x] **Tabel `07b Kategori Aduan` — seragamkan toolbar & jumlah baris**: samakan letak toolbar di atas kartu (`[Cari] + [Pil Semua/Aktif/Nonaktif di kanan Search] + ml-auto [Tampilkan 10/25/50 baris]`) + `Pagination` supaya seragam dengan semua tabel Admin lainnya.

### E. Shell, Keseragaman Tabel & Performa Dev Font Lokal
- [x] **Font `Inter` lokal (`src/app/layout.tsx`)**: sudah diganti dari `next/font/google` ke `next/font/local` (`src/app/fonts/inter-latin-wght-*.woff2`) agar tidak gagal/timeout 3,8 menit ke `fonts.googleapis.com` dan bebas spam warning di terminal.
- [x] **Tooltip tombol ciutkan sidebar (`src/components/layout/shell-panel.tsx`)**: sudah dipasang `group relative` + `<Tooltip teks="Ciutkan sidebar" />` pada tombol `<|` (`PanelLeftClose`).
- [x] **Klik seluruh baris (`<tr>`) di tabel `03 Daftar Aduan` langsung buka Detail**: saat ini di `daftar-aduan.tsx` hanya ikon panah kecil `>` di ujung kanan (`32×32px`) yang bisa diklik (bahkan kolom `No. aduan` pun belum bisa diklik) — jadikan **seluruh satu baris (`<tr>`) bisa diklik** (`cursor-pointer` + tetap pertahankan `<Link>` untuk klik tengah/aksesibilitas keyboard & abaikan bila user sedang blok-copy teks), termasuk di tab `Per laporan` (bila punya tautan aduan), dan seragamkan pola klik baris ini ke tabel `OPD & Petugas`, `Warga` (kecuali tombol aksi `Tangguhkan`), serta `Kinerja OPD`.
- [x] **`06 Kinerja OPD` (`src/components/admin/kinerja-opd.tsx`)**: masih memakai kolom `#` & komponen lokal `KepalaSort` sendiri — seragamkan memakai `No.`, `useUrutan`, dan `KepalaUrut` dari `halaman-admin.tsx`.
- [x] **`09 Detail OPD` (`src/components/admin/detail-opd.tsx` — `TabelAkun`)**: tabel daftar Petugas Lapangan di dalam Detail OPD belum punya pencarian cepat & `Tampilkan [10 / 25 / 50] baris` + `Pagination` saat jumlah petugas dinas banyak.

### F. Aksi Sekunder Opsional Sesuai `GAMBARAN.md`
- [x] **Ubah disposisi** (`04 Detail Aduan`): tombol muncul hanya selama status `didisposisikan` (OPD belum menerima). Pilih OPD baru + target + alasan wajib; dicek ulang di server (bila OPD keburu menerima → ditolak), tercatat di riwayat & Log Aktivitas, kedua OPD dinotifikasi, tidak tampil di timeline warga.
- [x] **Laporan dikembalikan OPD** (`Laporan Masuk`): badge "Dikembalikan" di antrean, kotak alasan OPD di detail, OPD yang mengembalikan ditandai di pilihan disposisi dan tidak jadi pilihan bawaan.
- [ ] ~~**Pisahkan** laporan pendukung~~ — **ditunda**: kasus pinggiran (penggabungan berupa saran yang dicek admin), implementasinya berisiko (skor, foto, riwayat). Pengembangan berikutnya.
- [x] **Hapus data pribadi (UU PDP)** — tombol di Detail Warga: anonimisasi (nama/NIK/HP/kelurahan dikosongkan, email auth diganti alamat tak terpakai, akun diblokir), laporan & audit tetap tanpa identitas, tercatat di Log Aktivitas (`hapus_data_warga`).

## Belum selesai (di luar bagian admin / lintas-role)

| # | Yang tersisa | Jenis | Penanggung jawab |
|---|---|---|---|
| 1 | OTP (Daftarkan Warga, verifikasi nomor HP) | backend | Hamim |
| 2 | Pengiriman notifikasi lewat email dan WhatsApp | backend | Perlu akun layanan pengirim |
| 3 | Pengaturan "Izinkan unggah foto dari galeri" belum dipakai di form lapor warga | frontend warga | Diahdwi |
| 4 | Petugas belum punya kecamatan tugas, jadi peta Wilayah merah semua dan "OPD dengan petugas" 0 | data | Operator OPD mengisi kecamatan petugas |
| 5 | Toast baru belum dicek langsung dengan aksi simpan | cek visual | Siapa saja, cukup simpan di Pengaturan |

## Catatan teknis

- Koneksi Supabase pooler kadang macet (`active / ClientRead`) sehingga halaman lambat. Putuskan koneksi yang macet lewat `pg_terminate_backend`, lalu restart `npm run dev` bila perlu.
- Batas kecamatan ada di `scripts/data/batas-kecamatan.json` (© kontributor OpenStreetMap, ODbL) dan diisi otomatis oleh seed.
