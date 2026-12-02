# ADUHAI — Dokumen Desain UI/UX (Admin Kota & Operator OPD)

> **ADUHAI** (Aduan dan Hasil Analisis Infrastruktur) — web app pengawal aduan fasilitas umum sampai perbaikannya **terbukti** tuntas.
> Lomba Web Application Techcomfest 2027 · Sub-Tema 1 Smart Governance & Public Service (SDG 16).
>
> Dokumen ini menjelaskan **aturan dan alasan** di balik desain Figma. Figma menunjukkan *tampilan*; dokumen ini menjelaskan *kenapa* dan *bagaimana perilakunya*.

- **File Figma:** `uiux` (tim Education) — https://www.figma.com/design/JoI6Z0n1GmucTXrLN1YNLJ/uiux
  - Page **Admin**: baris `WIREFRAME — Admin` (atas) dan `HI-FI — Admin` (bawah), plus komponen & kartu spesifikasi.
  - Page **Operator OPD**: wireframe desktop + HP.
- **Cakupan dokumen:** role **Admin Kota** dan **Operator OPD**. Role Warga & Publik dikerjakan rekan tim — bagian "Kontrak dengan bagian Warga" wajib diikuti agar konsisten.
- **Status:** Admin = hi-fi; Operator OPD = wireframe (hi-fi menyusul).

---

## 1. Prinsip desain

1. **Akuntabilitas di atas segalanya.** Pihak yang mengerjakan perbaikan (OPD) tidak bisa menyatakan sendiri perbaikannya selesai. Status Selesai hanya keluar setelah bukti lolos pemeriksaan sistem + AI. Admin pun diaudit (Log Aktivitas, keputusan wajib beralasan).
2. **Tidak ada tombol hapus untuk aduan.** Semua perubahan tercatat di timeline/jejak audit yang tidak dapat diubah, termasuk oleh admin.
3. **Bahasa birokrasi, bukan bahasa IT.** Disposisi, aduan, OPD, keberatan — bukan tiket, triase, SLA, sengketa.
4. **Ketat untuk yang diaudit, ringan untuk warga.** Foto bukti OPD wajib dari kamera; warga boleh unggah dari galeri, tanggapan cukup satu ketukan.
5. **Jujur soal AI.** AI dipakai untuk menyusun laporan dan menilai apakah perbaikan terlihat. Keaslian foto dijaga **sistem** (kamera langsung, GPS, waktu server), bukan diklaim dideteksi AI.
6. **Profesional dan mudah dibaca.** Dominan polos (flat); gradasi hanya di kartu sambutan Dashboard. Setiap warna punya arti.

---

## 2. Fondasi visual

### 2.1 Warna

Variable Figma: koleksi **`ADUHAI / Warna`** (mode *Terang*).

> ⚠️ Catatan teknis: sebagian elemen hi-fi memakai hex langsung (bukan variable) karena bug penimpaan variable di Figma API (warna tampil hitam). Saat implementasi, **gunakan token di bawah**, bukan nilai yang terbaca dari elemen.

| Token | Hex | Peran |
|---|---|---|
| `brand/primary` | `#0F2C59` | Twilight Indigo — menu aktif, tombol utama, pagination aktif, logo |
| `brand/primary-soft` | `#E8EEF7` | Latar lembut brand |
| `selection/bg` · `selection/border` | `#EAF1FB` · `#9DB8E3` | Item terpilih di daftar & sub-navigasi Pengaturan |
| `accent/gold` | `#CA8A04` (dekoratif) · `#A16207` (titik/ikon) | Harvest Gold — aksen |
| `attention/bg` · `attention/border` · `attention/fg` | `#FEF3C7` · `#FCD34D` · `#854D0E` | **Angka yang menunggu tindakan** (badge jumlah sidebar & panel) |
| `bg/page` | `#F8FAFC` | Latar area kerja |
| `bg/card` | `#FFFFFF` | Kartu, sidebar, topbar |
| `bg/subtle` | `#F1F5F9` | Hover, placeholder, track |
| `border/default` | `#E2E8F0` | Garis kartu & tabel (dekoratif) |
| `border/control` | `#8A94A6` | **Garis input/cari/kontrol** (≥ 3:1, WCAG 1.4.11) |
| `text/primary` | `#1E293B` | Deep Space — teks utama |
| `text/muted` | `#64748B` | Teks sekunder di latar putih |
| `text/muted-strong` | `#475569` | Teks sekunder di latar `#F1F5F9` |
| `text/inverse` | `#FFFFFF` | Teks di atas navy/merah solid |

**Status & tingkat**

| Makna | Latar | Teks | Dipakai untuk |
|---|---|---|---|
| Sukses | `#DCFCE7` | `#15803D` | Selesai, Lolos, Aktif, Terverifikasi |
| Menunggu | `#FEF3C7` | `#854D0E` | Menunggu verifikasi, Menunggu cek AI, Didampingi |
| Info (indigo) | `#E0E7F1` | `#0F2C59` | Didisposisikan, Diinput admin |
| Dikerjakan (biru) | `#DBEAFE` | `#1D4ED8` | Dalam pengerjaan |
| Bahaya | `#FEE2E2` | `#B91C1C` | Dibuka kembali, Ditangguhkan, Belum beres |
| Eskalasi | `#B91C1C` | `#FFFFFF` | **Rusak kembali** |

**Aturan pemakaian warna**
- **Navy** = posisi & aksi utama saja. Jangan dipakai untuk badge jumlah (sudah dipindah ke gold lembut agar Admin tidak "terlalu navy").
- **Gold lembut** = angka yang menunggu tindakan. Gold solid + teks putih **dilarang** (kontras 2,9:1).
- **Warna status** hanya untuk badge di tabel/daftar dan KPI. **Tab filter selalu netral** (aktif navy, lainnya putih bergaris) — jangan diwarnai status.
- Merah tidak dipakai untuk notifikasi umum karena sudah berarti "bahaya/dibuka kembali".

### 2.2 Tipografi
Font: **Inter** (belum ada keputusan tim untuk font lain; alternatif yang dipertimbangkan: Atkinson Hyperlegible).

| Peran | Ukuran / gaya |
|---|---|
| Judul halaman | 28 Bold |
| Sapaan kartu sambutan | 26 Bold |
| Judul bagian (Pengaturan) | 20 Bold |
| Judul kartu | 16 Semi Bold |
| Isi / input | 14 Regular–Medium |
| Isi tabel | 13 Regular |
| Meta / keterangan | 12 Regular |
| Label grup sidebar | 11 Semi Bold, huruf kapital, letter-spacing 6% |

