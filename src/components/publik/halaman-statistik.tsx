import Link from "next/link";
import { CopyCheck, Inbox, RotateCcw, Timer } from "lucide-react";
import { HeaderHalaman, TombolHeader } from "@/components/publik/header-halaman";
import { AMBANG_BAWAAN, BOBOT_BAWAAN } from "@/domain/prioritas";
import { BATAS_PETA } from "@/domain/publik";
import { cn } from "@/lib/cn";
import {
  bacaPengaturanPublik,
  type PengaturanTransparansiPublik,
} from "@/server/dal/pengaturan";
import { listAduanPublik, type AduanPublik } from "@/server/dal/publik";
import {
  getJumlahLaporanUlangPublik,
  getStatistikPublik,
  listPeringkatWilayah,
  listTitikRawan,
  type PeringkatWilayah,
  type StatistikPublik,
  type TitikRawan,
} from "@/server/dal/statistik";
import { Skeleton } from "@/components/ui";
import { Muncul } from "@/components/gerak";
import { MunculBertahap } from "@/components/gerak/muncul-bertahap";
import { AngkaNaik } from "@/components/gerak/angka-naik";
import { BarBertumpuk, BarTumbuh, DonatStatus, KartuHeroStatistik, TrenAduan } from "./grafik-statistik";


const TAHAPAN_PENANGANAN = [
  {
    nomor: "01",
    judul: "Menunggu Cek AI",
    oleh: "Sistem & AI",
    warnaNomor: "bg-[#FEF3C7] text-[#B45309]",
    deskripsi:
      "Sistem mencocokkan lokasi, foto, dan deskripsi untuk mengenali laporan serupa serta menentukan skor prioritas.",
  },
  {
    nomor: "02",
    judul: "Menunggu Verifikasi",
    oleh: "Admin Kota",
    warnaNomor: "bg-brand-soft text-brand",
    deskripsi:
      "Admin memeriksa kelengkapan bukti dan memastikan keabsahan laporan sebelum diteruskan.",
  },
  {
    nomor: "03",
    judul: "Didisposisikan",
    oleh: "Dinas / OPD",
    warnaNomor: "bg-brand-soft text-brand",
    deskripsi:
      "Aduan terverifikasi diteruskan kepada dinas teknis terkait untuk dijadwalkan penanganannya.",
  },
  {
    nomor: "04",
    judul: "Dalam Pengerjaan",
    oleh: "Petugas Lapangan",
    warnaNomor: "bg-[#DBEAFE] text-[#1D4ED8]",
    deskripsi:
      "Petugas dinas turun ke lokasi untuk melakukan perbaikan infrastruktur yang dilaporkan.",
  },
  {
    nomor: "05",
    judul: "Selesai",
    oleh: "Sistem & Admin",
    warnaNomor: "bg-status-sukses-bg text-status-sukses-fg",
    deskripsi:
      "Perbaikan selesai dikerjakan dan foto bukti lapangan telah lolos pemeriksaan.",
  },
  {
    nomor: "06",
    judul: "Selesai Terverifikasi",
    oleh: "Warga · 14 Hari",
    warnaNomor: "bg-status-sukses-bg text-status-sukses-fg",
    deskripsi:
      "Hasil perbaikan telah dikonfirmasi warga pelapor atau melewati masa tanggapan 14 hari.",
  },
] as const;

const PENGATURAN_FALLBACK: PengaturanTransparansiPublik = {
  radiusDuplikatM: 20,
  radiusBuktiM: 30,
  masaTanggapanHari: 14,
  bobot: { ...BOBOT_BAWAAN },
  ambang: { ...AMBANG_BAWAAN },
};

const FORMAT_BULAN_JKT = new Intl.DateTimeFormat("id-ID", {
  month: "short",
  year: "2-digit",
  timeZone: "Asia/Jakarta",
});

const FORMAT_HARI_JKT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Jakarta",
});

const KUNCI_BULAN_JKT = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  timeZone: "Asia/Jakarta",
});

const KUNCI_HARI_JKT = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Jakarta",
});

