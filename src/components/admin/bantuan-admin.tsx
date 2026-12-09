"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  FileSearch,
  Inbox,
  MapPin,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { StatusBadge } from "@/components/ui";
import type { StatusAduan } from "@/domain/status";
import { KELAS_KARTU } from "./halaman-admin";

export type Tautan = { label: string; href: string };
export type Tanya = { t: string; j: string; tautan?: Tautan };
export type Topik = { id: string; judul: string; ikon: React.ComponentType<{ size?: number; className?: string }>; tanya: Tanya[] };

const ALUR: { ikon: Topik["ikon"]; judul: string; oleh: string; isi: string }[] = [
  { ikon: Inbox, judul: "Laporan masuk", oleh: "Warga + AI", isi: "Foto & GPS dikirim; AI menilai kategori, jenis, dan keparahan." },
  { ikon: ClipboardCheck, judul: "Verifikasi", oleh: "Admin", isi: "Periksa, koreksi, gabungkan laporan ganda, atau tolak dengan alasan." },
  { ikon: Send, judul: "Disposisi", oleh: "Admin", isi: "Teruskan ke OPD; target selesai dihitung dari batas waktu kategori." },
  { ikon: Wrench, judul: "Pengerjaan", oleh: "OPD + Petugas", isi: "Petugas memperbaiki dan memotret bukti langsung dari kamera di lokasi." },
  { ikon: ShieldCheck, judul: "Cek bukti", oleh: "Sistem + Admin", isi: "Lokasi, waktu, dan AI dicek; yang meragukan Anda tinjau." },
];

const STATUS: { s: StatusAduan; arti: string }[] = [
  { s: "menunggu_verifikasi", arti: "Laporan baru menunggu Anda periksa di Laporan Masuk." },
  { s: "didisposisikan", arti: "Sudah diteruskan ke OPD, belum diambil petugas." },
  { s: "dikerjakan", arti: "Petugas sedang menangani di lapangan." },
  { s: "menunggu_cek_bukti", arti: "Bukti perbaikan sedang diperiksa otomatis." },
  { s: "perlu_tinjau_bukti", arti: "AI ragu; bukti masuk antrean Verifikasi Bukti." },
  { s: "foto_ulang", arti: "Bukti ditolak; petugas diminta memotret ulang." },
  { s: "selesai", arti: "Perbaikan disahkan; warga dapat menilai hasilnya." },
  { s: "selesai_terverifikasi", arti: "Masa tanggapan warga lewat tanpa keberatan." },
  { s: "dibuka_kembali", arti: "Warga menilai belum beres; aduan aktif lagi." },
  { s: "ditolak", arti: "Tidak layak ditindaklanjuti; alasan dikirim ke pelapor." },
];

const PINTASAN: { label: string; sub: string; href: string; ikon: Topik["ikon"] }[] = [
  { label: "Laporan Masuk", sub: "Verifikasi & disposisi", href: "/admin/laporan-masuk", ikon: Inbox },
  { label: "Verifikasi Bukti", sub: "Bukti yang diragukan AI", href: "/admin/verifikasi-bukti", ikon: ShieldCheck },
  { label: "Daftar Aduan", sub: "Semua aduan & peta", href: "/admin/aduan", ikon: FileSearch },
  { label: "Pengaturan", sub: "Bobot, lokasi, notifikasi", href: "/admin/pengaturan", ikon: Settings },
];