### 2.3 Tata letak & spasi
- Canvas utama **Desktop 1440**; halaman panjang memanjang ke bawah (prototype di-scroll).
- **Sidebar** 248 px (mode Lebar) / 72 px (mode Ringkas). **Topbar** putih 64 px, garis bawah, *sticky* (diatur manual di tab Prototype).
- Area kerja: padding 32 px (atas 24), jarak antar-blok 24 px, antar-kartu 16 px.
- Grid spasi kelipatan 4/8. Radius: 8 (kontrol), 12 (kartu), 16 (kartu sambutan/spesifikasi), 999 (badge).
- Ikon: **Lucide**, stroke 2, ukuran 16 (tombol), 20 (menu/KPI).

---

## 3. Komponen & state

| Komponen | Aturan |
|---|---|
| **Sidebar** (component set `Hi-fi / Admin / Sidebar`, prop `Mode=Lebar/Ringkas`) | Tombol ⟨\|⟩ untuk menciutkan. Mode Ringkas: ikon saja, badge jadi bulatan di pojok ikon, tooltip nama menu saat hover. |
| **Menu sidebar** | Default polos · Hover `#F1F5F9` · **Aktif navy solid + teks & ikon putih tebal, badge dibalik putih** · Fokus keyboard: garis navy 2 px. (Lihat kartu `Spesifikasi / State Menu Sidebar`.) |
| **Badge jumlah** | Gold lembut; di menu aktif putih dengan angka navy. |
| **Topbar** | Notifikasi · Lihat Papan Publik · Profil (nama + "Admin · Diskominfo" + dropdown: Profil saya, Riwayat aktivitas saya, Keluar). **Tidak ada kolom cari** (cari ada di toolbar tiap daftar). |
| **Toolbar daftar** | `[Cari …] [tab/filter] ······ [Tampilkan 10 baris] [aksi]`. Cari selalu paling kiri. **Semua kontrol di toolbar setinggi 40 px** (cari, chip filter, dropdown, tombol); chip filter = pil, padding 14 px, teks 13 px. Badge kecil (±24 px) hanya untuk label/status di dalam tabel/daftar, bukan untuk filter yang diklik. |
| **Tabel** | Header dengan ikon sort ↕ (kolom aktif ↓). Pagination sebagai **footer di dalam kartu tabel**: info "Menampilkan 1–8 dari 128" + ‹ 1 2 3 … 16 ›. |
| **Item terpilih (daftar)** | Latar `#EAF1FB` + garis `#9DB8E3` 1,5 px, thumbnail kebiruan. |
| **Tombol** | Utama navy; sekunder putih bergaris; bahaya merah solid (hanya di modal konfirmasi). |
| **Input / cari / dropdown** | Garis `border/control` `#8A94A6`; error garis `#B91C1C` 1,5 px + pesan di bawah field. |
| **Toggle** | Aktif navy; nonaktif `#8A94A6`; terkunci (aturan inti) abu + ikon gembok. |
| **Kartu sambutan** (Dashboard) | Gradasi navy `#14386F → #0A1F40`. **Adaptif**: (1) ada laporan baru → "Mulai Verifikasi"; (2) hanya keberatan → "Tinjau Keberatan"; (3) semua beres → aksen hijau + "Pantau Kinerja OPD". Chip bernilai 0 diredupkan, tidak dihilangkan. |
| **KPI** | Ikon dalam kotak berwarna sesuai arti (masuk = indigo, menunggu = gold, dikerjakan = biru, selesai = hijau, dibuka kembali/rusak/lewat batas = merah). |
| **Kartu Hasil verifikasi bukti** | 5 state: Kosong · Sedang dicek · Lolos · Perlu ditinjau · Gagal (kartu `Spesifikasi / Hasil Verifikasi Bukti — State`). |
| **Pola umpan balik** | Modal konfirmasi untuk aksi berisiko, toast sukses (dengan Urungkan) & gagal, tampilan kosong, validasi form (kartu `Spesifikasi / Pola Umpan Balik`). |

---

## 4. Alur & aturan bisnis yang tercermin di UI

### 4.1 Siklus status aduan
```
Baru → Verifikasi (admin) → Didisposisikan ke OPD → Dikerjakan → Bukti diunggah
     → Cek sistem + AI ──lolos──→ SELESAI → Tanggapan warga (14 hari)
                        └─perlu ditinjau/gagal─→ admin / OPD foto ulang
SELESAI + "Belum beres" (dengan foto, atau ≥ 2 tanpa foto) → DIBUKA KEMBALI
SELESAI + "Belum beres" < ambang tanpa foto → KEBERATAN HASIL (keputusan admin)
Laporan baru di titik yang sama ≤ 6 bulan setelah Selesai → RUSAK KEMBALI
```

### 4.1a Keberatan Hasil — tiga pintu masuk
Masuk ke daftar Keberatan Hasil hanya kasus yang **tidak bisa diputuskan otomatis**:
1. **Keberatan warga** — tanggapan "Belum beres" **tanpa foto** di bawah ambang (mis. 1 dari ambang 2) dalam masa tanggapan. (Dengan foto, atau ≥ ambang → langsung *Dibuka kembali* otomatis, tidak lewat sini.)
2. **Bukti perlu ditinjau** — cek AI ragu (keyakinan rendah).
3. **Banding OPD** — OPD tidak setuju aduannya dibuka kembali otomatis.

Admin melihat bukti semua pihak, **wajib menulis catatan**, lalu memilih *Sahkan Selesai* atau *Buka Kembali* (khusus pintu 2: juga *Minta foto ulang*). Keputusan tercatat di timeline, Log Aktivitas, dan papan publik. UI: tab *Semua · Keberatan warga · Bukti perlu ditinjau · Banding OPD · Sudah diputuskan* + label sumber di tiap item. (Nama menu alternatif: "Tinjauan Hasil".)

### 4.1b Kinerja OPD tidak diverifikasi manual
Semua metrik **dihitung otomatis** dari jejak audit (waktu disposisi → mulai dikerjakan, hasil cek, tanggapan warga, laporan ulang di titik sama, target batas waktu). Admin/Inspektorat hanya memantau; angka berubah oleh manusia hanya lewat keputusan Keberatan yang tercatat. UI menampilkan label 🔒 "Dihitung otomatis dari riwayat aduan · tidak dapat diubah manual".

### 4.2 Verifikasi bukti perbaikan (OPD)
| Pemeriksaan | Sumber | Catatan |
|---|---|---|
| Lokasi cocok (≤ 30 m dari titik laporan) | **Sistem** — GPS browser HP | |
| Foto langsung dari kamera | **Sistem** — kamera live di halaman (getUserMedia), tanpa unggah file | Aturan inti, tidak dapat diubah |
| Waktu tercatat | **Sistem** — jam server | Tidak bergantung jam HP |
| Perbaikan terlihat | **AI (LLM vision)** — membandingkan foto sebelum & sesudah, dengan tingkat keyakinan | Keyakinan Rendah → "Perlu ditinjau admin" |

