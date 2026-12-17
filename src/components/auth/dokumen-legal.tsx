"use client";

import * as React from "react";
import { Button, ResponsiveDialog } from "@/components/ui";
import { TAUTAN } from "./gaya";

export type JenisDokumenLegal = "ketentuan" | "privasi";

/**
 * Tautan "Ketentuan Layanan" dan "Kebijakan Privasi" yang tebal & dapat diklik,
 * membuka dokumen ringkas di ResponsiveDialog (modal desktop / bottom sheet HP).
 */
export function TeksDokumenLegal({
  awalan,
  akhiran,
}: {
  awalan: string;
  akhiran: string;
}) {
  const [dokumen, setDokumen] = React.useState<JenisDokumenLegal | null>(null);

  function buka(e: React.MouseEvent, jenis: JenisDokumenLegal) {
    e.preventDefault();
    e.stopPropagation();
    setDokumen(jenis);
  }

  return (
    <>
      {awalan}
      <button
        type="button"
        onClick={(e) => buka(e, "ketentuan")}
        className={TAUTAN}
      >
        Ketentuan Layanan
      </button>{" "}
      dan{" "}
      <button
        type="button"
        onClick={(e) => buka(e, "privasi")}
        className={TAUTAN}
      >
        Kebijakan Privasi
      </button>
      {akhiran}

      <ResponsiveDialog
        terbuka={dokumen !== null}
        onTutup={() => setDokumen(null)}
        judul={
          dokumen === "privasi"
            ? "Kebijakan Privasi ADUHAI"
            : "Ketentuan Layanan ADUHAI"
        }
        deskripsi="ADUHAI · Layanan Pengaduan Infrastruktur Publik"
        ukuran="lg"
        footer={
          <Button
            variant="utama"
            onClick={() => setDokumen(null)}
            className="w-full sm:w-auto"
          >
            Mengerti &amp; Tutup
          </Button>
        }
      >
        {dokumen === "ketentuan" ? <IsiKetentuanLayanan /> : <IsiKebijakanPrivasi />}
      </ResponsiveDialog>
    </>
  );
}

/** Satu pasal dokumen legal: judul bernomor + isi (paragraf atau daftar). */
function Pasal({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="font-semibold text-fg">{judul}</h3>
      <div className="space-y-2 text-fg-muted-strong [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{children}</div>
    </section>
  );
}