const TOPIK: Topik[] = [
  {
    id: "alur",
    judul: "Alur harian",
    ikon: Inbox,
    tanya: [
      {
        t: "Apa yang sebaiknya dikerjakan lebih dulu?",
        j: "Ikuti kartu “Perlu tindakan Anda” di Dashboard: laporan menunggu verifikasi, bukti perlu ditinjau, lalu aduan lewat batas waktu. Setiap baris langsung membuka daftar yang sudah tersaring. Di Laporan Masuk, kerjakan dari skor prioritas tertinggi.",
        tautan: { label: "Buka Dashboard", href: "/admin" },
      },
      {
        t: "Bagaimana memverifikasi laporan?",
        j: "Buka Laporan Masuk, periksa foto, lokasi, dan hasil analisis AI (kategori, jenis, keparahan). Koreksi bila perlu, gabungkan laporan ganda, lalu disposisikan ke OPD. Laporan yang tidak layak ditolak dengan alasan; pelapor menerima notifikasi.",
        tautan: { label: "Buka Laporan Masuk", href: "/admin/laporan-masuk" },
      },
      {
        t: "Apa beda Daftar Aduan per aduan dan per laporan?",
        j: "Satu aduan bisa berisi beberapa laporan warga di titik yang sama (1 utama + pendukung). Mode per laporan menampilkan setiap kiriman warga, termasuk yang digabung atau ditolak.",
      },
      {
        t: "Aduan “Menunggu verifikasi” kok membuka Laporan Masuk?",
        j: "Aduan yang belum diverifikasi hanya bisa diputuskan di Laporan Masuk, jadi tautannya langsung mengarah ke sana dengan aduan tersebut terpilih.",
      },
    ],
  },
  {
    id: "ganda",
    judul: "Laporan ganda & penggabungan",
    ikon: ClipboardCheck,
    tanya: [
      {
        t: "Kapan laporan dianggap ganda?",
        j: "Bila kategorinya sama, jaraknya dalam radius penggabungan (bawaan 20 m, diatur di Pengaturan), dan aduan lama masih aktif. AI membandingkan fotonya, tetapi keputusan menggabung tetap di tangan Anda.",
      },
      {
        t: "Bagaimana jika beda kategori tapi berdekatan?",
        j: "Tidak digabung. Misalnya jalan berlubang dan lampu mati di titik yang sama tetap menjadi dua aduan karena ditangani OPD berbeda.",
      },
      {
        t: "Apa yang terjadi saat laporan digabung?",
        j: "Laporan menjadi pendukung aduan utama. Jumlah pelapor bertambah sehingga skor prioritas naik, dan pelapor pendukung ikut menerima kabar perkembangan.",
      },
    ],
  },
  {
    id: "prioritas",
    judul: "Prioritas & batas waktu",
    ikon: Send,
    tanya: [
      {
        t: "Bagaimana skor prioritas dihitung?",
        j: "Skor 0–100 dari empat faktor berbobot: tingkat keparahan (AI, 1–5), kedekatan dengan lokasi penting, jumlah pelapor, dan umur laporan. Bobot dan ambang Kritis/Tinggi/Sedang diatur di Pengaturan › Prioritas dan langsung berlaku di seluruh aplikasi.",
        tautan: { label: "Atur bobot prioritas", href: "/admin/pengaturan?tab=prioritas" },
      },
      {
        t: "Kapan aduan dianggap lewat batas waktu?",
        j: "Saat tanggal target selesai terlewati dan aduan belum selesai. Bila saklar “Jam berhenti saat bukti diperiksa” aktif, aduan yang buktinya sedang dicek tidak dihitung lewat batas.",
        tautan: { label: "Lihat aduan lewat batas", href: "/admin/aduan?filter=terlambat" },
      },
      {
        t: "Bagaimana perpanjangan waktu bekerja?",
        j: "OPD mengajukan tambahan hari beserta alasan; Anda menyetujui atau menolak di Notifikasi. Jumlah perpanjangan dan total tambahan hari per aduan dibatasi di Pengaturan › Prioritas.",
        tautan: { label: "Buka Notifikasi", href: "/admin/notifikasi" },
      },
    ],
  },
  {
    id: "peta",
    judul: "Peta & lokasi penting",
    ikon: MapPin,
    tanya: [
      {
        t: "Apa arti warna titik dan klaster di peta?",
        j: "Warna titik mengikuti status aduan (lihat legenda status di halaman ini atau tombol “?” di peta). Klaster menjumlahkan laporan warga: makin banyak laporan, warnanya makin merah dari kuning ke merah tua.",
      },
      {
        t: "Apa itu lokasi penting?",
        j: "Fasilitas umum seperti rumah sakit, sekolah/kampus, jalan utama, stasiun, dan pasar. Aduan di dalam radiusnya mendapat tambahan skor prioritas karena berdampak pada banyak orang. Ikonnya tampil di semua peta admin; klik ikon untuk melihat nama dan radiusnya.",
        tautan: { label: "Kelola lokasi penting", href: "/admin/pengaturan?tab=lokasi" },
      },
      {
        t: "Bagaimana cara kembali ke tampilan seluruh kota?",
        j: "Tekan tombol bidik di kiri bawah peta. Lapisan lokasi penting bisa dinyalakan atau dimatikan lewat tombol di kiri atas.",
      },
    ],
  },
  {
    id: "bukti",
    judul: "Bukti perbaikan",
    ikon: ShieldCheck,
    tanya: [
      {
        t: "Kapan bukti masuk ke Verifikasi Bukti?",
        j: "Sistem memeriksa lokasi (radius dari titik laporan), foto langsung dari kamera, akurasi GPS, dan waktu server; AI menilai apakah perbaikan terlihat. Bila keyakinan AI di bawah ambang di Pengaturan › Verifikasi, bukti masuk antrean Anda.",
        tautan: { label: "Buka Verifikasi Bukti", href: "/admin/verifikasi-bukti" },
      },
      {
        t: "Apa yang terjadi setelah saya memutuskan?",
        j: "“Sahkan selesai” membuat aduan Selesai dan pelapor diberi tahu (bila saklar notifikasi pelapor aktif). “Minta foto ulang” mengembalikan tugas ke petugas. Catatan keputusan wajib dan tercatat di timeline publik.",
      },
      {
        t: "Bagaimana jika warga menilai belum beres?",
        j: "Selama masa tanggapan, warga yang menilai “belum beres” membuat aduan dibuka kembali dan tertaut ke aduan lama. Jumlahnya terlihat di Dashboard dan Kinerja OPD.",
        tautan: { label: "Lihat aduan dibuka kembali", href: "/admin/aduan?status=dibuka_kembali" },
      },
    ],
  },
  {
    id: "akun",
    judul: "Akun & masuk",
    ikon: Settings,
    tanya: [
      {
        t: "Bagaimana semua peran masuk ke ADUHAI?",
        j: "Admin, operator OPD, petugas, dan warga masuk dengan email dan kata sandi di halaman yang sama; sistem mengarahkan ke beranda sesuai peran. Lupa sandi dipulihkan dengan kode yang dikirim ke email.",
      },
      {
        t: "Bagaimana menambah OPD atau menonaktifkan petugas?",
        j: "Lewat OPD & Petugas. OPD baru langsung mendapat satu akun operator. Petugas ditambahkan oleh operator OPD; admin dapat menonaktifkannya.",
        tautan: { label: "Buka OPD & Petugas", href: "/admin/opd" },
      },
      {
        t: "Bisakah admin mendaftarkan warga?",
        j: "Bisa, untuk warga yang datang langsung ke kantor. Isi data di menu Warga › Daftarkan warga; kode verifikasi dikirim ke email warga dan dimasukkan saat itu juga.",
        tautan: { label: "Buka Warga", href: "/admin/warga" },
      },
    ],
  },
  {
    id: "data",
    judul: "Data pribadi & audit",
    ikon: FileSearch,
    tanya: [
      {
        t: "Apakah data pribadi warga terlihat publik?",
        j: "Tidak. NIK, nomor HP, dan email disamarkan dan hanya terlihat oleh admin. Di papan publik pelapor selalu tampil tanpa nama.",
      },
      {
        t: "Bagaimana menangani permintaan hapus data (UU PDP)?",
        j: "Buka detail warga lalu pilih “Hapus data pribadi” dan isi dasar permintaannya. Nama, NIK, nomor HP, email, dan kelurahan dihapus permanen dan akun ditutup; laporan tetap tampil tanpa identitas. Tindakan ini tidak dapat dibatalkan.",
      },
      {
        t: "Apakah tindakan admin tercatat?",
        j: "Ya. Setiap verifikasi, disposisi, perubahan pengaturan, dan tindakan akun tercatat di Log Aktivitas. Timeline aduan tidak dapat diubah atau dihapus oleh siapa pun, termasuk admin.",
        tautan: { label: "Buka Log Aktivitas", href: "/admin/log" },
      },
      {
        t: "Notifikasi apa saja yang saya terima?",
        j: "Laporan baru atau Kritis, bukti perlu ditinjau, permintaan perpanjangan, aduan lewat batas, dan ringkasan harian. Pilih jenisnya di Pengaturan › Notifikasi.",
      },
    ],
  },
];

