# ADUHAI — Gambaran Web, Role, Fitur & Alur

> **ADUHAI** (Aduan & Hasil Analisis Infrastruktur) — web app untuk melaporkan kerusakan fasilitas umum dan mengawal perbaikannya sampai **terbukti** tuntas.
> Lomba Web Application Techcomfest 2027 · Sub-Tema Smart Governance & Public Service (SDG 16). Lokasi contoh: **Kota Semarang**.

Dokumen ini adalah **ringkasan pegangan tim frontend**. Sumbernya: Figma `uiux` (page Warga, Publik (Tamu), Admin, Operator OPD, Petugas Lapangan — per 28 Nov 2026), `DESIGN.md` (aturan & log keputusan desain), dan `docs/` backend (`arsitektur.md`, `api.md`).
Bila bertentangan: **revisi Figma terbaru (27–28 Nov) menang** untuk UI; perbedaan dengan backend dicatat di [§8](#8-perbedaan-desain-vs-backend-perlu-disepakati).

---

## 1. Masalah & ide utama

Laporan kerusakan sering "ditutup" dinas tanpa bukti nyata. ADUHAI membuat penutupan aduan **tidak bisa dilakukan sepihak**:

1. Warga memotret kerusakan → AI menyusun laporan & menilai keparahan → skor prioritas otomatis.
2. Laporan ganda di titik yang sama (≤ 20 m) **digabung** jadi satu aduan; jumlah pelapor menaikkan prioritas.
3. Admin memverifikasi lalu **mendisposisikan** ke dinas (OPD); OPD menugaskan **petugas lapangan**.
4. Petugas wajib memotret bukti **langsung dari kamera HP di lokasi** (GPS ≤ 30 m, waktu server). AI membandingkan foto sebelum–sesudah.
5. Hanya **sistem** (bukti lolos) atau **admin** (setelah meninjau) yang bisa menyatakan **Selesai**. Dinas tidak bisa.
6. Warga menilai hasil 14 hari. Belum beres → **"Laporkan lagi"** (laporan baru tertaut ke aduan lama, tercatat sebagai *Laporan ulang* di kinerja OPD).
7. Semua tercatat di timeline/jejak audit yang tidak bisa diubah; ringkasan dibuka ke publik.

**Prinsip desain:** akuntabilitas · tidak ada tombol hapus aduan · bahasa pemda (aduan, disposisi, OPD) · ketat untuk yang diaudit, ringan untuk warga · jujur soal AI (keaslian foto dijaga **sistem**, AI hanya menilai apakah perbaikan terlihat) · flat & mudah dibaca.

---

## 2. Role

| Role | Perangkat | Ringkasan tugas | Beranda (rute) |
|---|---|---|---|
| **Publik / Tamu** (tanpa login) | Desktop & HP | Lihat beranda, peta & aduan publik, statistik transparansi, cari kode laporan | `/` |
| **Warga** | HP & desktop | Daftar (NIK + No. HP + OTP), lapor, dukung laporan ("Saya juga mengalami"), pantau Laporanku, nilai hasil perbaikan, laporkan lagi | `/warga` |
| **Admin Kota** (Diskominfo, satu tingkat) | Desktop | Verifikasi & disposisi, gabung/pisah laporan, Verifikasi Bukti (yang diragukan AI), kelola OPD + akun Operator, lihat/nonaktifkan Petugas, kelola warga, pengaturan, log | `/admin` |
| **Operator OPD** (1 akun per dinas) | **Desktop saja** | Terima & tugaskan ke petugas, kembalikan disposisi (salah dinas), pantau progres, ajukan perpanjangan, CRUD akun Petugas dinasnya, kinerja OPD & per petugas | `/opd` |
| **Petugas Lapangan** | **HP** (+ versi desktop untuk memantau) | Lihat tugas & navigasi, **ambil foto bukti (kamera HP + GPS)**, foto ulang bila diminta, laporkan kendala ke operator | `/petugas` |

Catatan:
- Akun petugas dibuat **operator OPD**, bukan admin. Admin hanya melihat & menonaktifkan/mengaktifkan.
- Admin **tidak bisa** membuatkan laporan untuk warga (Input Laporan Warga diarsipkan), tapi **boleh mendaftarkan akun warga** (NIK + HP milik warga + OTP dibacakan warga, tercatat di log).
- OPD contoh: **DPU** (jalan, drainase, trotoar), **Dishub** (lampu PJU, rambu, halte), DLH, Disperkim, Distaru, BPBD.
- Akun demo (seed): `warga@`, `admin@`, `operator.dpu@`, `petugas.dpu@`, `operator.dishub@`, `petugas.dishub@` `demo.aduhai.id`.

---

## 3. Alur utama aduan

```mermaid
flowchart TD
    W[Warga memotret kerusakan<br/>kamera/galeri + GPS] --> AI1[AI: validasi foto, kategori,<br/>jenis, keparahan 1–5, deskripsi]
    AI1 -->|foto tidak relevan| X[Ditolak otomatis]
    AI1 --> DUP{Ada aduan aktif<br/>≤ 20 m?}
    DUP -->|Ya, sama| DUK[Dukung laporan<br/>jumlah pelapor +1]
    DUP -->|Tidak / beda| BARU[Aduan baru<br/>Menunggu Verifikasi]
    BARU --> ADM{Admin verifikasi}
    ADM -->|Tolak + alasan| TOLAK[Ditolak]
    ADM -->|Disposisi| DISP[Didisposisikan ke OPD<br/>jam batas waktu mulai]
    DISP -->|Kembalikan, salah dinas| ADM
    DISP --> TER[Operator: Terima & tugaskan petugas]
    TER --> KERJA[Dalam Pengerjaan]
    KERJA --> BUKTI[Petugas foto bukti di HP<br/>kamera langsung, ≤ 30 m, jam server]
    BUKTI --> CEK{Cek Sistem + AI<br/>sebelum vs sesudah}
    CEK -->|AI yakin| SEL[Selesai]
    CEK -->|cek sistem gagal| KERJA
    CEK -->|AI ragu| VB{Admin: Verifikasi Bukti}
    VB -->|Sahkan| SEL
    VB -->|Minta foto ulang| FU[Foto Ulang] --> BUKTI
    SEL --> NILAI{Warga menilai ≤ 14 hari}
    NILAI -->|Sudah beres + ★| SV[Selesai Terverifikasi]
    NILAI -->|Tidak menilai, lewat 14 hari| SV
    NILAI -->|Belum beres| LL[Laporkan lagi:<br/>laporan baru tertaut,<br/>ditandai Laporan ulang]
    LL --> BARU
```

### 3.1 Status & label tampilan

| Status (kode) | Label UI | Warna badge (DESIGN §2.1) |
|---|---|---|
| *(pra-simpan)* | Menunggu Analisis AI / Menunggu Cek AI | Menunggu (kuning) |
| `menunggu_verifikasi` | Menunggu Verifikasi | Menunggu (kuning) |
| `ditolak` | Ditolak | Bahaya (merah) |
| `didisposisikan` | Didisposisikan | Info (indigo) |
| *(tahap)* | Diterima OPD | Info (indigo) |
| `dikerjakan` | Dalam Pengerjaan | Dikerjakan (biru) |
| `menunggu_cek_bukti` | Menunggu Hasil Cek | Menunggu (kuning) |
| `perlu_tinjau_bukti` | Bukti Perlu Ditinjau | Menunggu (kuning) |
| `foto_ulang` | Foto Ulang | Bahaya (merah) |
| `selesai` | Selesai | Sukses (hijau) |
| `selesai_terverifikasi` | Selesai Terverifikasi | Sukses (hijau) |
| *(penanda)* | Laporan ulang | Bahaya (merah) |

Tahapan yang dilihat tiap role:
- **Admin (7):** Baru → Diverifikasi → Didisposisikan → Diterima OPD → Dikerjakan → Diperiksa → Selesai.
- **Operator (4):** Diterima → Dikerjakan → Diperiksa → Selesai.
- **Warga:** Menunggu Analisis AI → Menunggu Verifikasi → Didisposisikan → Dalam Pengerjaan → Selesai → Selesai Terverifikasi (+ Beri tanggapan).

### 3.2 Aturan penting

- **Duplikat:** radius **20 m**, aduan aktif saja. Daftar aduan admin bisa dilihat **Per aduan** (kolom Laporan "3 (1+2)") atau **Per laporan**. Admin bisa **Pisahkan** laporan yang salah digabung.
- **Ubah disposisi:** hanya saat *Didisposisikan*. Setelah diterima OPD, OPD harus *Kembalikan disposisi* (alasan wajib) baru admin disposisi ulang. *Selesai* terkunci.
- **Jam batas waktu:** mulai saat admin mendisposisikan · reset bila disposisi dikembalikan · bertambah bila perpanjangan disetujui (maks 1×, +7 hari) · berhenti saat bukti diperiksa · berhenti saat Selesai. Target per tingkat prioritas diatur admin; OPD tidak bisa mengubah.
- **Skor prioritas 0–100:** keparahan, dekat lokasi penting (sekolah, RS, jalan utama), jumlah pelapor, umur aduan. Tampil **"Prioritas Kritis · 91/100"** / di tabel **"Kritis · 91/100"** — **bukan %**. Tingkat: Kritis ≥ 80 · Tinggi ≥ 60 · Sedang ≥ 40 · Rendah < 40.
- **Aturan foto:** warga boleh kamera atau galeri (galeri → geser pin lokasi di peta); **petugas wajib kamera langsung** (tanpa galeri, tanpa upload di laptop).
- **Label cek bukti:** setiap pemeriksaan diberi label **[Sistem]** (lokasi ≤ 30 m, foto dari kamera, waktu server) atau **[AI]** (perbaikan terlihat + tingkat keyakinan) dengan catatan *"AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto."*
- **Privasi:** identitas pelapor disamarkan di publik; wajah & pelat nomor di foto publik diburamkan; warga bisa **kirim sebagai anonim**. Komentar penilaian hanya dilihat admin & dinas.
- **Kinerja OPD** dihitung otomatis dari jejak audit (🔒 tidak bisa diubah manual): waktu respons, % lolos cek pertama, laporan ulang, lewat batas waktu, kepuasan ★.
- **Titik rawan:** klaster ≥ 3 aduan dalam 50 m + peringkat kecamatan × kategori, ditampilkan sebagai heatmap (pengganti fitur garansi).

---

## 4. Fitur & layar per role

### 4.1 Publik / Tamu (Figma page *Publik (Tamu)*)
Navigasi atas: Beranda · Peta & Aduan · Statistik · Bantuan · **Masuk / Daftar**. Footer: Hubungi Kami, info darurat 112, jam layanan.

| Layar | Isi |
|---|---|
| **Beranda publik** | Hero "Pantau Perbaikan Infrastruktur Kota Semarang", **Ringkasan Data Publik** (terbukti selesai, % lolos cek pertama, rata-rata respons, laporan ulang), **cari dengan kode laporan**, Pengaduan Terbaru, Cara Kerja (01 Temukan & Laporkan · 02 Pantau · 03 Pastikan Hasilnya), Transparansi Wilayah |
| **Peta & Aduan Publik** | Banner "Akses Tamu (hanya baca)", filter status, **peta sebaran klaster** (jumlah pelapor per titik), kartu aduan (kode, kategori, alamat, status, prioritas), ajakan "Masuk untuk Dukung / Lapor" |
| **Statistik / Transparansi** | Tahapan penanganan aduan (6 tahap + penjelasan), total laporan & % selesai terverifikasi, aduan terindikasi duplikat (digabung otomatis), rata-rata waktu respons, laporan ulang, CTA Masuk/Daftar |

### 4.2 Warga (Figma page *Warga*)
Navigasi: **Beranda · Laporanku · Verifikasi Perbaikan · Bantuan** + profil. Tombol utama **Lapor**.

| Layar | Isi |
|---|---|
| **Beranda warga** | Sama dengan beranda publik + sapaan nama & tombol lapor |
| **Lapor — Langkah 1 Ambil Foto** | Ambil foto (kamera, GPS aktif, panduan jarak 1–2 m) atau **Unggah Galeri** (pemilih file), lalu **Sesuaikan Lokasi** (geser pin) |
| **Lapor — Langkah 2 Isi Laporan** | Kategori, jenis kerusakan, perkiraan tingkat (Ringan/Sedang/Berat), deskripsi; ringkasan foto & alamat |
| **Lapor — Langkah 3 Analisis & Kirim** | **Hasil Identifikasi AI** (kategori, jenis, keparahan x/5, deskripsi), "Lolos Validasi AI", alamat + lokasi penting terdekat; **cek duplikat**: (a) *Kerusakan Serupa Telah Dilaporkan* → "Ya, sama — Dukung Laporan (n)" / "Bukan — Buat Laporan Baru", atau (b) *Belum Ada Laporan Serupa* → jadi Laporan Induk; opsi **Kirim sebagai anonim**; **Kirim Laporan** |
| **Laporanku** | Daftar laporan + filter status; **detail aduan**: kode, kategori, alamat, OPD, keparahan, jumlah pelapor, ringkasan AI, GPS, prioritas; **Timeline Status Penanganan**; **Verifikasi Before-After**; galeri foto; **Laporan Induk + Daftar Laporan Pendukung** |
| **Verifikasi Perbaikan (Nilai Hasil)** | Foto Before/After + hasil cek ([Sistem]/[AI]), sisa hari masa tanggapan; 1) Sudah beres / **Belum beres → Laporkan lagi**, 2) ★ kepuasan, 3) chip yang sudah bagus (berganti jadi keluhan bila 1–3★), catatan untuk dinas (opsional, 200 karakter), **Kirim penilaian** |
| **Bantuan** | FAQ (kenapa dinas tak bisa menutup sendiri, kalau belum beres, privasi), syarat foto valid, laporan ganda radius 20 m, "Belum beres? Laporkan lagi" |
| **Profil** | Nama, No. WhatsApp, NIK (tersamar), email (opsional), alamat/domisili, total laporan, preferensi notifikasi |