UI wajib memberi label **[Sistem]** / **[AI]** pada setiap cek dan menampilkan catatan: *AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto.*

### 4.3 Aturan foto
| Pihak | Kamera | Galeri |
|---|---|---|
| Warga — laporan awal | ✅ | ✅ (lokasi dari data foto/EXIF atau ditandai manual) |
| Warga — tanggapan "Belum beres" | ✅ | ✅ (opsional) |
| Admin — input atas nama warga | – | ✅ |
| **Operator OPD — bukti perbaikan** | ✅ **wajib** | ❌ |

UI Admin menampilkan **Sumber lokasi**: GPS langsung / dari data foto / ditandai manual.

### 4.4 Skor & tingkat prioritas
Skor 0–100 = bobot keparahan (40%) + lokasi penting (25%) + jumlah pelapor (20%) + umur laporan (15%) — nilai awal, dapat diubah di Pengaturan.
Tingkat: **Kritis ≥ 80** (merah) · **Tinggi 60–79** (oranye `#FFEDD5`/`#9A3412`) · **Sedang 40–59** (kuning) · **Rendah < 40** (abu).

### 4.5 Kinerja OPD
Metrik: rata-rata waktu respons, % lolos verifikasi pertama, jumlah rusak kembali, lewat batas waktu, **kepuasan warga (★)**.
Tampilan % lolos memakai **warna pastel kalem** (bukan hijau/kuning/merah terang): **≥ 85%** biru tua `#1F4A8A` (badge `#E7EEF8`/`#2C4A7A`) · **75–84%** biru keabuan `#7C93B8` (badge `#F1F5F9`/`#475569`) · **< 75%** terracotta lembut `#D2694F` (badge `#FBE7E3`/`#A5422F`) — semua bar ≥ 3:1 terhadap putih (WCAG 1.4.11); versi pastel sebelumnya (`#A3B5CF` 2,1:1, `#E59A8C` 2,3:1) terlalu pucat. Angka % memakai warna teks biasa; bar proporsional dengan nilainya.

### 4.6 Hak akses Admin
| Data | Create | Read | Update | Delete |
|---|---|---|---|---|
| OPD & Operator | ✅ | ✅ | ✅ | ⚠️ Nonaktifkan (riwayat tetap) |
| Warga | ✅ atas nama warga, aktif setelah OTP (tanpa OTP = "Didampingi", tidak dapat memberi tanggapan) | ✅ (data pribadi disamarkan) | ❌ | ⚠️ Tangguhkan, wajib alasan |
| Laporan/Aduan | ✅ input atas nama warga (label kanal) | ✅ | ⚠️ hanya aksi resmi: koreksi AI, gabung, tolak (alasan), disposisi, putuskan keberatan, sembunyikan dari publik | ❌ |

---

## 5. Peta layar

### Admin (hi-fi & wireframe, Desktop 1440)
Sidebar: **Operasional** (Dashboard · Laporan Masuk · Daftar Aduan · Keberatan Hasil) · **Pengawasan** (Kinerja OPD · Log Aktivitas) · **Administrasi** (OPD & Operator · Warga · Pengaturan).

| Frame | Isi utama |
|---|---|
| 01 Dashboard | Kartu sambutan adaptif, 5 KPI, peta sebaran, panel "Perlu tindakan Anda", tren, Kinerja OPD |
| 01 Dashboard — Sidebar Ringkas | Contoh mode sidebar 72 px + tooltip |
| 02 Laporan Masuk | Antrean (urut skor) + detail: foto, peta, sumber lokasi, hasil analisis AI (bisa dikoreksi), laporan serupa ≤ 20 m (gabung), rincian skor, **Disposisi ke OPD**, Tolak / Minta info; tombol **Input Laporan Warga** |
| 03 Daftar Aduan | Toolbar (cari, filter, Tabel/Peta, baris per halaman), tabel + sorting + pagination |
| 03b Daftar Aduan — Peta | Filter sama dengan tabel; kiri daftar aduan di area peta (sinkron saat geser/zoom), kanan peta: titik warna status, klaster, kartu ringkas (foto, skor, status, OPD, umur, "Buka detail"), lapisan (titik, peta panas, batas kecamatan), legenda |
| 04 Detail Aduan | Bukti sebelum–sesudah, **Hasil verifikasi bukti** [Sistem]/[AI], **Tanggapan warga**, informasi aduan (pelapor disamarkan, sumber kanal), **Timeline aduan** (terbaru di atas, pelaku + waktu + isi) |
| 05 Keberatan Hasil — Semua | Tab tiga pintu + penjelasan, daftar semua kasus, alasan, bukti berdampingan, penilaian bukti, tanggapan warga, keputusan (catatan wajib) |
| 05b — Keberatan warga | "Belum beres" tanpa foto di bawah ambang → Sahkan Selesai / Buka Kembali |
| 05c — Bukti perlu ditinjau | AI ragu (keyakinan rendah), 2 foto, belum ada tanggapan warga → Sahkan Selesai / **Minta Foto Ulang** |
| 05d — Banding OPD | Alasan banding + foto banding OPD → **Terima Banding / Tolak Banding** |
| 05e — Sudah diputuskan | Riwayat putusan (hasil berwarna) + putusan final read-only: pemutus, waktu, catatan |
| 06 Kinerja OPD | KPI, peringkat OPD (kepuasan warga, ambang warna), tren, lokasi rusak kembali |
| 07a–e Pengaturan | **Dua kolom**: sub-navigasi kiri + panel isi. a) Prioritas & Batas Waktu · b) Kategori Aduan · c) Wilayah · d) Lokasi Penting · e) Verifikasi & Tanggapan. Bilah Batal/Simpan. |
| 08 OPD & Operator · 09 Detail OPD | Daftar OPD; detail OPD + operator (Edit/Nonaktifkan) + form tambah operator |
| 10 Warga | Status Terverifikasi/Didampingi/Ditangguhkan, aksi Lihat/Tangguhkan |
| 11 Input Laporan Warga | Data pelapor + OTP, kanal aduan, lokasi, foto & keterangan (Susun dengan AI) |
| 12 Log Aktivitas | Semua tindakan admin & operator, tidak dapat diubah |
| 13 Notifikasi | Tab Semua · Belum dibaca · Laporan · Keberatan & banding · Persetujuan OPD · Batas waktu; aksi langsung di notifikasi (**Setujui/Tolak perpanjangan**, Disposisikan ulang, Tinjau); kartu "Kirim juga ke" (email, WhatsApp, ringkasan harian). Lonceng topbar → halaman ini. |