const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export type DataPanduan = {
  alur: typeof ALUR;
  judulAlur: string;
  ketAlur: string;
  status: typeof STATUS;
  pintasan: typeof PINTASAN;
  topik: Topik[];
  placeholder: string;
  kontak: string;
};

export function BantuanAdmin() {
  return (
    <PanduanInteraktif
      alur={ALUR}
      judulAlur="Alur sebuah aduan"
      ketAlur="Dari foto warga sampai perbaikan disahkan."
      status={STATUS}
      pintasan={PINTASAN}
      topik={TOPIK}
      placeholder="Cari pertanyaan, mis. “laporan ganda” atau “lewat batas”"
      kontak="Masih bingung? Hubungi pengelola sistem Diskominfo Kota Semarang."
    />
  );
}

/** Kerangka halaman bantuan (cari, alur, arti status, pintasan, FAQ) dipakai admin dan operator OPD. */
export function PanduanInteraktif({ alur: ALUR, judulAlur, ketAlur, status: STATUS, pintasan: PINTASAN, topik: TOPIK, placeholder, kontak }: DataPanduan) {
  const [cari, setCari] = React.useState("");
  const q = normal(cari.trim());
  const topik = React.useMemo(
    () =>
      TOPIK.map((t) => ({ ...t, tanya: q ? t.tanya.filter((x) => normal(`${t.judul} ${x.t} ${x.j}`).includes(q)) : t.tanya })).filter(
        (t) => t.tanya.length > 0,
      ),
    [q, TOPIK],
  );
  const total = topik.reduce((n, t) => n + t.tanya.length, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="relative max-w-xl">
        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
        <input
          type="search"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder={placeholder}
          aria-label="Cari bantuan"
          className="h-11 w-full rounded-control border border-border bg-card pl-10 pr-10 text-[14px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none"
        />
        {cari && (
          <button
            type="button"
            onClick={() => setCari("")}
            aria-label="Hapus pencarian"
            className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-fg-muted hover:bg-subtle"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {!q && (
        <>
          <section className={cn(KELAS_KARTU, "p-5")}>
            <h2 className="text-[16px] font-semibold text-fg">{judulAlur}</h2>
            <p className="mt-0.5 text-[13px] text-fg-muted">{ketAlur}</p>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {ALUR.map((a, i) => (
                <li key={a.judul} className="relative rounded-control border border-border bg-page/60 p-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-white">
                      <a.ikon size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Langkah {i + 1}</p>
                      <p className="truncate text-[14px] font-semibold text-fg">{a.judul}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-fg-muted-strong">{a.isi}</p>
                  <p className="mt-2 inline-block rounded-full bg-subtle px-2 py-0.5 text-[11.5px] font-medium text-fg-muted-strong">{a.oleh}</p>
                  {i < ALUR.length - 1 && (
                    <ArrowRight size={16} aria-hidden="true" className="absolute -right-[13px] top-1/2 z-[1] hidden -translate-y-1/2 rounded-full bg-page text-fg-muted lg:block" />
                  )}
                </li>
              ))}
            </ol>
          </section>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <section className={cn(KELAS_KARTU, "p-5")}>
              <h2 className="text-[16px] font-semibold text-fg">Arti status aduan</h2>
              <p className="mt-0.5 text-[13px] text-fg-muted">Sama dengan yang dilihat warga di papan publik.</p>
              <dl className="mt-3 divide-y divide-border">
                {STATUS.map((x) => (
                  <div key={x.s} className="grid gap-1.5 py-2.5 sm:grid-cols-[170px_1fr] sm:items-center sm:gap-3 sm:py-2">
                    <dt>
                      <StatusBadge status={x.s} />
                    </dt>
                    <dd className="text-[13px] text-fg-muted-strong">{x.arti}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className={cn(KELAS_KARTU, "p-5")}>
              <h2 className="text-[16px] font-semibold text-fg">Pintasan</h2>
              <ul className="mt-3 flex flex-col gap-2">
                {PINTASAN.map((p) => (
                  <li key={p.href}>
                    <Link
                      href={p.href}
                      className="group flex items-center gap-3 rounded-control border border-border px-3.5 py-3 transition-colors hover:border-brand/40 hover:bg-subtle"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-[#E0E7F1] text-brand">
                        <p.ikon size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold text-fg">{p.label}</span>
                        <span className="block text-[12.5px] text-fg-muted">{p.sub}</span>
                      </span>
                      <ArrowRight size={16} className="text-fg-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}

      <div>
        <h2 className="mb-3 text-[16px] font-semibold text-fg">{q ? `${total} jawaban untuk “${cari.trim()}”` : "Pertanyaan umum"}</h2>
        {topik.length === 0 ? (
          <p className={cn(KELAS_KARTU, "px-5 py-8 text-center text-[14px] text-fg-muted")}>
            Tidak ada jawaban yang cocok. Coba kata lain, atau hubungi pengelola sistem.
          </p>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            {topik.map((t) => (
              <section key={t.id} className={cn(KELAS_KARTU, "px-5 py-4")}>
                <h3 className="mb-1 flex items-center gap-2 text-[15px] font-semibold text-fg">
                  <t.ikon size={17} className="text-brand" />
                  {t.judul}
                </h3>
                <div className="divide-y divide-border">
                  {t.tanya.map((x) => (
                    <details key={x.t} className="group py-3" open={!!q}>
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-medium text-fg [&::-webkit-details-marker]:hidden">
                        {x.t}
                        <span aria-hidden="true" className="text-[18px] leading-none text-fg-muted transition-transform duration-[var(--duration-cepat)] group-open:rotate-45">
                          +
                        </span>
                      </summary>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-fg-muted-strong">{x.j}</p>
                      {x.tautan && (
                        <Link href={x.tautan.href} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-brand underline-offset-4 hover:underline">
                          {x.tautan.label}
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      )}
                    </details>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <p className="text-[13px] text-fg-muted">{kontak}</p>
    </div>
  );
}