Notifikasi ke warga hanya **teks + tautan** ke detail laporan (tanpa foto).

### 4.3 Admin Kota (Figma page *Admin*, hi-fi desktop 1440)
Sidebar terang: **Operasional** (Dashboard · Laporan Masuk · Daftar Aduan · Verifikasi Bukti) · **Pengawasan** (Kinerja OPD · Log Aktivitas) · **Administrasi** (OPD & Petugas · Warga · Pengaturan). Topbar: Notifikasi · Lihat Papan Publik · Profil.

| Layar | Isi |
|---|---|
| 01 Dashboard | Kartu sambutan adaptif (gradasi navy), 5 KPI, peta sebaran, "Perlu tindakan Anda", tren, Kinerja OPD |
| 02 Laporan Masuk | Antrean urut skor + detail: foto, peta, sumber lokasi, hasil AI (bisa dikoreksi), laporan serupa ≤ 20 m (gabung), rincian skor, **Disposisi ke OPD**, Tolak (alasan) / Minta info |
| 03 Daftar Aduan | Per aduan / Per laporan; toolbar cari + filter + Tabel/Peta + baris per halaman; tabel sort + pagination; 03b tampilan peta (titik status, klaster, heatmap, batas kecamatan) |
| 04 Detail Aduan | Bukti sebelum–sesudah, hasil verifikasi [Sistem]/[AI], tanggapan warga, info aduan, laporan pendukung (Lihat/Pisahkan), timeline (terbaru di atas) |
| 05 Verifikasi Bukti | Tab Perlu ditinjau / Sudah diputuskan; **Sahkan Selesai / Minta Foto Ulang** (catatan wajib) |
| 06 Kinerja OPD | KPI, peringkat OPD, ★ kepuasan, tren, laporan ulang |
| 07a–f Pengaturan | Dua kolom: Prioritas & Batas Waktu (+ perpanjangan) · Kategori · Kecamatan & OPD · Lokasi Penting (+ impor CSV) · Verifikasi & Tanggapan · Notifikasi |
| 08 OPD & Petugas · 08a/09a | Daftar OPD, tambah/edit OPD (zona nonaktifkan: alihkan aduan aktif), detail OPD = info + akun Operator + tabel Petugas (Nonaktifkan/Aktifkan) |
| 10 Warga · 10a · 10b | Daftar warga (NIK tersamar, email), detail warga, Tangguhkan/Aktifkan, Hapus data (UU PDP), **Daftarkan Warga** (NIK + OTP) |
| 12 Log Aktivitas | Semua tindakan admin/operator/petugas, read-only |
| 13 Notifikasi | Tab per jenis; aksi langsung (Setujui/Tolak perpanjangan, Disposisikan ulang, Tinjau) |

