import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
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

export const metadata: Metadata = {
  title: "Tentang & Statistik — ADUHAI",
  description:
    "Mengenal sistem akuntabilitas ADUHAI serta statistik transparansi penanganan aduan infrastruktur Kota Semarang.",
};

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

async function KontenStatistikPublik() {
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
      warna: "bg-[#DC2626]",
    },
    {
      label: "Kedekatan fasilitas penting (sekolah, RS, jalan utama)",
      persen: pengaturan.bobot.lokasiPenting,
      warna: "bg-[#D9480F]",
    },
    {
      label: "Jumlah warga pelapor yang mengalami",
      persen: pengaturan.bobot.pelapor,
      warna: "bg-[#0F2C59]",
    },
    {
      label: "Umur laporan sejak masuk sistem",
      persen: pengaturan.bobot.umur,
      warna: "bg-[#0F766E]",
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
      hex: "#15803D",
      kelasBg: "bg-[#15803D]",
    },
  ];

  // Hitung segmen SVG Donut Chart (radius 56, keliling 2*pi*56 ≈ 351.858)
  const radiusDonut = 56;
  const kelilingDonut = 2 * Math.PI * radiusDonut;
  const segmenDonut = ringkasanStatus.reduce<
    Array<{
      label: string;
      hex: string;
      panjang: number;
      offset: number;
    }>
  >((acc, s) => {
    const porsi = totalAduanAktif > 0 ? s.jumlah / totalAduanAktif : 0;
    const panjang = porsi * kelilingDonut;
    const sudahTerpakai = acc.reduce((sum, item) => sum + item.panjang, 0);
    if (panjang > 0) {
      acc.push({
        label: s.label,
        hex: s.hex,
        panjang,
        offset: -sudahTerpakai,
      });
    }
    return acc;
  }, []);

  // Data Area Line Chart Tren Laporan
  const tren = susunSeriTren(daftarAduan);
  const maksTren =
    tren.seri.length > 0 ? Math.max(...tren.seri.map((t) => t.jumlah), 1) : 1;

  const svgLebar = 420;
  const svgPadX = 32;
  const svgPadTop = 28;
  const svgDasarY = 152;
  const svgTinggiPlot = svgDasarY - svgPadTop;

  const titikTren = tren.seri.map((t, idx) => {
    const x =
      tren.seri.length === 1
        ? svgLebar / 2
        : svgPadX +
          (idx / (tren.seri.length - 1)) * (svgLebar - svgPadX * 2);
    const y = svgDasarY - (t.jumlah / maksTren) * svgTinggiPlot;
    return { ...t, x, y, terbaru: idx === tren.seri.length - 1 };
  });

  let linePathTren = "";
  let areaPathTren = "";
  if (titikTren.length === 1) {
    const p = titikTren[0];
    linePathTren = `M ${svgPadX} ${p.y} L ${svgLebar - svgPadX} ${p.y}`;
    areaPathTren = `M ${svgPadX} ${svgDasarY} L ${svgPadX} ${p.y} L ${svgLebar - svgPadX} ${p.y} L ${svgLebar - svgPadX} ${svgDasarY} Z`;
  } else if (titikTren.length > 1) {
    const segmen: string[] = [`M ${titikTren[0].x.toFixed(1)} ${titikTren[0].y.toFixed(1)}`];
    for (let i = 1; i < titikTren.length; i += 1) {
      const prev = titikTren[i - 1];
      const curr = titikTren[i];
      const cx = ((prev.x + curr.x) / 2).toFixed(1);
      segmen.push(
        `C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`,
      );
    }
    linePathTren = segmen.join(" ");
    const awal = titikTren[0];
    const akhir = titikTren[titikTren.length - 1];
    areaPathTren = `${linePathTren} L ${akhir.x.toFixed(1)} ${svgDasarY} L ${awal.x.toFixed(1)} ${svgDasarY} Z`;
  }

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
    <div className="wadah space-y-7 py-7 sm:py-9 text-fg">
      {/* Header Halaman Publik */}
      <header className="flex flex-col justify-between gap-4 rounded-large border border-border bg-card px-6 py-5 shadow-card sm:flex-row sm:items-center sm:px-7 sm:py-6">
        <div className="max-w-2xl space-y-1.5">
          <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-fg leading-tight">
            Tentang &amp; Statistik Penanganan Aduan
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed text-fg-muted-strong">
            ADUHAI mengawal laporan kerusakan jalan, trotoar, halte, drainase,
            dan penerangan jalan di Kota Semarang secara terbuka dari laporan
            masuk hingga terverifikasi warga.
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2.5 sm:items-end">
          {stat && (
            <p className="text-xs font-medium text-fg-muted tabular-nums">
              {stat.totalAduan.toLocaleString("id-ID")} aduan aktif ·{" "}
              {stat.selesai.toLocaleString("id-ID")} selesai ·{" "}
              {stat.titikRawan.toLocaleString("id-ID")} titik rawan
            </p>
          )}
          <Link
            href="/peta"
            className="inline-flex h-10 items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            <span>Buka Peta Sebaran</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* 4 Kartu KPI Utama Seragam Biru Navy */}
      <section
        aria-label="Ringkasan statistik penanganan aduan"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <h2 className="text-[13.5px] font-medium text-white/80">
            Total Laporan Masuk
          </h2>
          <p className="text-[32px] sm:text-[34px] font-bold leading-none tracking-tight text-white tabular-nums">
            {totalMasuk}
          </p>
          <p className="text-xs leading-snug text-white/75">{subTotalMasuk}</p>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <h2 className="text-[13.5px] font-medium text-white/80">
            Terindikasi Duplikat
          </h2>
          <p className="text-[32px] sm:text-[34px] font-bold leading-none tracking-tight text-white tabular-nums">
            {stat ? stat.laporanDigabung.toLocaleString("id-ID") : "—"}
          </p>
          <p className="text-xs leading-snug text-white/75">
            Digabung otomatis (radius {pengaturan.radiusDuplikatM} m)
          </p>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <h2 className="text-[13.5px] font-medium text-white/80">
            Rata-rata Waktu Respons
          </h2>
          <p className="text-[32px] sm:text-[34px] font-bold leading-none tracking-tight text-white tabular-nums">
            {stat ? formatWaktuRespons(stat.responsJam) : "—"}
          </p>
          <p className="text-xs leading-snug text-white/75">
            Kecepatan tindak lanjut Dinas / OPD
          </p>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <h2 className="text-[13.5px] font-medium text-white/80">
            Laporan Ulang Warga
          </h2>
          <p className="text-[32px] sm:text-[34px] font-bold leading-none tracking-tight text-white tabular-nums">
            {stat ? laporanUlang.toLocaleString("id-ID") : "—"}
          </p>
          <p className="text-xs leading-snug text-white/75">
            Dibuka ulang karena dinilai belum beres
          </p>
        </article>
      </section>

      {/* Grafik Visual Statistik: Donut Status & Grafik Batang Tren Laporan */}
      {totalAduanAktif > 0 && (
        <section
          aria-label="Grafik komposisi status dan tren aduan"
          className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12"
        >
          {/* Kiri: Diagram Donat Komposisi Status */}
          <div className="flex flex-col justify-between gap-5 rounded-large border border-border bg-card p-5 sm:p-6 shadow-card lg:col-span-7">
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
                href="/aduan"
                className="text-xs font-semibold text-brand hover:underline"
              >
                Lihat daftar aduan →
              </Link>
            </div>

            <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-[176px_1fr]">
              {/* Diagram Donat SVG */}
              <div className="relative mx-auto flex h-44 w-44 items-center justify-center">
                <svg
                  viewBox="0 0 160 160"
                  className="h-full w-full -rotate-90"
                  role="img"
                  aria-label="Diagram donat komposisi status aduan"
                >
                  <circle
                    cx="80"
                    cy="80"
                    r={radiusDonut}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="22"
                  />
                  {segmenDonut.map((seg) => (
                    <circle
                      key={seg.label}
                      cx="80"
                      cy="80"
                      r={radiusDonut}
                      fill="none"
                      stroke={seg.hex}
                      strokeWidth="22"
                      strokeDasharray={`${seg.panjang} ${kelilingDonut}`}
                      strokeDashoffset={seg.offset}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-bold leading-none text-fg tabular-nums">
                    {totalAduanAktif}
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-fg-muted">
                    Total titik
                  </span>
                </div>
              </div>

              {/* Tabel Rincian Status */}
              <dl className="divide-y divide-border text-sm">
                {ringkasanStatus.map((s) => {
                  const persen = Math.round((s.jumlah / totalAduanAktif) * 100);
                  return (
                    <div
                      key={s.label}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <dt className="flex items-center gap-2.5 text-fg-muted-strong">
                        <span
                          className={cn(
                            "h-2.5 w-2.5 shrink-0 rounded-full",
                            s.kelasBg,
                          )}
                          aria-hidden="true"
                        />
                        <span>{s.label}</span>
                      </dt>
                      <dd className="font-semibold text-fg tabular-nums">
                        {s.jumlah}{" "}
                        <span className="font-normal text-fg-muted">
                          ({persen}%)
                        </span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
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

            {titikTren.length === 0 ? (
              <p className="rounded-card border border-border bg-subtle p-4 text-sm text-fg-muted-strong">
                Belum ada data kronologis laporan untuk ditampilkan.
              </p>
            ) : (
              <div className="w-full">
                <svg
                  viewBox={`0 0 ${svgLebar} 184`}
                  className="h-auto w-full overflow-visible"
                  role="img"
                  aria-label="Grafik garis area tren aduan masuk"
                >
                  <defs>
                    <linearGradient
                      id="gradienTrenAduan"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#0F2C59" stopOpacity="0.28" />
                      <stop
                        offset="100%"
                        stopColor="#0F2C59"
                        stopOpacity="0.02"
                      />
                    </linearGradient>
                  </defs>

                  {/* Garis grid horizontal */}
                  {[0, 0.5, 1].map((rasio) => {
                    const gy = svgDasarY - rasio * svgTinggiPlot;
                    return (
                      <line
                        key={rasio}
                        x1={svgPadX - 8}
                        y1={gy}
                        x2={svgLebar - svgPadX + 8}
                        y2={gy}
                        stroke={rasio === 0 ? "#CBD5E1" : "#E2E8F0"}
                        strokeWidth={rasio === 0 ? 1.2 : 1}
                        strokeDasharray={rasio === 0 ? undefined : "4 4"}
                      />
                    );
                  })}

                  {/* Area terisi di bawah garis */}
                  <path d={areaPathTren} fill="url(#gradienTrenAduan)" />

                  {/* Garis tren utama */}
                  <path
                    d={linePathTren}
                    fill="none"
                    stroke="#0F2C59"
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Titik simpul, angka nilai, dan label periode */}
                  {titikTren.map((p) => (
                    <g key={p.kunci}>
                      <line
                        x1={p.x}
                        y1={p.y}
                        x2={p.x}
                        y2={svgDasarY}
                        stroke={p.terbaru ? "#D9480F" : "#CBD5E1"}
                        strokeOpacity={p.terbaru ? 0.35 : 0.6}
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      {p.terbaru && (
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="8"
                          fill="#D9480F"
                          fillOpacity="0.16"
                        />
                      )}
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={p.terbaru ? "4.5" : "4"}
                        fill={p.terbaru ? "#D9480F" : "#FFFFFF"}
                        stroke={p.terbaru ? "#FFFFFF" : "#0F2C59"}
                        strokeWidth="2.2"
                      />
                      <text
                        x={p.x}
                        y={p.y - 11}
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="700"
                        fill={p.terbaru ? "#D9480F" : "#0F2C59"}
                        style={{ fontVariantNumeric: "tabular-nums" }}
                      >
                        {p.jumlah}
                      </text>
                      <text
                        x={p.x}
                        y={173}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={p.terbaru ? "600" : "500"}
                        fill={p.terbaru ? "#D9480F" : "#64748B"}
                      >
                        {p.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            )}

            <p className="border-t border-border pt-3 text-xs text-fg-muted">
              Titik oranye menandai periode terbaru dari {totalAduanAktif} aduan
              terdata.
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
                  const warnaBar =
                    idx === 0
                      ? "bg-oranye"
                      : idx === 1
                        ? "bg-brand"
                        : "bg-[#2563EB]";
                  return (
                    <div key={k.nama} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="truncate font-medium text-fg">
                          {k.nama}
                        </span>
                        <span className="shrink-0 font-semibold text-fg-muted-strong tabular-nums">
                          {k.jumlah}
                        </span>
                      </div>
                      <div
                        className="h-2 w-full overflow-hidden rounded-full bg-subtle"
                        aria-hidden="true"
                      >
                        <div
                          className={cn("h-full rounded-full", warnaBar)}
                          style={{ width: `${lebar}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Link
            href="/peta"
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
            </div>

            {wilayah.length === 0 ? (
              <p className="rounded-card border border-border bg-subtle p-4 text-sm text-fg-muted-strong">
                Belum ada rekap aduan per kecamatan saat ini.
              </p>
            ) : (
              <ol className="space-y-3">
                {wilayah.map((w, idx) => {
                  const persen = Math.max(
                    8,
                    Math.round((w.jumlah / maksAduanWilayah) * 100),
                  );
                  return (
                    <li key={w.kecamatanNama} className="space-y-1">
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
                      <div
                        className="h-2 w-full overflow-hidden rounded-full bg-subtle"
                        aria-hidden="true"
                      >
                        <div
                          className={cn(
                            "h-full rounded-full",
                            idx === 0 ? "bg-brand" : "bg-[#0F766E]",
                          )}
                          style={{ width: `${persen}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <Link
            href="/peta"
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
            href="/aduan"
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
            href="/bantuan#kamus-status"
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
                <div key={f.label} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-medium text-fg">{f.label}</span>
                    <span className="font-bold text-fg tabular-nums">
                      {f.persen}%
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full bg-subtle"
                    aria-hidden="true"
                  >
                    <div
                      className={cn("h-full rounded-full", f.warna)}
                      style={{ width: `${f.persen}%` }}
                    />
                  </div>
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
              href="/bantuan"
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
          href="/masuk"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-control bg-oranye px-5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-oranye-strong"
        >
          Masuk / Daftar Sekarang
        </Link>
      </section>
    </div>
  );
}

function KerangkaStatistikPublik() {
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

export default function HalamanStatistikPublik() {
  return (
    <Suspense fallback={<KerangkaStatistikPublik />}>
      <KontenStatistikPublik />
    </Suspense>
  );
}