/** Isi Ketentuan Layanan; dipakai di dialog ini dan halaman publik /ketentuan. */
export function IsiKetentuanLayanan() {
  return (
    <div className="space-y-4 text-[13.5px] leading-relaxed text-fg">
      <Pasal judul="1. Tujuan Layanan">
        <p>
          ADUHAI (Aduan &amp; Hasil Analisis Infrastruktur) adalah layanan untuk melaporkan kerusakan fasilitas umum di
          Kota Semarang, seperti jalan, jembatan, trotoar, drainase, pohon, halte, dan penerangan jalan, lalu memantau
          penanganannya secara terbuka sampai perbaikan terbukti tuntas.
        </p>
        <p>Dengan mendaftar atau memakai ADUHAI, Anda menyetujui ketentuan ini.</p>
      </Pasal>
      <Pasal judul="2. Istilah yang Dipakai">
        <ul>
          <li><strong>Warga</strong>: pengguna terdaftar yang dapat mengirim laporan dan menilai hasil perbaikan.</li>
          <li><strong>Tamu</strong>: pengunjung tanpa akun yang dapat melihat peta, daftar aduan, dan statistik.</li>
          <li><strong>Admin</strong>: pengelola yang memverifikasi laporan dan menyalurkannya ke dinas.</li>
          <li><strong>OPD</strong>: organisasi perangkat daerah (dinas) yang menangani aduan sesuai kewenangannya.</li>
          <li><strong>Petugas</strong>: petugas lapangan OPD yang memperbaiki kerusakan dan mengirim foto bukti.</li>
          <li><strong>Laporan</strong>: kiriman satu warga; <strong>aduan</strong>: satu titik kerusakan yang dapat berisi beberapa laporan.</li>
        </ul>
      </Pasal>
      <Pasal judul="3. Akun Pengguna">
        <p>
          Satu NIK hanya untuk satu akun. Anda dapat mendaftar dengan email dan kata sandi, atau masuk dengan akun Google
          lalu melengkapi NIK, nomor HP, dan wilayah. Anda bertanggung jawab menjaga kerahasiaan kata sandi dan akun Google
          yang dipakai untuk masuk, serta atas semua aktivitas yang dilakukan dengan akun Anda.
        </p>
      </Pasal>
      <Pasal judul="4. Keabsahan Akun & Laporan">
        <p>Saat mengirim laporan, Anda wajib:</p>
        <ul>
          <li>memakai identitas asli (NIK 16 digit dan nomor HP aktif);</li>
          <li>mengirim foto kerusakan yang nyata, diambil di lokasi, bukan tangkapan layar atau foto dari internet;</li>
          <li>menandai titik lokasi yang sesuai dengan tempat kerusakan;</li>
          <li>menulis deskripsi yang jujur dan relevan.</li>
        </ul>
        <p>
          Untuk mencegah penyalahgunaan, setiap akun dapat mengirim paling banyak 10 laporan per jam. Laporan palsu,
          duplikat yang disengaja, atau konten tidak relevan dapat ditolak oleh sistem atau admin.
        </p>
      </Pasal>
      <Pasal judul="5. Alur Penanganan">
        <ul>
          <li>Laporan masuk berstatus <em>menunggu verifikasi</em> dan diperiksa admin.</li>
          <li>Laporan yang sah disalurkan (disposisi) ke OPD yang berwenang beserta target waktu penyelesaian.</li>
          <li>OPD menugaskan petugas lapangan untuk memperbaiki kerusakan.</li>
          <li>
            Petugas mengirim foto bukti yang diambil langsung dengan kamera di lokasi (paling jauh 30 m dari titik aduan),
            lalu diperiksa sistem dan admin sebelum aduan dinyatakan selesai.
          </li>
        </ul>
        <p>Setiap perubahan status dikabarkan kepada pelapor melalui notifikasi di ADUHAI.</p>
      </Pasal>
      <Pasal judul="6. Analisis Otomatis & Skor Prioritas">
        <p>
          Fitur <em>Isi Otomatis</em> bersifat pilihan: foto dianalisis AI untuk mengusulkan kategori, jenis kerusakan, dan
          tingkat keparahan, yang tetap dapat Anda ubah sebelum dikirim. Hasil AI hanya bantuan; admin dapat mengoreksinya.
        </p>
        <p>
          Urutan penanganan memakai skor prioritas 0–100 yang dihitung otomatis dari tingkat keparahan, kedekatan dengan
          fasilitas penting (mis. sekolah atau rumah sakit), jumlah pelapor, dan umur laporan. Rinciannya dapat dilihat di
          halaman detail setiap aduan.
        </p>
      </Pasal>
      <Pasal judul="7. Laporan Serupa">
        <p>
          Bila sudah ada aduan untuk kerusakan yang sama di sekitar lokasi Anda, laporan Anda dapat digabungkan sebagai
          laporan pendukung. Laporan pendukung menambah jumlah pelapor sehingga ikut menaikkan prioritas aduan tersebut.
        </p>
      </Pasal>
      <Pasal judul="8. Penilaian & Laporan Ulang">
        <p>
          Setelah aduan dinyatakan selesai, pelapor diberi masa tanggapan (bawaan 14 hari) untuk menilai hasil perbaikan.
          Bila kerusakan ternyata belum beres, pelapor dapat mengajukan laporan ulang dengan foto terbaru, dan aduan akan
          ditangani kembali.
        </p>
      </Pasal>
      <Pasal judul="9. Penggunaan yang Dilarang">
        <ul>
          <li>mengunggah konten bermuatan SARA, pornografi, kekerasan, atau ujaran kebencian;</li>
          <li>mengunggah data pribadi orang lain, atau memakai identitas orang lain;</li>
          <li>mengirim laporan palsu, iklan, atau konten yang tidak berkaitan dengan fasilitas umum;</li>
          <li>mencoba mengakses data yang bukan hak Anda, atau mengganggu dan menyalahgunakan sistem.</li>
        </ul>
        <p>Pelanggaran dapat berakibat laporan ditolak dan akun dinonaktifkan oleh admin.</p>
      </Pasal>
      <Pasal judul="10. Jejak Audit">
        <p>
          Seluruh perubahan status aduan, siapa yang mengubah, dan kapan, tercatat secara permanen dan tidak dapat dihapus,
          agar proses penanganan dapat dipertanggungjawabkan kepada publik.
        </p>
      </Pasal>
      <Pasal judul="11. Batasan Tanggung Jawab">
        <p>
          ADUHAI menyalurkan laporan ke dinas terkait; waktu dan cara perbaikan menjadi kewenangan dinas tersebut. ADUHAI
          bukan layanan darurat. Untuk keadaan yang membahayakan jiwa, hubungi layanan darurat 112.
        </p>
      </Pasal>
      <Pasal judul="12. Perubahan & Kontak">
        <p>
          Ketentuan ini dapat diperbarui sewaktu-waktu; versi terbaru selalu tersedia di halaman /ketentuan. Pertanyaan
          dapat disampaikan melalui halaman Bantuan di /bantuan.
        </p>
      </Pasal>
    </div>
  );
}