### 4.4 Operator OPD (Figma page *Operator OPD*, desktop saja)
Sidebar gelap navy bergradasi: **Tugas** (Beranda · Tugas Masuk · Tugas Aktif · Perlu Tindak Lanjut · Peta Tugas) · **Tim** (Tim Petugas) · **Pemantauan** (Kinerja OPD · Riwayat Pekerjaan). Topbar: notifikasi + profil "Operator · DPU".

| Layar | Isi |
|---|---|
| 01 Beranda | 5 KPI, "Kerjakan dulu", perlu tindak lanjut / perlu perhatian, peta mini, kinerja |
| 02 Tugas Masuk | Disposisi baru + catatan admin → **Terima & tugaskan** (modal pilih petugas, saran berdasar wilayah & beban) / **Kembalikan Disposisi** (alasan wajib) |
| 03 Tugas Aktif | Tab Dikerjakan · Menunggu hasil cek · Selesai; tabel + petugas + sort + pagination |
| 04 Detail Tugas | Laporan warga, lokasi + navigasi, instruksi admin, langkah progres, kartu Petugas lapangan (**Ganti petugas**), riwayat, **Ajukan Perpanjangan**; kartu "Bukti dari petugas" |
| 05 Perlu Tindak Lanjut | Minta foto ulang → Tugaskan ulang |
| 07 Peta Tugas | Daftar bernomor + usulan rute + peta |
| 08 Tim Petugas · 08a · 08b | Tabel petugas (nama, NIP, HP, wilayah, tugas aktif, status), Tambah/Edit Petugas (nonaktifkan: tugas aktif wajib dialihkan) |
| 09 Kinerja OPD | 🔒 otomatis, KPI, tren, laporan ulang, kinerja per petugas |
| 10 Riwayat Pekerjaan | Hasil verifikasi + tanggapan warga per aduan |
| 11 Notifikasi | Tugas baru, foto ulang, lolos/selesai, batas waktu, tanggapan warga, kendala dari petugas |