### Operator OPD (wireframe + **hi-fi**, dirombak 25 Nov 2026 — sesuai alur terbaru)
Hi-fi ada di baris "HI-FI — Operator OPD" (page Operator OPD). Pembeda role: **sidebar gelap bergradasi Navy pekat** (`#1A3D78 → #050F24` vertikal, teks `#D9E1EE`, ikon/label `#A9B8D3`; dipilih dari 3 opsi pembanding Navy pekat / Royal navy / Indigo malam) dengan menu aktif putih, badge **gold pucat/champagne** `#FDE68A` + angka `#0B1F3F` (di menu aktif: navy + putih), logo placeholder (logo belum dibuat); varian **Mode = Lebar/Ringkas**. Layar HP: terang; kamera gelap `#0B1220` dengan live view, pil GPS hijau, panduan sudut dari foto sebelum. Foto contoh AI tambahan: drainase tersumbat, lampu PJU mati.

Sidebar: **Tugas** (Beranda · Tugas Masuk · Tugas Saya · Perlu Tindak Lanjut · Peta Tugas) · **Tim · Koordinator** (Penugasan Tim) · **Pemantauan** (Kinerja OPD · Riwayat Pekerjaan). Topbar: notifikasi + profil "Operator · DPU" (tanpa kolom cari).

| Frame (Desktop 1440) | Isi |
|---|---|
| 01 Beranda | 5 KPI, "Kerjakan dulu", Perlu tindak lanjut, peta mini, QR "Unggah dari HP", kinerja saya |
| 02 Tugas Masuk | Disposisi baru: **Terima Tugas** / **Kembalikan Disposisi** (salah OPD) + catatan admin |
| 03 Tugas Saya | Tab Dikerjakan · Menunggu hasil cek · Selesai; tabel + sorting + pagination |
| 04 Detail Tugas | Laporan warga, lokasi + navigasi, instruksi admin, catatan internal, **5 langkah** (… Cek sistem + AI → Selesai → tanggapan warga), QR, petugas, riwayat; **Ajukan Perpanjangan** |
| 05 Perlu Tindak Lanjut | Tab Dibuka kembali · Minta foto ulang · Banding saya |
| 06 Detail Dibuka Kembali | Banner alasan, 3 bukti, tanggapan warga, penilaian [AI]/[Sistem], **Ajukan Banding** / **Perbaiki & Unggah Ulang** |
| 07 Peta Tugas | Daftar bernomor + usulan rute hari ini + peta |
| 08 Penugasan Tim | (Koordinator) beban kerja petugas, tugas belum ditugaskan + saran petugas |
| 09 Kinerja OPD | 🔒 dihitung otomatis, KPI, tren, rusak kembali, kinerja per petugas (koordinator) |
| 10 Riwayat Pekerjaan | Hasil verifikasi + tanggapan warga per aduan |
| 11 Notifikasi | Tugas baru, minta foto ulang, lolos/Selesai, batas waktu, dibuka kembali, keputusan banding, tanggapan warga |
| Modal | Kembalikan Disposisi · Ajukan Perpanjangan (butuh persetujuan admin) · Ajukan Banding (masuk Keberatan Hasil "Banding OPD") |

HP 390 (web responsif di browser, opsional PWA): M01 Beranda · M02 Daftar Tugas (+ banner PWA) · M03 Detail Tugas · **M04 Izin kamera & lokasi** · M05 Kamera bukti · M06 Pratinjau (cek [Sistem] awal) · **M07 Sedang diperiksa** · M08 Lolos → Selesai · **M09 Perlu ditinjau admin** · M10 Gagal → foto ulang · M11 Notifikasi.

---

## 6. Kontrak dengan bagian Warga (rekan tim)

1. Pakai token warna, tipografi, badge status, dan tingkat prioritas yang sama (bagian 2 & 4.4).
2. **Detail Laporan** (acuan pola LaporSemar): foto + kategori + deskripsi (disusun AI) → status + skor + target selesai → disposisi OPD → info pelapor (disamarkan), sumber kanal, alamat + peta → **Timeline aduan** (terbaru di atas, chip status · pelaku · waktu · isi).
3. Entri **Selesai** di timeline wajib menampilkan foto sebelum–sesudah berdampingan + chip verifikasi [Sistem]/[AI].
4. Di bawahnya: **"Bagaimana hasilnya?" [Sudah beres] [Belum beres] + ★ kepuasan (opsional) + tambah foto (opsional)** — hanya pelapor yang login, masa tanggapan 14 hari.
5. Notifikasi ke pelapor hanya **teks + tautan** ke Detail Laporan (tanpa foto).
6. Form lapor: **Ambil foto** atau **Pilih dari galeri**; tanpa data lokasi → langkah "Tandai lokasi di peta".

---

## 7. Aksesibilitas (target WCAG 2.2 AA)
- Teks ≥ 4,5:1, komponen/kontrol ≥ 3:1 — lihat `AUDIT.md` untuk hasil ukur dan perbaikan.
- Status tidak hanya dibedakan warna (selalu ada teks label).
- Mode Ringkas: ikon wajib punya `aria-label` + tooltip.
- Fokus keyboard terlihat (garis navy 2 px); target klik ≥ 24 px (umumnya 32–40 px).
- Hormati `prefers-reduced-motion`.

---

## 8. Log keputusan

| Keputusan | Alasan |
|---|---|
| Semua role = satu web app responsif (bukan app native) | Kategori lomba web app; operator tidak perlu instal, cukup buka link/QR |
| Istilah pemda (Disposisi, OPD, Keberatan Hasil) | Admin pemerintah langsung paham; "triase/sengketa/tiket" asing |
| Profil di kanan atas topbar | Akuntabilitas (selalu tahu bertindak sebagai siapa), pola yang dikenal, tetap terlihat saat sidebar diciutkan |
| Cari dipindah dari topbar ke toolbar daftar | Law of Proximity — kontrol dekat data yang dikendalikan |
| Pagination di dalam kartu tabel, baris per halaman di toolbar atas | Masukan tim; footer menyatu dengan data |
| Menu aktif navy solid + putih | Kontras 13,8:1, posisi pengguna paling jelas |
| Badge jumlah gold lembut | Mengurangi dominasi navy; makna "menunggu tindakan" |
| Pengaturan dua kolom (bukan tab pil) | Pola halaman pengaturan profesional; muat banyak bagian |
| Status Selesai langsung setelah lolos cek; warga memberi tanggapan sesudahnya | Masukan dosen: warga tidak wajib kembali ke lokasi memotret; partisipasi tetap ringan tapi bisa membuka ulang aduan |
| Foto warga opsional & boleh galeri; OPD wajib kamera | Ketat untuk pihak yang diaudit, ringan untuk warga |
| Label [Sistem]/[AI] dan hapus klaim "tanpa manipulasi" | LLM tidak andal mendeteksi foto palsu/AI; keaslian dijaga sistem |
| Timeline terbaru di atas | Konsisten dengan tampilan publik & LaporSemar; admin paling sering mengecek kondisi terkini |
| Kartu sambutan bergradasi (satu-satunya gradasi) | Satu titik fokus premium + aksi utama yang jelas tanpa mengorbankan keterbacaan |