function formatWaktuRespons(jam: number | null): string {
  if (jam === null) return "Belum ada";
  if (jam < 24) {
    return `${jam.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam`;
  }
  const hari = jam / 24;
  return `${hari.toLocaleString("id-ID", { maximumFractionDigits: 1 })} hari`;
}

/**
 * Mengelompokkan laporan publik menjadi seri grafik batang kronologis (maks. 6 titik):
 * memakai kelompok bulanan jika tersebar di >= 3 bulan, atau harian jika berdekatan.
 */
function susunSeriTren(daftar: AduanPublik[]): {
  mode: "bulanan" | "harian";
  seri: Array<{ kunci: string; label: string; jumlah: number }>;
} {
  if (daftar.length === 0) return { mode: "bulanan", seri: [] };

  const perBulan = new Map<string, { kunci: string; label: string; jumlah: number }>();
  for (const a of daftar) {
    const kunci = KUNCI_BULAN_JKT.format(a.dibuatPada);
    const prev = perBulan.get(kunci);
    if (prev) {
      prev.jumlah += 1;
    } else {
      perBulan.set(kunci, {
        kunci,
        label: FORMAT_BULAN_JKT.format(a.dibuatPada),
        jumlah: 1,
      });
    }
  }

  if (perBulan.size >= 3) {
    return {
      mode: "bulanan",
      seri: Array.from(perBulan.values())
        .sort((a, b) => a.kunci.localeCompare(b.kunci))
        .slice(-6),
    };
  }

  const perHari = new Map<string, { kunci: string; label: string; jumlah: number }>();
  for (const a of daftar) {
    const kunci = KUNCI_HARI_JKT.format(a.dibuatPada);
    const prev = perHari.get(kunci);
    if (prev) {
      prev.jumlah += 1;
    } else {
      perHari.set(kunci, {
        kunci,
        label: FORMAT_HARI_JKT.format(a.dibuatPada),
        jumlah: 1,
      });
    }
  }

  return {
    mode: "harian",
    seri: Array.from(perHari.values())
      .sort((a, b) => a.kunci.localeCompare(b.kunci))
      .slice(-6),
  };
}

export type ModeStatistik = "tamu" | "warga";

/** Tautan per peran agar warga tetap di area /warga (header warga) saat membuka statistik. */
function tautanUntuk(mode: ModeStatistik) {
  const w = mode === "warga";
  return {
    peta: w ? "/warga/peta" : "/peta",
    aduan: w ? "/warga/semua-laporan" : "/aduan",
    bantuan: w ? "/warga/bantuan" : "/bantuan",
  };
}