Operator **tidak memotret** bukti dan tidak bisa mengubah status ke Selesai.

### 4.5 Petugas Lapangan (Figma page *Petugas Lapangan*)
**HP 390 (utama):** app bar + lonceng, bottom nav **Beranda · Tugas · Tindak Lanjut · Peta · Lainnya**, tombol aksi bawah menempel.

| Layar | Isi |
|---|---|
| Beranda | Header navy, ringkasan tugas, tugas prioritas |
| Tugas · Detail Tugas | Daftar tugas (chip prioritas), detail: stepper progres, laporan, lokasi + radius 30 m, navigasi, laporan pendukung, **Ambil Foto Bukti** |
| Alur bukti | Izin kamera & lokasi → Kamera bukti (live view, pil GPS, panduan sudut dari foto sebelum) → Pratinjau (cek [Sistem] awal) → **Sedang diperiksa** → **Lolos → Selesai** / **Perlu ditinjau admin** / **Gagal → foto ulang** |
| Tindak Lanjut (Foto ulang) · Peta · Riwayat · Notifikasi | |
| Lainnya · Profil · Laporkan Kendala | Kendala dikirim ke operator |

**Desktop 1440 (D01–D07):** Beranda, Tugas Saya, Detail Tugas, Perlu Tindak Lanjut, Peta Tugas, Riwayat, Notifikasi — hanya memantau; kartu **"Unggah bukti lewat HP"** (upload bukti tetap wajib dari kamera HP).