---

## 9. Pekerjaan berikutnya
- [ ] Hi-fi Operator OPD (terutama M03 Kamera, M05/M06 Hasil cek) + sesuaikan dengan alur tanggapan warga.
- [ ] Terapkan modal konfirmasi & toast ke layar terkait; tampilan kosong per halaman.
- [ ] Ganti data placeholder (`[nama jalan]`, `[kecamatan]`) dengan data contoh Semarang.
- [x] Foto contoh sebelum–sesudah (dibuat Figma AI, frame `Aset / Foto … (AI)` — ganti dengan foto asli tim bila ada), cap **"Terverifikasi ADUHAI"** di foto sesudah, peta Semarang ilustrasi vektor (titik status, klaster, popup, radius), grafik tren vektor, bayangan lembut kartu.
- [ ] Wireframe Pengaturan disamakan ke pola dua kolom.
- [ ] Versi tablet/HP contoh untuk 2–3 layar Admin.
- [x] Prototype klik Admin (flow "Demo Admin", 93 interaksi). Sisa manual: posisi toast ke bawah-tengah & latar gelap modal (panel Prototype), topbar *sticky*.
- [ ] Koreksi kalimat proposal tentang AI mendeteksi foto palsu (lihat 4.2) dan tabel pembanding (LaporSemar sudah punya rating & timeline bergambar).

### Keputusan 2026-11-26 — Operator: tanpa QR "Buka di HP"
- ADUHAI web responsif: operator cukup membuka web yang sama di HP dan otomatis mendapat tampilan HP. Kartu QR, tombol "Buka di HP", dan "Lanjutkan di HP" dihapus.
- Di desktop, kartu "Ambil bukti di lokasi" hanya menjelaskan bahwa tombol Ambil foto bukti aktif di HP (perlu kamera + GPS). Tombol "Foto Ulang di HP" menjadi "Foto Ulang".
- Lonceng topbar di semua layar hi-fi Operator (desktop dan M01/M02) tersambung ke 11 Notifikasi / M11 Notifikasi.
- Operator HP: bottom nav = Beranda · Tugas (badge) · Peta · Notifikasi (badge) · Lainnya. "Lainnya" (M12) memuat Penugasan Tim, Kinerja OPD, Riwayat Pekerjaan, Profil & notifikasi, Bantuan, Keluar — semua menu desktop kini terjangkau di HP. Tab aktif = pil navy + ikon putih; badge champagne `#FDE68A`.
- Operator HP Beranda: header gradasi navy pekat (sama dengan sidebar desktop); angka Tindak lanjut champagne, Lewat batas `#FCA5A5`. Banner PWA: "Tambahkan ADUHAI ke layar utama" (bukan Play Store).
- Operator HP (revisi): lonceng kembali di app bar kanan atas (badge champagne); bottom nav = Beranda · Tugas · Tindak Lanjut · Peta · Lainnya. Layar baru M13 Perlu Tindak Lanjut, M14 Peta Tugas, M15 Penugasan Tim, M16 Kinerja OPD, M17 Riwayat, M18 Profil & Notifikasi.
- M03 Detail Tugas dibangun ulang: stepper progres (selesai = hijau centang, sekarang = navy, berikutnya = abu outline), detail laporan, lokasi + radius 30 m, instruksi admin, catatan tim, riwayat, aksi perpanjangan/kembalikan; tombol Ambil Foto Bukti menempel di bawah, isi bisa di-scroll.
- Upload bukti hanya dari web di HP (kamera langsung + GPS). Web di laptop hanya memantau/mengelola tugas.
- Prototype "Demo Operator HP": Beranda → Detail → Izin → Kamera → Pratinjau → Diperiksa (otomatis 2 dtk) → Lolos/Selesai → Tugas; plus tab, lonceng, menu Lainnya, tombol kembali.

### Keputusan 2026-11-26 — Alur status bersama & jam batas waktu
**Satu alur untuk semua peran:** Baru → Diverifikasi → Didisposisikan → **Diterima OPD** → Dikerjakan → Diperiksa → Selesai (→ tanggapan warga 14 hari / Dibuka kembali).
- Admin melihat 7 tahap penuh (timeline 04 Detail Aduan kini memuat "Diterima OPD", warna indigo).
- Operator melihat 4 tahap: Diterima → Dikerjakan → Diperiksa → Selesai. "Ambil foto bukti" = aksi di dalam Dikerjakan, bukan tahap.
- Warga (kontrak untuk rekan): Dilaporkan → Diverifikasi → Ditangani dinas → Selesai → Beri tanggapan.

**Jam batas waktu:** mulai saat Admin mendisposisikan (bukan saat OPD menekan Terima) · diulang dari nol bila disposisi dikembalikan ke admin (salah dinas) · mundur bila perpanjangan disetujui admin · berhenti sementara saat bukti diperiksa/ditinjau admin · lanjut bila foto ulang/dibuka kembali · berhenti saat Selesai. Target default dari Pengaturan 07a (per tingkat prioritas); OPD tidak dapat mengubah target. "Waktu respons" = disposisi → Diterima OPD, dihitung terpisah di Kinerja.
- Operator: **paritas web ↔ HP** — fitur & data sama, tampilan menyesuaikan (tabel/2 kolom di desktop, kartu/lembar bawah di HP). Satu-satunya pengecualian: ambil foto bukti hanya di HP. Angka kinerja acuan = halaman 09 Kinerja OPD (86% lolos pertama, respons 2,1 hari, ★ 4,4 dari 118, 2 lokasi rusak kembali, peringkat 2 dari 6, periode 3 bulan).
- Layar HP tambahan: M19 Laporan Pendukung, M20 Ajukan Perpanjangan, M21 Kembalikan Disposisi, M22 Terima & Tugaskan, M23 Detail Dibuka Kembali, M24 Ajukan Banding (lembar bawah; pegangan di tengah).
- Operator HP: app bar atas, tab bar, dan bar aksi bawah (mis. "Ambil Foto Bukti") = **fixed saat scroll** (absolute + constraint atas/bawah + "fix position when scrolling"). Frame tetap memanjang di kanvas; di prototipe hanya isi yang ter-scroll.
- **Catatan tim** = catatan internal OPD per tugas (koordinator ↔ petugas lapangan), tidak terlihat admin/warga. Tidak ada web terpisah untuk anggota OPD: satu web ADUHAI, peran Operator OPD punya dua jenis akun — Koordinator (terima & tugaskan, Penugasan Tim, kinerja per petugas) dan Petugas lapangan (Tugas Saya, ambil bukti).