export async function KontenStatistikPublik({ mode = "tamu" }: { mode?: ModeStatistik }) {
  const T = tautanUntuk(mode);
  let stat: StatistikPublik | null = null;
  let laporanUlang = 0;
  let wilayah: PeringkatWilayah[] = [];
  let rawan: TitikRawan[] = [];
  let daftarAduan: AduanPublik[] = [];
  let pengaturan: PengaturanTransparansiPublik = PENGATURAN_FALLBACK;

  try {
    const [s, u, w, r, p, d] = await Promise.all([
      getStatistikPublik(),
      getJumlahLaporanUlangPublik(),
      listPeringkatWilayah({ limit: 5 }),
      listTitikRawan({ limit: 5 }),
      bacaPengaturanPublik(),
      listAduanPublik(BATAS_PETA),
    ]);
    stat = s;
    laporanUlang = u;
    wilayah = w;
    rawan = r;
    pengaturan = p;
    daftarAduan = d;
  } catch (e) {
    console.error("[statistik-publik] gagal memuat statistik publik", e);
  }

  const prinsipAduhai = [
    {
      kode: "01",
      judul: "Penutupan tidak bisa dilakukan sepihak",
      isi: `Dinas tidak dapat menutup tiket secara sepihak. Petugas wajib mengambil foto bukti langsung di lokasi (radius ≤ ${pengaturan.radiusBuktiM} m, stempel waktu server) untuk dibandingkan sebelum dan sesudah perbaikan.`,
    },
    {
      kode: "02",
      judul: `Penggabungan otomatis laporan ganda (${pengaturan.radiusDuplikatM} m)`,
      isi: `Laporan baru pada kategori sejenis dalam radius ${pengaturan.radiusDuplikatM} meter disatukan ke satu titik penanganan agar antrean rapi dan dukungan warga menaikkan prioritas.`,
    },
    {
      kode: "03",
      judul: `Masa verifikasi warga ${pengaturan.masaTanggapanHari} hari & jejak audit terbuka`,
      isi: `Setelah status Selesai, warga pelapor diberi waktu ${pengaturan.masaTanggapanHari} hari untuk menilai hasilnya. Semua perubahan status tercatat permanen pada timeline publik tanpa tombol hapus.`,
    },
  ];

  const faktorPrioritas = [
    {
      label: "Tingkat keparahan (skala 1–5)",
      persen: pengaturan.bobot.keparahan,
      warna: "#0F2C59",
    },
    {
      label: "Kedekatan fasilitas penting (sekolah, RS, jalan utama)",
      persen: pengaturan.bobot.lokasiPenting,
      warna: "#3D5A8A",
    },
    {
      label: "Jumlah warga pelapor yang mengalami",
      persen: pengaturan.bobot.pelapor,
      warna: "#3D5A8A",
    },
    {
      label: "Umur laporan sejak masuk sistem",
      persen: pengaturan.bobot.umur,
      warna: "#3D5A8A",
    },
  ];

  const totalMasuk = stat ? stat.totalLaporan.toLocaleString("id-ID") : "—";
  const subTotalMasuk =
    stat && stat.persenTerverifikasi !== null
      ? `${stat.persenTerverifikasi.toLocaleString("id-ID")}% selesai terverifikasi`
      : "Dipantau terbuka oleh publik";

  const totalAduanAktif = daftarAduan.length;
  const hitBelumVerif = daftarAduan.filter(
    (a) => a.status === "menunggu_verifikasi",
  ).length;
  const hitDisposisi = daftarAduan.filter(
    (a) => a.status === "didisposisikan",
  ).length;
  const hitPengerjaan = daftarAduan.filter((a) =>
    [
      "dikerjakan",
      "menunggu_cek_bukti",
      "perlu_tinjau_bukti",
      "foto_ulang",
      "dibuka_kembali",
    ].includes(a.status),
  ).length;
  const hitSelesai = daftarAduan.filter(
    (a) => a.status === "selesai" || a.status === "selesai_terverifikasi",
  ).length;

  const ringkasanStatus = [
    {
      label: "Belum Terverifikasi",
      jumlah: hitBelumVerif,
      hex: "#D97706",
      kelasBg: "bg-[#D97706]",
    },
    {
      label: "Didisposisikan ke OPD",
      jumlah: hitDisposisi,
      hex: "#0F2C59",
      kelasBg: "bg-[#0F2C59]",
    },
    {
      label: "Dalam Pengerjaan & Cek Bukti",
      jumlah: hitPengerjaan,
      hex: "#2563EB",
      kelasBg: "bg-[#2563EB]",
    },
    {
      label: "Selesai & Terverifikasi",
      jumlah: hitSelesai,
      hex: "#16A34A",
      kelasBg: "bg-[#15803D]",
    },
  ];

  // Data Area Line Chart Tren Laporan
  const tren = susunSeriTren(daftarAduan);

  // Kategori Kerusakan Terbanyak
  const hitungKategori = new Map<string, number>();
  for (const a of daftarAduan) {
    hitungKategori.set(
      a.kategoriNama,
      (hitungKategori.get(a.kategoriNama) ?? 0) + 1,
    );
  }
  const kategoriTerbanyak = Array.from(hitungKategori.entries())
    .map(([nama, jumlah]) => ({ nama, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama, "id"))
    .slice(0, 5);
  const maksKategori =
    kategoriTerbanyak.length > 0
      ? Math.max(...kategoriTerbanyak.map((k) => k.jumlah), 1)
      : 1;

  const maksAduanWilayah =
    wilayah.length > 0 ? Math.max(...wilayah.map((w) => w.jumlah), 1) : 1;

  return (
    <>
    <HeaderHalaman
      rataAtas
      eyebrow="Tentang & statistik"
      judul="Statistik penanganan aduan"
      deskripsi="ADUHAI mengawal laporan kerusakan jalan, trotoar, halte, drainase, dan penerangan jalan di Kota Semarang secara terbuka, dari laporan masuk hingga terverifikasi warga."
      meta={
        stat
          ? `${stat.totalAduan.toLocaleString("id-ID")} aduan aktif · ${stat.selesai.toLocaleString("id-ID")} selesai · ${stat.titikRawan.toLocaleString("id-ID")} titik rawan`
          : undefined
      }
      aksi={
        <>
          <div className="lg:hidden">
            <TombolHeader href={T.peta}>Buka peta sebaran</TombolHeader>
          </div>
          {stat && (
            <KartuHeroStatistik
              persenSelesai={totalAduanAktif > 0 ? Math.round((hitSelesai / totalAduanAktif) * 100) : 0}
              selesai={hitSelesai}
              total={totalAduanAktif}
              seri={tren.seri}
              hrefPeta={T.peta}
            />
          )}
        </>
      }
    />
    <MunculBertahap className="wadah space-y-7 py-8 sm:py-10 text-fg">

      {/* 4 kartu KPI utama */}
      <section
        aria-label="Ringkasan statistik penanganan aduan"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Muncul segera tunda={0.10}>
        <article className="flex flex-col justify-between gap-2.5 rounded-card border border-border bg-card p-5 shadow-2xs transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-brand/20 hover:shadow-card">
          <h2 className="flex items-center gap-2 text-[13px] font-medium text-fg-muted-strong">
            <Inbox className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            Total Laporan Masuk
          </h2>
          <p className="text-[32px] sm:text-[34px] font-bold leading-none tracking-tight text-brand tabular-nums">
            {stat ? <AngkaNaik nilai={stat.totalLaporan} /> : totalMasuk}
          </p>
          <p className="text-[12.5px] leading-snug text-fg-muted">{subTotalMasuk}</p>
        </article>
        </Muncul>

        <Muncul segera tunda={0.17}>
        <article className="flex flex-col justify-between gap-2.5 rounded-card border border-border bg-card p-5 shadow-2xs transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-brand/20 hover:shadow-card">
          <h2 className="flex items-center gap-2 text-[13px] font-medium text-fg-muted-strong">
            <CopyCheck className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            Terindikasi Duplikat
          </h2>
          <p className="text-[32px] sm:text-[34px] font-bold leading-none tracking-tight text-brand tabular-nums">
            {stat ? <AngkaNaik nilai={stat.laporanDigabung} /> : "—"}
          </p>
          <p className="text-[12.5px] leading-snug text-fg-muted">
            Digabung otomatis (radius {pengaturan.radiusDuplikatM} m)
          </p>
        </article>
        </Muncul>

        <Muncul segera tunda={0.24}>
        <article className="flex flex-col justify-between gap-2.5 rounded-card border border-border bg-card p-5 shadow-2xs transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-brand/20 hover:shadow-card">
          <h2 className="flex items-center gap-2 text-[13px] font-medium text-fg-muted-strong">
            <Timer className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            Rata-rata Waktu Respons
          </h2>
          <p className="text-[32px] sm:text-[34px] font-bold leading-none tracking-tight text-brand tabular-nums">
            {stat ? formatWaktuRespons(stat.responsJam) : "—"}
          </p>
          <p className="text-[12.5px] leading-snug text-fg-muted">
            Kecepatan tindak lanjut Dinas / OPD
          </p>
        </article>
        </Muncul>

        <Muncul segera tunda={0.31}>
        <article className="flex flex-col justify-between gap-2.5 rounded-card border border-border bg-card p-5 shadow-2xs transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-brand/20 hover:shadow-card">
          <h2 className="flex items-center gap-2 text-[13px] font-medium text-fg-muted-strong">
            <RotateCcw className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            Laporan Ulang Warga
          </h2>
          <p className="text-[32px] sm:text-[34px] font-bold leading-none tracking-tight text-brand tabular-nums">
            {stat ? <AngkaNaik nilai={laporanUlang} /> : "—"}
          </p>
          <p className="text-[12.5px] leading-snug text-fg-muted">
            Dibuka ulang karena dinilai belum beres
          </p>
        </article>
        </Muncul>
      </section>

      {/* Grafik Visual Statistik: Donut Status & Grafik Batang Tren Laporan */}
      {totalAduanAktif > 0 && (
        <section
          aria-label="Grafik komposisi status dan tren aduan"
          className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12"
        >
          {/* Kiri: Diagram Donat Komposisi Status */}
          <div className="flex flex-col gap-5 rounded-large border border-border bg-card p-5 sm:p-6 shadow-card lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-fg">
                  Komposisi Status Penanganan
                </h2>
                <p className="text-xs sm:text-sm text-fg-muted-strong">
                  Distribusi {totalAduanAktif} titik aduan yang sedang dipantau
                  publik
                </p>
              </div>
              <Link
                href={T.aduan}
                className="text-xs font-semibold text-brand hover:underline"
              >
                Lihat daftar aduan →
              </Link>
            </div>

            <DonatStatus
              data={ringkasanStatus.map((x) => ({ label: x.label, jumlah: x.jumlah, hex: x.hex }))}
              total={totalAduanAktif}
            />
          </div>

          {/* Kanan: Area Line Chart Tren Laporan Masuk */}
          <div className="flex flex-col justify-between gap-4 rounded-large border border-border bg-card p-5 sm:p-6 shadow-card lg:col-span-5">
            <div>
              <h2 className="text-lg font-bold text-fg">
                {tren.mode === "bulanan"
                  ? "Tren Aduan Masuk per Bulan"
                  : "Aktivitas Aduan Masuk Terbaru"}
              </h2>
              <p className="text-xs sm:text-sm text-fg-muted-strong">
                Rekap volume laporan warga yang masuk ke papan publik
              </p>
            </div>

            {tren.seri.length === 0 ? (
              <p className="rounded-card border border-border bg-subtle p-4 text-sm text-fg-muted-strong">
                Belum ada data kronologis laporan untuk ditampilkan.
              </p>
            ) : (
              <TrenAduan seri={tren.seri} />
            )}

            <p className="border-t border-border pt-3 text-xs text-fg-muted">
              Arahkan kursor ke grafik untuk melihat jumlah per periode. Titik oranye = periode terbaru.
            </p>
          </div>
        </section>
      )}

      {/* Kategori Terbanyak, Peringkat Kecamatan, dan Titik Rawan */}
      <section
        aria-label="Kategori terbanyak, kecamatan, dan titik rawan"
        className="grid grid-cols-1 gap-6 lg:grid-cols-3"
      >
        {/* Kategori Terbanyak */}
        <div className="flex flex-col justify-between gap-4 rounded-large border border-border bg-card p-6 shadow-card">
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-fg">Kategori Terbanyak</h2>
              <p className="mt-0.5 text-xs text-fg-muted-strong">
                5 jenis kerusakan yang paling sering dilaporkan
              </p>
            </div>

            {kategoriTerbanyak.length === 0 ? (
              <p className="rounded-card border border-border bg-subtle p-4 text-sm text-fg-muted-strong">
                Belum ada data kategori.
              </p>
            ) : (
              <div className="space-y-3">
                {kategoriTerbanyak.map((k, idx) => {
                  const lebar = Math.max(
                    8,
                    Math.round((k.jumlah / maksKategori) * 100),
                  );
                  // Satu warna navy; peringkat dibaca dari panjang bar, kepekatan menurun halus.
                  const warnaBar = ["#0F2C59", "#2B4A7C", "#47689C", "#6886B5", "#8DA5CB"][idx] ?? "#8DA5CB";
                  return (
                    <div key={k.nama} className="group space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="truncate font-medium text-fg">
                          {k.nama}
                        </span>
                        <span className="shrink-0 font-semibold text-fg-muted-strong tabular-nums">
                          {k.jumlah}
                        </span>
                      </div>
                      <BarTumbuh persen={lebar} warna={warnaBar} tunda={idx * 0.08} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Link
            href={T.peta}
            className="border-t border-border pt-3 text-xs font-semibold text-brand hover:underline"
          >
            Saring kategori di peta →
          </Link>
        </div>

        {/* Kecamatan Teraktif */}
        <div className="flex flex-col justify-between gap-4 rounded-large border border-border bg-card p-6 shadow-card">
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-fg">
                Kecamatan Teraktif
              </h2>
              <p className="mt-0.5 text-xs text-fg-muted-strong">
                Wilayah dengan laporan terbanyak (12 bulan terakhir)
              </p>
              <p className="mt-2 flex items-center gap-3 text-[11px] text-fg-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
                  Selesai
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
                  Masih ditangani
                </span>
              </p>
            </div>

            {wilayah.length === 0 ? (
              <p className="rounded-card border border-border bg-subtle p-4 text-sm text-fg-muted-strong">
                Belum ada rekap aduan per kecamatan saat ini.
              </p>
            ) : (
              <ol className="space-y-3">
                {wilayah.map((w, idx) => {
                  return (
                    <li key={w.kecamatanNama} className="group space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="truncate font-medium text-fg">
                          <span className="mr-1.5 font-semibold text-fg-muted tabular-nums">
                            {idx + 1}.
                          </span>
                          Kec. {w.kecamatanNama}
                        </span>
                        <span className="shrink-0 font-semibold text-fg tabular-nums">
                          {w.jumlah.toLocaleString("id-ID")}
                          <span className="ml-1 text-[11px] font-normal text-fg-muted">
                            ({w.aktif} aktif)
                          </span>
                        </span>
                      </div>
                      <BarBertumpuk
                        selesai={Math.max(0, w.jumlah - w.aktif)}
                        aktif={w.aktif}
                        maks={maksAduanWilayah}
                        tunda={idx * 0.08}
                      />
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <Link
            href={T.peta}
            className="border-t border-border pt-3 text-xs font-semibold text-brand hover:underline"
          >
            Buka filter rentang kecamatan →
          </Link>
        </div>

        {/* Titik Rawan Penanganan Ulang */}
        <div className="flex flex-col justify-between gap-4 rounded-large border border-border bg-card p-6 shadow-card">
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-fg">
                Titik Rawan Penanganan Ulang
              </h2>
              <p className="mt-0.5 text-xs text-fg-muted-strong">
                Klaster lokasi dengan keluhan berulang untuk evaluasi dinas
              </p>
            </div>

            {rawan.length === 0 ? (
              <p className="rounded-card border border-border bg-subtle p-4 text-sm text-fg-muted-strong">
                Tidak ada klaster yang memerlukan perbaikan ulang beruntun saat
                ini.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {rawan.map((t, idx) => (
                  <li key={`${t.kategoriNama}-${t.kecamatanNama ?? idx}`}>
                    <Link
                      href={`/peta?q=${encodeURIComponent(t.kecamatanNama ?? t.kategoriNama)}`}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm transition-colors hover:bg-subtle/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-fg">
                          {t.kategoriNama}
                        </p>
                        <p className="truncate text-xs text-fg-muted-strong">
                          {t.kecamatanNama
                            ? `Kec. ${t.kecamatanNama}`
                            : "Kota Semarang"}{" "}
                          · {t.jumlahAduan} aduan
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-status-bahaya-bg px-2 py-0.5 text-[11px] font-semibold text-status-bahaya-fg tabular-nums">
                        {t.jumlahUlang}× ulang
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            href={T.aduan}
            className="border-t border-border pt-3 text-xs font-semibold text-brand hover:underline"
          >
            Cari riwayat laporan →
          </Link>
        </div>
      </section>

      {/* Tahapan Penanganan Aduan (01–06) */}
      <section
        aria-label="Tahapan penanganan aduan"
        className="rounded-large border border-border bg-card p-6 sm:p-8 shadow-card space-y-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">
              Tahapan Penanganan Aduan
            </h2>
            <p className="text-sm text-fg-muted-strong">
              Enam fase yang dilalui setiap laporan agar penanganan jelas dan
              dapat diawasi publik.
            </p>
          </div>
          <Link
            href={`${T.bantuan}#topik-status`}
            className="shrink-0 text-xs sm:text-sm font-semibold text-brand hover:underline"
          >
            Lihat arti semua status →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TAHAPAN_PENANGANAN.map((t) => (
            <article
              key={t.nomor}
              className="rounded-card border border-border bg-page/60 p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "inline-flex h-6 items-center rounded px-2 text-xs font-bold tracking-wider tabular-nums",
                      t.warnaNomor,
                    )}
                  >
                    {t.nomor}
                  </span>
                  <h3 className="text-base font-bold text-fg">{t.judul}</h3>
                </div>
                <span className="text-[11.5px] font-medium text-fg-muted">
                  {t.oleh}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-fg-muted-strong">
                {t.deskripsi}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Tentang ADUHAI & Komposisi Bobot Prioritas */}
      <section
        aria-label="Tentang platform ADUHAI dan komposisi skor prioritas"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <article className="rounded-large border border-border bg-card p-6 sm:p-7 shadow-card space-y-5 lg:col-span-7">
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">
              Bagaimana ADUHAI Menjaga Akuntabilitas
            </h2>
            <p className="text-sm leading-relaxed text-fg-muted-strong">
              Dibangun untuk menghubungkan laporan warga dengan penanganan dinas
              Kota Semarang tanpa menutup masalah sebelum kondisi di lapangan
              benar-benar membaik.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5">
            {prinsipAduhai.map((p) => (
              <div
                key={p.kode}
                className="rounded-card border border-border bg-page/55 p-4 space-y-1"
              >
                <div className="flex items-baseline gap-2.5">
                  <span className="text-xs font-bold text-oranye tabular-nums">
                    {p.kode}
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-fg">
                    {p.judul}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-fg-muted-strong">
                  {p.isi}
                </p>
              </div>
            ))}
          </div>
        </article>

        <aside className="flex flex-col justify-between gap-5 rounded-large border border-border bg-brand-soft/45 p-6 sm:p-7 shadow-card lg:col-span-5">
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-bold text-fg">
                Bobot Skor Prioritas (0–100)
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-fg-muted-strong">
                Urutan penanganan dihitung secara objektif dari empat komponen
                berikut:
              </p>
            </div>

            <div className="space-y-3.5 rounded-card border border-border bg-card p-4">
              {faktorPrioritas.map((f) => (
                <div key={f.label} className="group space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-medium text-fg">{f.label}</span>
                    <span className="font-bold text-fg tabular-nums">
                      {f.persen}%
                    </span>
                  </div>
                  <BarTumbuh persen={f.persen} warna={f.warna} />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-3.5 text-xs text-fg-muted-strong">
            <span>
              Ambang: Kritis ≥ {pengaturan.ambang.kritis} · Tinggi ≥{" "}
              {pengaturan.ambang.tinggi} · Sedang ≥ {pengaturan.ambang.sedang}
            </span>
            <Link
              href={T.bantuan}
              className="font-semibold text-brand hover:underline"
            >
              Panduan lengkap →
            </Link>
          </div>
        </aside>
      </section>

      {/* Banner Ajakan Melapor */}
      <section
        aria-label="Ajakan melapor kerusakan"
        className="flex flex-col gap-5 rounded-large bg-brand px-6 py-7 text-white shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-8"
      >
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Ada Kerusakan Infrastruktur di Sekitarmu?
          </h2>
          <p className="text-sm sm:text-base text-white/85">
            Laporkan kerusakan dan pantau proses penanganannya melalui ADUHAI.
          </p>
        </div>

        <Link
          href={mode === "warga" ? "/warga/lapor" : "/masuk"}
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-control bg-oranye px-5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-oranye-strong"
        >
          {mode === "warga" ? "Buat laporan" : "Masuk / Daftar Sekarang"}
        </Link>
      </section>
    </MunculBertahap>
    </>
  );
}

export function KerangkaStatistikPublik() {
  return (
    <div
      className="wadah space-y-6 py-8"
      aria-busy="true"
      aria-label="Memuat statistik publik"
    >
      <Skeleton className="h-28 w-full rounded-large" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-large" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="h-72 rounded-large lg:col-span-7" />
        <Skeleton className="h-72 rounded-large lg:col-span-5" />
      </div>
    </div>
  );
}