---

## 5. Layar bersama & yang belum ada di Figma

- **Masuk** (`/masuk`) — email + password, login cepat akun demo untuk juri (`DEMO_LOGIN_ENABLED`). **Belum ada desain hi-fi** di Figma.
- **Daftar warga** (NIK + No. HP + OTP) — **belum ada desain** di Figma, backend juga belum.
- Komponen pola umpan balik: modal konfirmasi (aksi berisiko), toast sukses (dengan Urungkan) & gagal, tampilan kosong, validasi form, 5 state kartu hasil verifikasi bukti (Kosong · Sedang dicek · Lolos · Perlu ditinjau · Gagal).

---

## 6. Fondasi visual (ringkas — detail di `DESIGN.md` §2–3)

- Warna utama navy `#0F2C59`, aksen gold, latar `#F8FAFC`, teks `#1E293B`. Warna status punya arti tetap (lihat §3.1). Gold lembut = angka menunggu tindakan. Tab filter selalu netral.
- Font **Inter**; ikon **Lucide**; radius 8/12/16/999; spasi kelipatan 4/8; desktop 1440, HP 390.
- Admin: sidebar terang. Operator & Petugas desktop: sidebar navy gradasi `#1A3D78 → #050F24`.
- Avatar warga/admin = inisial; OPD = lencana singkatan bergradasi (DPU, HUB, DLH, PKM, TRU, BPBD).
- Target **WCAG 2.2 AA**; status selalu punya teks; fokus keyboard terlihat; hormati `prefers-reduced-motion`.