### Keputusan 2026-11-26 — Satu akun Operator per OPD (keputusan kelompok)
- Tiap dinas cukup **1 akun Operator OPD**. Karyawan lapangan boleh login sebentar di HP-nya untuk memotret bukti.
- Pengaman: masuk dengan **OTP ke nomor HP dinas** (tanpa kata sandi), akun boleh aktif di **beberapa HP** (M18 "Masuk & perangkat", bisa keluarkan perangkat lain); kolom wajib **"Diambil oleh"** di Pratinjau Bukti (M06) tercatat di riwayat aduan.
- Dihapus: menu & layar Penugasan Tim (desktop 08, wireframe 08, HP M15), seksi "Tim · Koordinator" di sidebar, kinerja per petugas (09, M16), kartu Petugas lapangan di Detail Tugas, pilihan petugas di M22, filter "Petugas: Semua", kolom Petugas di Tugas Saya.
- Diubah: "Terima & tugaskan" → **"Terima tugas"**; tahap Diterima = "diterima Operator DPU"; kolom Riwayat "Petugas" → **"Diambil oleh"**; Admin 08 OPD & Operator: "Akun operator: 1 akun"; timeline Admin "Diterima OPD" oleh Operator DPU.
- Catatan tim tetap sebagai catatan internal OPD.
- Lanjutan satu akun per OPD: **Catatan tim dihapus** (04, M03). Menu Operator "Tugas Saya" → **"Tugas Aktif"**; "Peta tugas saya" → "Peta tugas"; "Banding saya" → "Banding".
- Admin: menu "OPD & Operator" → **"Data OPD"**; Detail OPD = tabel Informasi OPD + Akun dinas (OTP, perangkat aktif; Ganti nomor HP / Keluarkan semua perangkat / Nonaktifkan akun). Detail Aduan: kartu "Petugas" → **"Diambil oleh"**; "foto petugas" → "foto OPD"; Pengaturan "Kecamatan & penugasan operator" → **"Kecamatan & OPD"** (07c: OPD yang menangani tiap kecamatan).

### Admin CRUD lengkap (2026-11-26)
- Pengaturan: 07a + kartu **Perpanjangan & jam batas waktu** (maks 1 kali, maks +7 hari, jam berhenti saat diperiksa, pengingat 1 hari); 07c ringkasan "OPD aktif 6"; 07e + toggle wajib "Diambil oleh"; **07f Notifikasi** baru (jenis notifikasi + saluran; tombol "Pengaturan Notifikasi" di 13 → 07f).
- Modal (Prototype / Modal …, tampil sebagai overlay): Tambah OPD, Edit Data OPD (+ Nonaktifkan OPD: wajib alihkan aduan aktif), Ganti Nomor HP Dinas, Keluarkan Semua Perangkat, Nonaktifkan Akun Dinas, Tangguhkan Warga, Aktifkan Kembali Warga, Hapus Data Warga (UU PDP; laporan tetap tersimpan tanpa identitas), Daftarkan Warga Didampingi, Tambah/Edit Kategori (+ Nonaktifkan), Tambah/Edit Lokasi Penting, Impor Lokasi CSV, Atur Kecamatan (OPD yang menangani).
- Halaman **10a Detail Warga**: Profil warga + Aktivitas laporan; aksi Tangguhkan, Lihat semua laporan, Hapus data.
- Warga biasa mendaftar sendiri (OTP); admin hanya mendaftarkan **warga didampingi**.
- "Lihat Papan Publik" membuka halaman publik di tab baru (prototipe: tautan ke Beranda Tamu).
- Revisi: form panjang = **halaman sendiri**, bukan popup → **08a Tambah OPD**, **09a Edit Data OPD** (+ zona berbahaya Nonaktifkan OPD), **10b Daftarkan Warga Didampingi** (langkah 1 data warga, langkah 2 verifikasi: OTP 6 digit via SMS/WA dibacakan warga, kirim ulang 60 dtk, berlaku 5 menit; atau "Tanpa HP" → tandai Didampingi + cara verifikasi identitas, tercatat di Log). Popup hanya untuk konfirmasi singkat (nonaktifkan, keluarkan perangkat, ganti nomor HP, tangguhkan, hapus data).
- Revisi: opsi **"Tanpa HP" dihapus**. Semua warga, termasuk yang didaftarkan admin (status "Didampingi" = didaftarkan lewat admin), **wajib nomor HP + verifikasi OTP** (SMS/WA; HP biasa pun bisa).
- Disesuaikan: 10 Warga (catatan "Didampingi" = didaftarkan admin, OTP tetap diverifikasi, bisa menilai hasil) dan 11 Input Laporan Warga (OTP wajib, bukan opsi; ikon perisai menggantikan kotak centang).
- Revisi final akun warga: **tidak ada akun "Didampingi"**. Warga tanpa HP tidak bisa membuat akun (laporan wajib foto). Dihapus: 10b, tombol & filter & badge Didampingi.
- **11 Input Laporan Warga** tetap ada untuk aduan via telepon/datang langsung, tetapi: pelapor **dipilih dari warga terdaftar** (dropdown cari nama/nomor HP, data terisi otomatis), **konfirmasi OTP wajib** ke HP warga (warga membacakan kode = bukti warga sendiri yang meminta), dan **foto dari warga wajib** (dikirim warga lewat WhatsApp). Label laporan: "Diinput oleh [Admin] · via Telepon", pelapor tetap warga tersebut.
- Opsi B dipilih: admin **boleh mendaftarkan warga** (10b Daftarkan Warga, tombol di 10 Warga) untuk warga yang kesulitan daftar sendiri. Akun = **akun warga biasa** (tanpa label khusus); nomor HP wajib milik warga; **OTP wajib** dibacakan warga; tercatat di Log "Didaftarkan oleh Admin [nama]". Setelah terdaftar warga masuk sendiri di HP-nya.
- Identitas visual: **tanpa foto profil warga & tanpa upload logo OPD**. Warga/admin = **avatar inisial** (lingkaran indigo muda, huruf navy). OPD = **lencana singkatan otomatis** dari kolom Singkatan, warna per dinas: DPU indigo, Dishub biru, DLH hijau, Disperkim kuning, Distaru slate, BPBD merah (lebar seragam 78 px di tabel). Akun Operator menampilkan lencana dinasnya (topbar, Lainnya, Profil) dan nama "Dinas Pekerjaan Umum".
- Revisi: lencana OPD & avatar = **lingkaran bergradasi tegas** + huruf putih tebal (bukan pastel). Kode maks 3–4 huruf: DPU, HUB (Dishub), DLH, PKM (Disperkim), TRU (Distaru), BPBD. Gradasi: DPU #2F57C2→#0F2C59, HUB #0EA5E9→#1D4ED8, DLH #22C55E→#047857, PKM #F59E0B→#C2410C, TRU #14B8A6→#0F766E, BPBD #FB7185→#BE123C. Di atas latar navy diberi cincin putih 2 px.