/** Isi Kebijakan Privasi; dipakai di dialog ini dan halaman publik /privasi. */
export function IsiKebijakanPrivasi() {
  return (
    <div className="space-y-4 text-[13.5px] leading-relaxed text-fg">
      <Pasal judul="1. Data yang Dikumpulkan">
        <ul>
          <li><strong>Data akun</strong>: nama lengkap, NIK, nomor HP, email, dan wilayah domisili.</li>
          <li><strong>Data laporan</strong>: foto kerusakan, titik lokasi (GPS), alamat, deskripsi, kategori, jenis kerusakan, dan tingkat keparahan.</li>
          <li><strong>Data penilaian</strong>: nilai dan tanggapan Anda atas hasil perbaikan, termasuk foto laporan ulang.</li>
          <li><strong>Catatan aktivitas</strong>: waktu dan jenis tindakan di sistem, untuk keamanan dan jejak audit.</li>
        </ul>
        <p>
          Bila Anda masuk dengan Google, ADUHAI menerima nama, alamat email, dan foto profil dari akun Google Anda; foto
          profil tidak digunakan maupun ditampilkan.
        </p>
      </Pasal>
      <Pasal judul="2. Tujuan Penggunaan Data">
        <ul>
          <li>memverifikasi bahwa pelapor adalah warga yang nyata dan mencegah laporan palsu;</li>
          <li>menyalurkan dan menindaklanjuti laporan oleh dinas terkait;</li>
          <li>mengirim kabar perkembangan aduan kepada Anda;</li>
          <li>menyusun statistik penanganan yang ditampilkan secara terbuka tanpa identitas pribadi.</li>
        </ul>
      </Pasal>
      <Pasal judul="3. Analisis Foto oleh AI">
        <p>
          Bila Anda memakai fitur <em>Isi Otomatis</em>, foto laporan dikirim ke layanan AI Google Gemini untuk menilai
          relevansi foto dan mengusulkan kategori, jenis kerusakan, serta tingkat keparahan. Foto bukti perbaikan dari
          petugas juga dianalisis untuk dibandingkan dengan foto laporan. Yang dikirim hanya foto, tanpa nama, NIK, atau
          nomor HP Anda.
        </p>
      </Pasal>
      <Pasal judul="4. Siapa yang Dapat Melihat Data Anda">
        <ul>
          <li><strong>Publik</strong>: foto, titik lokasi, alamat, kategori, status, dan skor aduan. Nama, NIK, nomor HP, dan email tidak pernah ditampilkan.</li>
          <li><strong>OPD dan petugas</strong>: isi laporan yang diperlukan untuk perbaikan; identitas pelapor disamarkan.</li>
          <li><strong>Admin</strong>: data lengkap, hanya untuk verifikasi laporan dan pengelolaan akun.</li>
        </ul>
        <p>ADUHAI tidak menjual atau menyewakan data pribadi Anda kepada pihak mana pun.</p>
      </Pasal>
      <Pasal judul="5. Perlindungan Foto Publik">
        <p>
          Sebelum ditampilkan ke publik, foto diperkecil dan seluruh metadatanya (termasuk lokasi GPS kamera dan informasi
          perangkat) dihapus. ADUHAI tidak memburamkan wajah atau pelat nomor secara otomatis, jadi usahakan memotret
          kerusakan tanpa menampilkan wajah orang atau pelat kendaraan dengan jelas.
        </p>
      </Pasal>
      <Pasal judul="6. Penyimpanan & Keamanan">
        <p>
          Data disimpan di server Supabase wilayah Singapura melalui koneksi terenkripsi (HTTPS). Akses dibatasi menurut
          peran: setiap pengguna hanya dapat membuka data yang menjadi haknya. Data disimpan selama akun Anda aktif dan
          selama diperlukan untuk menindaklanjuti laporan.
        </p>
      </Pasal>
      <Pasal judul="7. Hak Pemilik Data (UU PDP)">
        <p>Sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi, Anda berhak:</p>
        <ul>
          <li>mengetahui dan meminta salinan data pribadi Anda;</li>
          <li>memperbarui atau memperbaiki data yang tidak akurat;</li>
          <li>meminta penghapusan akun dan data pribadi Anda melalui admin.</li>
        </ul>
        <p>
          Riwayat aduan fasilitas umum tetap dipertahankan dalam bentuk anonim untuk akuntabilitas layanan publik.
        </p>
      </Pasal>
      <Pasal judul="8. Cookie & Statistik Kunjungan">
        <p>
          ADUHAI memakai cookie yang diperlukan agar Anda tetap masuk ke akun. Jumlah kunjungan halaman dihitung dengan
          Vercel Analytics secara anonim, tanpa cookie dan tanpa menyimpan identitas Anda. Tidak ada data yang dipakai
          untuk iklan.
        </p>
      </Pasal>
      <Pasal judul="9. Perubahan & Kontak">
        <p>
          Kebijakan ini dapat diperbarui sewaktu-waktu; versi terbaru selalu tersedia di halaman /privasi. Pertanyaan
          seputar privasi dapat disampaikan melalui halaman Bantuan di /bantuan.
        </p>
      </Pasal>
    </div>
  );
}