---

## 7. Status implementasi (per 28 Nov 2026)

| Bagian | Backend | Frontend |
|---|---|---|
| Auth (masuk, masuk cepat, keluar, guard role) | ✅ Tersedia | ⬜ Placeholder polos |
| DAL aduan (`listAduan`, `getAduan`, `cariAduanDalamRadius`, `ubahStatusAduan`) | ✅ Tersedia | ⬜ Belum dipakai |
| Data publik (`listAduanPublik`) | ✅ Tersedia | ⬜ Daftar teks polos di `/` |
| Lapor + AI + duplikat + Laporanku | ⏳ Sub-rencana 02 | ⬜ |
| Verifikasi, disposisi, terima & tugaskan, tim petugas, perpanjangan | ⏳ 03 | ⬜ |
| Tugas & bukti petugas | ⏳ 04 | ⬜ |
| Tanggapan warga, verifikasi bukti, laporkan lagi | ⏳ 05 | ⬜ |
| Peta publik, statistik, titik rawan, kinerja OPD | ⏳ 06 | ⬜ |
| Notifikasi realtime, pengaturan | ⏳ 07 | ⬜ |

---

## 8. Perbedaan desain vs backend (perlu disepakati)

| Hal | Figma terbaru | Backend sekarang |
|---|---|---|
| Buka kembali / keberatan / banding | **Dihapus**, diganti "Laporkan lagi" + Laporan ulang | Masih ada status `dibuka_kembali`, tabel `sengketa`, banding |
| Tahap "Diterima OPD" | Tahap tersendiri | Tidak ada (langsung `didisposisikan → dikerjakan`) |
| Bobot skor prioritas | 40 / 25 / 20 / 15 | 40 / 20 / 20 / 20 |
| Format kode aduan | `ADH-2026-0118` (Admin/Operator), `#ADH-009210` (Warga) | `ADH-000001`; laporan `ADU-2026-0391` |
| Status pra-verifikasi "Menunggu Analisis AI" | Ditampilkan di timeline warga & statistik | Tidak ada status; AI dijalankan sebelum aduan dibuat |
| Skor before–after | Warga: "Skor AI 94%" | Aturan desain: AI pakai tingkat keyakinan, skor prioritas bukan % |
| Radius gabung laporan | 20 m (satu teks Warga masih "10 m") | 20 m |
| Font | Inter | Geist (bawaan create-next-app) |

Konsistensi di Figma Warga yang perlu dirapikan tim: format kode, "10 m" → "20 m", "Skor AI 94%".