---
## REVISI BESAR 2026-11-27 (arahan dosen pembimbing) — menggantikan keputusan sebelumnya yang bertentangan

### Peran
| Peran | Platform | Tugas |
|---|---|---|
| Admin Kota | Desktop | Verifikasi & disposisi laporan, **Verifikasi Bukti** (bukti yang diragukan AI), CRUD OPD + akun Operator, lihat & nonaktifkan/aktifkan Petugas, CRUD/kelola warga (termasuk Daftarkan Warga dengan NIK + OTP), pengaturan |
| Operator OPD | **Desktop saja** | Terima & tugaskan ke petugas, pantau progres, ajukan perpanjangan, kembalikan disposisi, **CRUD akun Petugas dinasnya** (Tim Petugas), kinerja OPD & per petugas |
| Petugas lapangan (baru) | **HP saja** | Tugas saya, detail & navigasi, ambil foto bukti (kamera langsung + GPS), foto ulang, notifikasi, profil |
| Warga | Web/HP | Daftar sendiri dengan **NIK + nomor HP + OTP**, melapor (wajib foto), memantau, menilai hasil |

### Alur status (tanpa Keberatan Hasil)
Baru → Diverifikasi → Didisposisikan → Diterima OPD (+ditugaskan ke petugas) → Dikerjakan → Diperiksa (sistem + AI) → Selesai.
- AI yakin → Selesai otomatis. AI ragu → antrean **Verifikasi Bukti** Admin: Sahkan Selesai / Minta foto ulang.
- Setelah Selesai warga menilai (★, sudah/belum beres). **Belum beres → tombol "Laporkan lagi"**: membuat laporan baru yang tertaut ke aduan lama dan ditandai "Rusak kembali". Aduan lama tetap Selesai; **tidak ada buka kembali otomatis, keberatan, maupun banding OPD**.
- Admin **tidak dapat membuatkan laporan** untuk warga (Input Laporan Warga dihapus).

### Halaman yang tidak dipakai
Tidak dihapus: dipindah ke area **"Arsip — tidak dipakai (revisi 27 Nov)"** di tiap page, tautan prototipenya diputus.

### Implementasi revisi 27 Nov (Figma)
- **Admin**: 05 Keberatan Hasil (05–05e), 11 Input Laporan Warga, Modal Buka Kembali → area **Arsip** (kanan page), tautan diputus. Menu "Keberatan Hasil" → **"Verifikasi Bukti"** (halaman 05 Verifikasi Bukti: Perlu ditinjau / Sudah diputuskan; Sahkan Selesai / Minta Foto Ulang). Dashboard, Notifikasi (tab "Verifikasi bukti", "Laporan ulang masuk"), Pengaturan 07e (ambang & buka kembali dihapus), Log disesuaikan. NIK (16 digit, tersamar) di Warga, Detail Warga, Daftarkan Warga. Menu "Data OPD" → **"OPD & Petugas"**; Detail OPD = Informasi OPD + Akun Operator + **Petugas lapangan** (lihat, Nonaktifkan/Aktifkan; tambah oleh Operator).
- **Operator OPD (desktop saja)**: sidebar + bagian **TIM → Tim Petugas** (08 Tim Petugas: tabel petugas + Belum ditugaskan dengan saran; 08a Tambah Petugas: nama, NIP, HP OTP, wilayah). "Terima & tugaskan" kembali; Detail Tugas punya kartu Petugas lapangan (Ganti); Tugas Aktif menampilkan petugas; Kinerja OPD + tabel Kinerja per petugas. 05 Perlu Tindak Lanjut hanya "Minta foto ulang" (tombol Tugaskan ulang). 06 Detail Dibuka Kembali & Modal Banding → Arsip.
- **Petugas Lapangan (HP saja)**: page Figma baru **"Petugas Lapangan"** (flow "Demo Petugas Lapangan"). Layar dari HP Operator lama: Beranda, Tugas, Detail, alur foto M04–M10, Notifikasi, Lainnya, Foto ulang (M13), Peta, Riwayat, Profil, Laporan Pendukung, **M20 Laporkan Kendala** (ke operator). Identitas pribadi (avatar BS, "Budi Santoso"); kolom "Diambil oleh" dihapus (nama otomatis dari akun). Arsip: M16 Kinerja, M21 Kembalikan, M22 Terima & Tugaskan, M23 Dibuka Kembali, M24 Banding.
- Admin: menu dipisah → **Data OPD** dan **Petugas Lapangan** (08b: semua petugas lintas OPD, filter OPD, Nonaktifkan/Aktifkan; tambah oleh Operator). Detail OPD menautkan "Lihat di Petugas Lapangan".
- **Wireframe dibuat ulang dari hi-fi terbaru** (abu-abu, instance dilepas, foto → kotak abu, tanpa tautan): Admin 24 layar, Operator desktop 15 layar, Petugas Lapangan HP 18 layar. Posisi: Admin wireframe = hi-fi y − 3112; Operator = hi-fi y − 4000; Petugas = baris "Petugas Lapangan — Wireframe".
- Koreksi: pemisahan menu Admin dibatalkan — kembali satu menu **"OPD & Petugas"** (Detail OPD memuat tabel Petugas). Halaman 08b Petugas Lapangan diarsipkan. Yang dipisah adalah **page Figma**: "Operator OPD" (desktop) dan "Petugas Lapangan" (HP).
- Masukan dosen (skor tidak jelas bagi awam): skor prioritas ditulis **"Prioritas Kritis · 91/100"** (kartu/chip) atau **"Kritis · 91/100"** di tabel berkolom "Skor prioritas". **Tidak memakai %** karena skor adalah nilai 0–100, bukan persentase. Diterapkan di Admin, Operator OPD, Petugas Lapangan.
- **Daftar Aduan = per aduan** (gabungan 1 laporan utama + laporan pendukung dalam radius 20 m). Kolom "Pelapor" → **"Laporan"** berisi mis. "3 (1+2)". Detail Aduan Admin kini punya kartu **Laporan pendukung** (foto, nomor, jarak, waktu, keterangan) dengan aksi **Lihat** (modal) dan **Pisahkan** (lepas laporan yang salah digabung, kembali ke Laporan Masuk).
- **Ubah disposisi**: hanya bila status **Didisposisikan** (OPD belum menerima). Setelah **Diterima OPD** admin tidak bisa mengubah langsung — OPD menekan "Kembalikan disposisi", lalu admin mendisposisikan ulang. Status **Selesai** terkunci (tindak lanjut = laporan baru "Laporkan lagi"). Tombol Ubah Disposisi dihapus dari contoh Detail Aduan berstatus Selesai.
- **Daftar Aduan punya dua tampilan**: tombol **"Per aduan | Per laporan"** di header. **03c Per laporan** = setiap laporan warga (No. laporan, foto, jenis & lokasi, pelapor tersamar, waktu masuk, **status laporan**: Jadi aduan utama / Digabung ke ADH-… / Menunggu verifikasi / Ditolak + alasan, tautan aduan). Baris tertaut → Detail Aduan; baris tanpa aduan → Laporan Masuk.
- **Audit menyeluruh Admin (27 Nov)**: badge Verifikasi Bukti = 1 (sesuai data); data kinerja DPU diseragamkan lintas role (peringkat 1, 91%, 1,8 hari, ★ 4,6, 1 lokasi rusak kembali — acuan Admin/Tamu); nomor laporan seragam **ADU-2026-xxxx** (LM-[nomor] dihapus), aduan **ADH-…**; placeholder "00" diganti angka; foto kosong di daftar diisi; 07e: toggle "Diambil oleh" & baris ambang/buka kembali yatim dihapus, info "Laporkan lagi"; akun Operator = 1 perangkat komputer kantor; Notifikasi: item dobel/kosong dihapus, hitungan tab disesuaikan; Log: unggah bukti oleh Petugas lapangan; timeline: Dikerjakan oleh petugas, Diterima + ditugaskan ke petugas.
- **"Rusak kembali ≤ 6 bulan" dihapus** (umur & kualitas tiap fasilitas berbeda, tidak ada datanya). Diganti metrik **"Laporan ulang"** = aduan Selesai yang dinilai warga belum beres lalu dilaporkan lagi lewat "Laporkan lagi" (dalam masa tanggapan 14 hari), ditautkan ke aduan lama. Pengaturan "Masa pantau rusak kembali" dihapus. Berlaku di Admin, Operator, Petugas, Tamu.
- **Audit Operator & Petugas (27 Nov)** — data contoh diseragamkan: DPU punya **12 tugas aktif** (badge Tugas Aktif & KPI Dikerjakan = 12; tabel "1–6 dari 12"; halaman 1 = 6 tugas Budi). Budi Santoso: 6 tugas aktif (Jalan berlubang 91, Jalan amblas 83 Baru diterima, Saluran tersumbat 72 Laporan ulang, Trotoar rusak 58, Jalan retak 47, Trotoar retak 35), 12 selesai, 92% lolos pertama, ★ 4,6. Beranda Operator: "Perlu tindak lanjut" = 1 (foto ulang), daftar bawahnya = "Perlu perhatian". Kartu foto di Operator = "Bukti dari petugas" (operator tidak memotret). Chip prioritas di HP dipindah ke baris sendiri (tidak terpotong).
- **Tim Petugas (Operator) = data & CRUD saja**: tabel selebar halaman (Petugas, NIP, No. HP, Wilayah, Tugas aktif, Status, Aksi Edit · Nonaktifkan/Aktifkan) + Tambah Petugas (08a) + **Edit Petugas (08b, zona Nonaktifkan: tugas aktif wajib dialihkan)**. Panel "Belum ditugaskan" dihapus — penugasan lewat **modal "Terima & tugaskan"** di Tugas Masuk (pilih petugas, saran berdasar wilayah & beban) dan **modal "Ganti petugas"** di Detail Tugas. "Tugaskan ulang" (Perlu Tindak Lanjut) → Detail Tugas.

- **2026-11-28 Polish Warga & Publik**: navy tetap, oranye #D97706→#D9480F (#B45309→#B23C0A); teks justify→kiri; shadow seragam (0/1/2 .05 + 0/8/24/-6 .08); ikon "Pantau" = garis aktivitas; footer "Statistik Pengunjung"→"Hubungi Kami"; istilah garansi/dibuka kembali → "Laporkan lagi"/Laporan ulang. Versi asli tim di area "Arsip — versi asli tim". Tamu – Referensi dihapus; "Lihat papan publik" → Publik Beranda (2346:5771).
- **Email warga (opsional)** tampil di Admin 10 Warga (baris tabel + pencarian), 10a Detail Warga, 10b Daftarkan Warga.

- **2026-11-28 Petugas Lapangan versi desktop** (page Petugas Lapangan, baris "Hi-fi Desktop 1440"): D01 Beranda, D02 Tugas Saya, D03 Detail Tugas, D04 Perlu Tindak Lanjut, D05 Peta Tugas, D06 Riwayat Pekerjaan, D07 Notifikasi. Layout = Operator desktop; menu petugas (tanpa Tugas Masuk/Tim/Kinerja OPD, tanpa Ganti/Tugaskan ulang). **Unggah bukti tetap lewat kamera HP** (desktop menampilkan kartu "Unggah bukti lewat HP"). Flow "Demo Petugas Lapangan — Desktop". Aduan aktif Budi: ADH-2026-0118/0121/0109/0124/0112/0127; riwayat: 0093…0058.
- **Menu profil header (Admin/Operator/Petugas)** = komponen interaktif "Menu Profil / <role>" (State=Tutup/Buka, CHANGE_TO) berisi **Profil** dan **Keluar**; panel absolut di bawah profil, `Main.itemReverseZIndex=true` agar topbar di atas konten. Overlay lama dihapus (overlay Figma selalu center, tidak bisa menempel).
- **Halaman Profil**: Admin 14 Profil, Operator 12 Profil, Petugas D09 Profil — identitas, Informasi akun, Keamanan login (Admin/Operator: kata sandi + OTP 2 langkah; Petugas: masuk nomor HP + OTP, ganti nomor lewat Operator), sesi aktif, Keluar dari akun.
- **Masuk & Daftar (page Publik)**: Masuk — Nomor HP (warga & petugas, OTP tanpa sandi), Masuk — Kode OTP, Masuk — Email (admin & dinas: email + sandi + OTP), Daftar Warga — Data Diri (nama sesuai KTP, NIK 16 digit cek Dukcapil, HP, email opsional, kecamatan/kelurahan, persetujuan) → Daftar Warga — Verifikasi HP (OTP) → Beranda Warga. Semua tombol "Masuk" di Publik → Masuk.
- **Daftar warga**: email WAJIB; field Kota/Kabupaten + Kecamatan + Kelurahan. **Tidak** meminta jenis kelamin & tanggal lahir (sudah terkandung di NIK; minimalisasi data UU PDP). Admin 10a/10b disamakan.
- **Google (warga saja)**: "Masuk dengan Google" (akun sudah terhubung → langsung masuk; belum terdaftar → Lengkapi Data) dan "Daftar dengan Google" → frame "Daftar Warga — Lengkapi Data (Google)": nama+email terisi dari Google (email terkunci), NIK + HP (OTP) + wilayah tetap wajib. Admin/dinas tidak memakai Google.
- **Ingat perangkat 30 hari** (layar OTP Masuk & Daftar, default tidak dicentang): warga & petugas saja. Admin/operator tanpa opsi ini, sesi habis 8 jam / tutup browser. Cabut lewat Profil → Sesi aktif → Keluar dari semua.
