"use client";

import { BadgeLaporanUlang } from "@/components/ui/badge-laporan-ulang";
import { RincianSkorPrioritas } from "@/components/ui/rincian-skor-prioritas";
import { BadgeSumberData, dianalisisAi } from "@/components/ui/badge-sumber-data";
import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  MoreHorizontal,
  Navigation,
  Play,
  Users,
} from "lucide-react";
import { laporkanKendalaAksi, mulaiKerjakanAksi } from "@/app/petugas/actions";
import { Thumbnail } from "@/components/admin/thumbnail";
import { formatJenisKerusakan } from "@/components/opd/halaman-opd";
import { AvatarInisial, Badge, ResponsiveDialog, TombolFotoZoom, useToast, type FotoGaleri } from "@/components/ui";
import { cn } from "@/lib/cn";
import { getTampilanStatus } from "@/lib/status-tampilan";
import type { HasilBukti } from "@/server/ai/bandingkan-bukti";
import type { CekBukti } from "@/server/bukti/periksa";
import type { DetailTugasPetugas, LabelTugas } from "@/server/dal/petugas";
import { DaftarCek, statusCekAi } from "./daftar-cek";
import { rapikanJenisPetugas } from "./jenis-label";
import {
  AppBarHp,
  BadgeStatusPetugas,
  KartuUnggahLewatHp,
  PilPrioritasPetugas,
  TeksSisaHariPetugas,
  formatTanggalJamWib,
  formatTanggalPenuh,
  formatTanggalSingkat,
  gabungAlamatKecamatan,
  urlNavigasiGoogleMaps,
} from "./halaman-petugas";

const PetaTitik = dynamic(() => import("@/components/admin/peta-titik").then((m) => m.PetaTitik), {
  ssr: false,
  loading: () => <div className="h-[190px] w-full animate-pulse rounded-[12px] bg-subtle" />,
});

const ASAL_KEMBALI: Record<string, { href: string; label: string }> = {
  beranda: { href: "/petugas", label: "Beranda" },
  tugas: { href: "/petugas/tugas", label: "Tugas Saya" },
  "tindak-lanjut": { href: "/petugas/tindak-lanjut", label: "Perlu Tindak Lanjut" },
  peta: { href: "/petugas/peta", label: "Peta Tugas" },
  riwayat: { href: "/petugas/riwayat", label: "Riwayat Pekerjaan" },
};

const LABEL_ALASAN_KENDALA: Record<DetailTugasPetugas["kendala"][number]["alasan"], string> = {
  menunggu_material: "Menunggu material atau alat",
  cuaca: "Cuaca tidak memungkinkan",
  koordinasi_dinas: "Butuh koordinasi dinas lain",
  lainnya: "Lainnya",
};

function ekstrakHasilAiLaporan(hasilAi: unknown): {
  jenisKerusakan: string | null;
  deskripsiAi: string | null;
  keparahan: number | null;
} {
  if (!hasilAi || typeof hasilAi !== "object" || Array.isArray(hasilAi)) {
    return { jenisKerusakan: null, deskripsiAi: null, keparahan: null };
  }
  const o = hasilAi as Record<string, unknown>;
  const jenis =
    typeof o.jenisKerusakan === "string"
      ? o.jenisKerusakan
      : typeof o.jenis_kerusakan === "string"
        ? o.jenis_kerusakan
        : null;
  const desk =
    typeof o.deskripsi === "string"
      ? o.deskripsi
      : typeof o.ringkasan === "string"
        ? o.ringkasan
        : null;
  const kep = typeof o.keparahan === "number" ? o.keparahan : null;
  return { jenisKerusakan: rapikanJenisPetugas(jenis), deskripsiAi: desk, keparahan: kep };
}

function ekstrakHasilCekBukti(hasilCek: unknown): { cek: CekBukti[]; ai: HasilBukti | null } {
  if (!hasilCek || typeof hasilCek !== "object" || Array.isArray(hasilCek)) {
    return { cek: [], ai: null };
  }
  const o = hasilCek as { cek?: unknown; ai?: unknown };
  const cek = Array.isArray(o.cek)
    ? o.cek.filter(
        (x): x is CekBukti =>
          !!x &&
          typeof x === "object" &&
          typeof (x as CekBukti).kode === "string" &&
          typeof (x as CekBukti).lolos === "boolean" &&
          typeof (x as CekBukti).pesan === "string",
      )
    : [];
  const aiObj = o.ai && typeof o.ai === "object" && !Array.isArray(o.ai) ? (o.ai as Record<string, unknown>) : null;
  const ai: HasilBukti | null =
    aiObj && typeof aiObj.perbaikanTerlihat === "boolean" && typeof aiObj.catatan === "string"
      ? {
          perbaikanTerlihat: aiObj.perbaikanTerlihat,
          keyakinan: typeof aiObj.keyakinan === "number" ? aiObj.keyakinan : 0,
          indikasiEditan: Boolean(aiObj.indikasiEditan),
          jenisIndikasi:
            aiObj.jenisIndikasi === "foto_layar" ||
            aiObj.jenisIndikasi === "tangkapan_layar" ||
            aiObj.jenisIndikasi === "editan" ||
            aiObj.jenisIndikasi === "buatan_ai"
              ? aiObj.jenisIndikasi
              : "tidak_ada",
          catatan: aiObj.catatan,
        }
      : null;
  return { cek, ai };
}

export function DetailTugasPetugasClient({
  detail: d,
  dari,
  radiusBuktiM,
  tugasAktifPetugas,
  wilayahPetugas,
}: {
  detail: DetailTugasPetugas;
  dari?: string;
  radiusBuktiM: number;
  tugasAktifPetugas: number;
  wilayahPetugas: string | null;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [sedangMulai, startMulai] = React.useTransition();
  const [semuaRiwayat, setSemuaRiwayat] = React.useState(false);
  const [indeksPendukung, setIndeksPendukung] = React.useState<number | null>(null);
  const [bukaKendala, setBukaKendala] = React.useState(false);
  const [menuAksiHp, setMenuAksiHp] = React.useState(false);

  const asal = (dari && ASAL_KEMBALI[dari]) || ASAL_KEMBALI.tugas;
  const laporanUtama = d.laporan.find((l) => l.peran === "utama") ?? d.laporan[0];
  const aiUtama = ekstrakHasilAiLaporan(laporanUtama?.hasilAi);
  const judulJenis = formatJenisKerusakan(aiUtama.jenisKerusakan, d.kategori.nama);
  const lokasiTeks = gabungAlamatKecamatan(d.alamat, d.kecamatanNama);
  const jumlahPendukung = d.laporanPendukung.length;

  const bisaAmbilBukti = ["dikerjakan", "foto_ulang", "dibuka_kembali"].includes(d.status);
  const bisaLaporKendala = ["dikerjakan", "foto_ulang", "dibuka_kembali"].includes(d.status);
  const belumDimulai = d.status === "dikerjakan" && d.progres.mulaiDikerjakanPada === null;

  const labelTugas: LabelTugas | null =
    d.status === "foto_ulang"
      ? "foto_ulang"
      : d.status === "dibuka_kembali"
        ? "dibuka_kembali"
        : d.aduanAsal !== null
          ? "laporan_ulang"
          : belumDimulai
            ? "baru_diterima"
            : null;

  const tahapNomor: Record<DetailTugasPetugas["progres"]["langkah"], 1 | 2 | 3 | 4> = {
    diterima: 1,
    dikerjakan: 2,
    diperiksa: 3,
    selesai: 4,
  };
  const tahap = tahapNomor[d.progres.langkah];

  const riwayatTerbaru = React.useMemo(() => [...d.riwayat].reverse(), [d.riwayat]);
  const riwayatTampil = semuaRiwayat ? riwayatTerbaru : riwayatTerbaru.slice(0, 4);
  const buktiTerbaru = d.riwayatBukti[0] ?? null;
  const galeriTugas: FotoGaleri[] = [];
  if (laporanUtama?.fotoUrl) galeriTugas.push({ src: laporanUtama.fotoUrl, label: `Foto sebelum (${d.kode})` });
  if (buktiTerbaru?.fotoUrl) galeriTugas.push({ src: buktiTerbaru.fotoUrl, label: `Foto sesudah (${d.kode})` });
  const catatanFotoUlang =
    d.status === "foto_ulang"
      ? riwayatTerbaru.find((r) => r.ke === "foto_ulang")?.catatan ?? "Foto bukti perlu diambil ulang dari sudut yang jelas."
      : null;

  function tanganiMulaiKerjakan() {
    startMulai(async () => {
      const h = await mulaiKerjakanAksi({ aduanId: d.id });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: "Pengerjaan tugas dimulai dan tercatat di riwayat." });
      router.refresh();
    });
  }

  const langkahDaftar = [
    {
      no: 1 as const,
      judul: "Diterima",
      ket: d.progres.diterimaPada
        ? `${formatTanggalJamWib(d.progres.diterimaPada)}, diterima Operator ${d.opd?.singkatan ?? "OPD"} dan ditugaskan kepada Anda.`
        : `Ditugaskan oleh Operator ${d.opd?.singkatan ?? "OPD"} kepada Anda.`,
    },
    {
      no: 2 as const,
      judul: "Dikerjakan",
      ket: d.targetSelesai
        ? `Target ${formatTanggalSingkat(d.targetSelesai)}${
            d.progres.sisaHari !== null
              ? d.progres.sisaHari < 0
                ? `, lewat ${Math.abs(d.progres.sisaHari)} hari.`
                : `, sisa ${d.progres.sisaHari} hari.`
              : "."
          } Berikutnya: petugas mengambil foto bukti di lokasi.`
        : "Berikutnya: petugas mengambil foto bukti di lokasi.",
    },
    {
      no: 3 as const,
      judul: "Diperiksa",
      ket: `Cek sistem (lokasi ≤ ${radiusBuktiM} m, kamera langsung, waktu server) dan AI. Jam batas waktu berhenti.`,
    },
    {
      no: 4 as const,
      judul: "Selesai",
      ket: "Keluar otomatis setelah bukti lolos. Warga menilai hasilnya selama 14 hari.",
    },
  ];

  const ringkasanProgresHp =
    d.progres.langkah === "selesai"
      ? "Bukti perbaikan telah disahkan. Pelapor diberi waktu 14 hari untuk memberikan tanggapan atas hasil pekerjaan."
      : d.progres.langkah === "diperiksa"
        ? "Foto bukti Anda sedang diperiksa oleh sistem & admin. Jam batas waktu dihentikan sementara."
        : `Target ${formatTanggalSingkat(d.targetSelesai)}${
            d.progres.sisaHari !== null
              ? d.progres.sisaHari < 0
                ? `, lewat ${Math.abs(d.progres.sisaHari)} hari.`
                : `, sisa ${d.progres.sisaHari} hari.`
              : "."
          } ${
            belumDimulai
              ? "Langkah berikutnya: tekan Mulai Kerjakan saat tiba di lokasi, lalu ambil foto bukti setelah perbaikan selesai."
              : "Langkah berikutnya: ambil foto bukti di lokasi; status Selesai keluar otomatis setelah foto lolos pemeriksaan."
          }`;

  return (
    <div className={cn(bisaAmbilBukti && "pb-24 lg:pb-0")}>
      {/* ═══════════════════ APP BAR HP (M03) ═══════════════════ */}
      <AppBarHp
        judul="Detail tugas"
        subjudul={d.kode}
        kembaliHref={asal.href}
        kanan={
          bisaLaporKendala ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuAksiHp((v) => !v)}
                aria-label="Opsi tugas lainnya"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-fg hover:bg-subtle"
              >
                <MoreHorizontal className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </button>
              {menuAksiHp && (
                <div className="absolute right-0 top-12 z-40 w-52 rounded-card border border-border bg-card p-1.5 shadow-card">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuAksiHp(false);
                      setBukaKendala(true);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-[13.5px] font-medium text-fg hover:bg-subtle"
                  >
                    <Clock className="h-4 w-4 text-brand" strokeWidth={2} aria-hidden="true" />
                    Laporkan kendala
                  </button>
                </div>
              )}
            </div>
          ) : undefined
        }
      />

      {/* ═══════════════════ HEADER DESKTOP (D03) ═══════════════════ */}
      <div className="mb-6 hidden lg:block">
        <Link
          href={asal.href}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-fg-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          {asal.label}
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[26px] font-bold tracking-tight text-fg">
              {d.kode} · {judulJenis}
            </h1>
            <p className="mt-0.5 text-[14px] text-fg-muted">{lokasiTeks || "Lokasi terpin pada peta"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <PilPrioritasPetugas skor={d.skorPrioritas} ringkas />
            <BadgeStatusPetugas status={d.status} label={labelTugas} />
            {bisaLaporKendala && (
              <button
                type="button"
                onClick={() => setBukaKendala(true)}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-control border border-border bg-card px-3.5 text-[13.5px] font-semibold text-fg transition-colors hover:bg-subtle"
              >
                <Clock className="h-4 w-4 text-fg-muted" strokeWidth={2} aria-hidden="true" />
                Laporkan Kendala
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ═══════════════════ HERO & IDENTITAS HP (M03) ═══════════════════ */}
      <div className="space-y-4 px-4 pt-3 lg:hidden">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[16px] border border-border bg-subtle">
          {laporanUtama?.fotoUrl ? (
            <TombolFotoZoom
              foto={galeriTugas}
              indeksAwal={0}
              ariaLabel={`Perbesar foto laporan ${d.kode}`}
              className="block h-full w-full"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={laporanUtama.fotoUrl}
                alt={`Foto laporan ${d.kode}`}
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
              />
            </TombolFotoZoom>
          ) : (
            <div className="flex h-full items-center justify-center text-[13px] text-fg-muted">
              Foto laporan warga belum tersedia
            </div>
          )}
          <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-[11.5px] font-semibold text-white backdrop-blur-xs">
            <Users className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            {jumlahPendukung > 0 ? `Laporan utama + ${jumlahPendukung} pendukung` : "Laporan utama"}
          </span>
        </div>

        <div>
          <h2 className="text-[22px] font-bold leading-tight text-fg">{judulJenis}</h2>
          <p className="mt-1 text-[13.5px] text-fg-muted">{lokasiTeks || d.kode}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <PilPrioritasPetugas skor={d.skorPrioritas} />
            <BadgeStatusPetugas status={d.status} label={labelTugas} />
            {d.aduanAsal && <BadgeLaporanUlang kodeAsal={d.aduanAsal.kode} />}
            <span className="inline-flex items-center rounded-full bg-subtle px-2.5 py-0.5">
              <TeksSisaHariPetugas sisaHari={d.progres.sisaHari} />
            </span>
          </div>
        </div>

        {/* Banner catatan Foto Ulang dari Admin */}
        {catatanFotoUlang && (
          <div className="rounded-card border border-[#FCD34D] bg-attention-bg px-4 py-3 text-[13px] text-attention-fg">
            <p className="font-semibold">Admin meminta foto ulang</p>
            <p className="mt-0.5 leading-relaxed">“{catatanFotoUlang}”</p>
          </div>
        )}

        {/* Stepper horizontal HP sesuai M03 */}
        <div className="rounded-card border border-border bg-card p-4 shadow-card">
          <h3 className="text-[15px] font-bold text-fg">Progres penyelesaian</h3>
          <ol className="mt-3.5 grid grid-cols-4 gap-1 text-center">
            {langkahDaftar.map((s, idx) => {
              const selesaiLangkah = tahap > s.no || d.progres.langkah === "selesai";
              const aktifLangkah = !selesaiLangkah && tahap === s.no;
              return (
                <li key={s.no} className="relative flex flex-col items-center">
                  {idx < langkahDaftar.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute left-1/2 top-3.5 h-0.5 w-full",
                        selesaiLangkah ? "bg-brand" : "bg-border",
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      "relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-bold",
                      selesaiLangkah
                        ? "bg-brand text-fg-inverse"
                        : aktifLangkah
                          ? "bg-brand text-fg-inverse"
                          : "border border-border bg-card text-fg-muted",
                    )}
                  >
                    {selesaiLangkah ? <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> : s.no}
                  </span>
                  <span
                    className={cn(
                      "mt-1.5 text-[11.5px] leading-tight",
                      aktifLangkah ? "font-bold text-brand" : selesaiLangkah ? "font-semibold text-fg" : "text-fg-muted",
                    )}
                  >
                    {s.judul}
                  </span>
                </li>
              );
            })}
          </ol>
          <div className="mt-3.5 rounded-[10px] bg-selection-bg px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand">
            {ringkasanProgresHp}
          </div>
        </div>
      </div>

      {/* ═══════════════════ GRID 2 KOLOM (HP TUMPUK, DESKTOP SAMPING) ═══════════════════ */}
      <div className="mt-4 flex flex-col gap-5 px-4 lg:mt-0 lg:flex-row lg:items-start lg:gap-6 lg:px-0">
        {/* Kolom kiri */}
        <div className="min-w-0 flex-1 space-y-5">
          {/* Banner Foto Ulang di Desktop */}
          {catatanFotoUlang && (
            <div className="hidden rounded-card border border-[#FCD34D] bg-attention-bg px-5 py-3.5 text-[13.5px] text-attention-fg lg:block">
              <p className="font-semibold">Admin meminta foto ulang</p>
              <p className="mt-0.5">“{catatanFotoUlang}”</p>
            </div>
          )}

          {/* Kartu Laporan warga */}
          <section className="rounded-card border border-border bg-card p-4 shadow-card lg:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15.5px] font-bold text-fg">Rincian laporan</h3>
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] text-fg-muted">
                  {jumlahPendukung > 0 ? `Laporan utama + ${jumlahPendukung} pendukung` : "1 laporan"}
                </span>
                <BadgeSumberData dariAi={dianalisisAi(laporanUtama?.hasilAi)} />
              </span>
            </div>

            <div className="mt-3.5 flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-5">
              {/* Foto laporan utama hanya ditampilkan di dalam kartu pada Desktop (di HP sudah tampil di Hero atas) */}
              <div className="hidden aspect-[4/3] w-[280px] shrink-0 overflow-hidden rounded-[12px] border border-border bg-subtle lg:block">
                {laporanUtama?.fotoUrl ? (
                  <TombolFotoZoom
                    foto={galeriTugas}
                    indeksAwal={0}
                    ariaLabel={`Perbesar foto laporan ${d.kode}`}
                    className="block h-full w-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={laporanUtama.fotoUrl}
                      alt={`Foto laporan ${d.kode}`}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </TombolFotoZoom>
                ) : (
                  <div className="flex h-full items-center justify-center text-[12.5px] text-fg-muted">
                    Tanpa foto
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13.5px]">
                  <div>
                    <dt className="text-[12px] text-fg-muted">Kategori</dt>
                    <dd className="mt-0.5 font-semibold text-fg">{d.kategori.nama}</dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-fg-muted">Jenis kerusakan</dt>
                    <dd className="mt-0.5 font-semibold text-fg">{judulJenis}</dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-fg-muted">Keparahan</dt>
                    <dd className="mt-0.5 font-semibold text-fg">{d.keparahan} dari 5</dd>
                  </div>
                  <div>
                    <dt className="text-[12px] text-fg-muted">Skor prioritas</dt>
                    <dd className="mt-0.5 font-semibold text-fg tabular-nums">{d.skorPrioritas} / 100</dd>
                  </div>
                  <div className="lg:hidden">
                    <dt className="text-[12px] text-fg-muted">Pelapor</dt>
                    <dd className="mt-0.5 font-semibold text-fg">
                      {jumlahPendukung > 0 ? `1 utama + ${jumlahPendukung} pendukung` : "1 pelapor utama"}
                    </dd>
                  </div>
                  <div className="lg:hidden">
                    <dt className="text-[12px] text-fg-muted">Masuk</dt>
                    <dd className="mt-0.5 font-semibold text-fg">{formatTanggalJamWib(d.dibuatPada)}</dd>
                  </div>
                </dl>
                {d.faktorSkor && <RincianSkorPrioritas faktor={d.faktorSkor} skor={d.skorPrioritas} className="mt-3" />}

                <p className="mt-3.5 border-t border-border pt-3 text-[13px] leading-relaxed text-fg-muted-strong">
                  <span className="font-medium text-fg-muted">Deskripsi pelapor: </span>
                  {laporanUtama?.deskripsi || aiUtama.deskripsiAi || "Tidak ada deskripsi tambahan."}
                </p>
              </div>
            </div>
          </section>

          {/* Kartu Laporan pendukung (bila ada) */}
          {jumlahPendukung > 0 && (
            <section className="rounded-card border border-border bg-card p-4 shadow-card lg:p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15.5px] font-bold text-fg">Laporan pendukung ({jumlahPendukung})</h3>
                <span className="text-[12px] text-fg-muted">Radius 20 m</span>
              </div>
              <p className="mt-1 text-[12.5px] text-fg-muted">
                Warga lain melaporkan kerusakan yang sama. Periksa fotonya agar tidak ada titik yang terlewat.
              </p>

              <ul className="mt-3.5 divide-y divide-border">
                {d.laporanPendukung.map((lp, idx) => (
                  <li key={lp.kode} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <Thumbnail url={lp.fotoUrl} ukuran="sedang" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13.5px] font-bold text-fg tabular-nums">{lp.kode}</p>
                        <button
                          type="button"
                          onClick={() => setIndeksPendukung(idx)}
                          className="cursor-pointer text-[13px] font-semibold text-brand hover:underline"
                        >
                          Lihat
                        </button>
                      </div>
                      <p className="mt-0.5 text-[12px] text-fg-muted">
                        {Math.round(lp.jarakDariUtamaM)} m dari titik utama · {formatTanggalJamWib(lp.dibuatPada)}
                      </p>
                      {lp.deskripsi && (
                        <p className="mt-1 line-clamp-2 text-[12.5px] text-fg-muted-strong">“{lp.deskripsi}”</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Kartu Lokasi + Radius 30 m + Navigasi */}
          <section className="rounded-card border border-border bg-card p-4 shadow-card lg:p-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[15.5px] font-bold text-fg">Lokasi</h3>
              <a
                href={urlNavigasiGoogleMaps(d.titik.lat, d.titik.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden h-9 items-center gap-1.5 rounded-control border border-border bg-card px-3.5 text-[13px] font-semibold text-fg transition-colors hover:bg-subtle lg:inline-flex"
              >
                <Navigation className="h-3.5 w-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
                Buka Navigasi
              </a>
            </div>

            <div className="mt-3 overflow-hidden rounded-[12px] border border-border">
              <PetaTitik
                lat={d.titik.lat}
                lng={d.titik.lng}
                radiusM={radiusBuktiM}
                labelRadius={`Radius lokasi cocok ${radiusBuktiM} m`}
              />
            </div>

            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-fg">{lokasiTeks || d.kode}</p>
                <p className="mt-0.5 text-[12px] text-fg-muted">
                  Foto bukti harus ≤ {radiusBuktiM} m dari titik ini
                </p>
              </div>
              <a
                href={urlNavigasiGoogleMaps(d.titik.lat, d.titik.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-control border border-border bg-card px-3.5 text-[13px] font-semibold text-brand transition-colors hover:bg-subtle lg:hidden"
              >
                <Navigation className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                Navigasi
              </a>
            </div>
          </section>

          {/* Kartu Instruksi dari Admin */}
          {d.instruksiAdmin && (
            <section className="rounded-card border border-border bg-card p-4 shadow-card lg:p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15.5px] font-bold text-fg">Instruksi dari admin</h3>
                <span className="text-[12px] text-fg-muted">{formatTanggalPenuh(d.instruksiAdmin.pada)}</span>
              </div>
              <p className="mt-2 text-[13.5px] leading-relaxed text-fg-muted-strong">
                “{d.instruksiAdmin.catatan}”
              </p>
            </section>
          )}

          {/* Kartu Bukti Perbaikan Terakhir (bila sudah pernah dikirim) */}
          {buktiTerbaru && <KartuBuktiTerakhir bukti={buktiTerbaru} fotoSebelumUrl={laporanUtama?.fotoUrl ?? null} />}
        </div>

        {/* Kolom kanan */}
        <div className="w-full space-y-5 lg:w-[368px] lg:shrink-0">
          {/* Progres penyelesaian vertikal (Desktop D03) */}
          <section className="hidden rounded-card border border-border bg-card p-5 shadow-card lg:block">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15.5px] font-bold text-fg">Progres penyelesaian</h3>
              {belumDimulai && (
                <button
                  type="button"
                  disabled={sedangMulai}
                  onClick={tanganiMulaiKerjakan}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control bg-brand px-3 text-[12.5px] font-semibold text-fg-inverse hover:bg-brand/90 disabled:opacity-60"
                >
                  <Play className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  {sedangMulai ? "Mencatat…" : "Mulai kerjakan"}
                </button>
              )}
            </div>

            <ol className="mt-4 space-y-4">
              {langkahDaftar.map((s, idx) => {
                const selesaiLangkah = tahap > s.no || d.progres.langkah === "selesai";
                const aktifLangkah = !selesaiLangkah && tahap === s.no;
                return (
                  <li key={s.no} className="relative flex items-start gap-3">
                    {idx < langkahDaftar.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute left-3.5 top-7 -bottom-4 w-0.5 -translate-x-1/2",
                          selesaiLangkah ? "bg-brand" : "bg-border",
                        )}
                      />
                    )}
                    <span
                      className={cn(
                        "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                        selesaiLangkah
                          ? "bg-brand text-fg-inverse"
                          : aktifLangkah
                            ? "bg-brand text-fg-inverse"
                            : "border border-border bg-card text-fg-muted",
                      )}
                    >
                      {selesaiLangkah ? <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> : s.no}
                    </span>
                    <div className="min-w-0 pb-0.5">
                      <div className="flex items-center gap-2">
                        <p className={cn("text-[14px] font-semibold", tahap >= s.no ? "text-fg" : "text-fg-muted")}>
                          {s.judul}
                        </p>
                        {aktifLangkah && <Badge tone="info">Sekarang</Badge>}
                      </div>
                      <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">{s.ket}</p>
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="mt-4 rounded-control bg-subtle px-3.5 py-2.5 text-[12px] leading-relaxed text-fg-muted-strong">
              OPD tidak dapat menandai Selesai sendiri. Foto bukti hanya bisa diambil lewat ADUHAI di HP.
            </div>
          </section>

          {/* Kartu Petugas lapangan (Desktop D03) */}
          {d.petugas && (
            <section className="hidden rounded-card border border-border bg-card p-5 shadow-card lg:block">
              <h3 className="text-[15.5px] font-bold text-fg">Petugas lapangan</h3>
              <div className="mt-3 flex items-center gap-3">
                <AvatarInisial nama={d.petugas.nama} ukuran="md" />
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold text-fg">{d.petugas.nama}</p>
                  <p className="truncate text-[12.5px] text-fg-muted">
                    {tugasAktifPetugas} tugas aktif
                    {wilayahPetugas ? ` · wilayah ${wilayahPetugas}` : ""}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Kartu Unggah bukti lewat HP (Desktop D03) */}
          <div className="hidden lg:block">
            <KartuUnggahLewatHp varian="detail" />
          </div>

          {/* Kartu Riwayat aduan */}
          <section className="rounded-card border border-border bg-card p-4 shadow-card lg:p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15.5px] font-bold text-fg">Riwayat aduan</h3>
              {riwayatTerbaru.length > 4 && (
                <button
                  type="button"
                  onClick={() => setSemuaRiwayat((v) => !v)}
                  className="cursor-pointer text-[12.5px] font-semibold text-brand hover:underline"
                >
                  {semuaRiwayat ? "Ringkas" : "Lihat semua →"}
                </button>
              )}
            </div>

            <ol className="mt-4">
              {riwayatTampil.map((r, i) => {
                const st = getTampilanStatus(r.ke);
                const peran = r.olehRole ? r.olehRole.charAt(0).toUpperCase() + r.olehRole.slice(1) : "Sistem";
                const terkini = i === 0;
                const selesai = r.ke === "selesai";
                const terakhir = i === riwayatTampil.length - 1;
                return (
                  <li key={`${r.ke}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
                    {!terakhir && (
                      <span aria-hidden="true" className="absolute left-[11px] top-7 bottom-0 w-0.5 rounded-full bg-border" />
                    )}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                        terkini
                          ? "bg-brand text-fg-inverse ring-4 ring-selection-bg"
                          : "bg-brand/85 text-fg-inverse",
                      )}
                    >
                      {terkini && !selesai ? (
                        <span className="h-2 w-2 rounded-full bg-fg-inverse" />
                      ) : (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className={cn("text-[13.5px] font-semibold", terkini ? "text-fg" : "text-fg-muted-strong")}>{st.label}</p>
                        {terkini && (
                          <span className="rounded-badge bg-selection-bg px-1.5 py-px text-[10.5px] font-semibold text-brand">Terkini</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12px] text-fg-muted">
                        {peran} · {formatTanggalJamWib(r.dibuatPada)}
                      </p>
                      {r.catatan && (
                        <p className="mt-1.5 rounded-control border border-border bg-subtle px-2.5 py-1.5 text-[12.5px] leading-relaxed text-fg-muted-strong">
                          {r.catatan}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Kartu Kendala (daftar kendala yang pernah dikirim + tombol "Ada kendala?" di HP sesuai M03) */}
          {(bisaLaporKendala || d.kendala.length > 0) && (
            <section className="rounded-card border border-border bg-card p-4 shadow-card lg:p-5">
              <h3 className="text-[15px] font-bold text-fg">
                {d.kendala.length > 0 ? `Kendala lapangan (${d.kendala.length})` : "Ada kendala?"}
              </h3>

              {d.kendala.length > 0 && (
                <ul className="mt-3 space-y-2.5">
                  {d.kendala.map((k) => (
                    <li key={k.id} className="rounded-control border border-border bg-subtle/50 p-3 text-[12.5px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-fg">{LABEL_ALASAN_KENDALA[k.alasan]}</span>
                        <Badge tone={k.status === "ditindaklanjuti" ? "sukses" : "menunggu"}>
                          {k.status === "ditindaklanjuti" ? "Ditindaklanjuti OPD" : "Menunggu OPD"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-fg-muted-strong">“{k.catatan}”</p>
                      <p className="mt-1 text-[11.5px] text-fg-muted">
                        {formatTanggalJamWib(k.dibuatPada)}
                        {k.usulanHari ? ` · Usulan +${k.usulanHari} hari` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              {bisaLaporKendala && (
                <button
                  type="button"
                  onClick={() => setBukaKendala(true)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 text-[13.5px] font-semibold text-brand hover:underline",
                    d.kendala.length > 0 ? "mt-3" : "mt-2",
                  )}
                >
                  <Clock className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  Laporkan kendala ke operator
                </button>
              )}
            </section>
          )}
        </div>
      </div>

      {/* ═══════════════════ BAR AKSI BAWAH MENEMPEL DI HP (M03) ═══════════════════ */}
      {bisaAmbilBukti && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-4 pb-[calc(0.875rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-sm lg:hidden">
          <div className="mx-auto flex max-w-lg items-center gap-2.5">
            {belumDimulai ? (
              <button
                type="button"
                disabled={sedangMulai}
                onClick={tanganiMulaiKerjakan}
                className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-brand px-4 text-[15px] font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand/92 active:scale-[0.99] disabled:opacity-60"
              >
                <Play className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                {sedangMulai ? "Mencatat…" : "Mulai Kerjakan"}
              </button>
            ) : (
              <Link
                href={`/petugas/bukti/${d.id}`}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[10px] bg-brand px-4 text-[15px] font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand/92 active:scale-[0.99]"
              >
                <Camera className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                {d.status === "foto_ulang" ? "Foto Ulang Bukti" : "Ambil Foto Bukti"}
              </Link>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════ MODAL / SHEET M19: LAPORAN PENDUKUNG ═══════════════════ */}
      <ModalLaporanPendukung
        indeks={indeksPendukung}
        kodeAduan={d.kode}
        daftar={d.laporanPendukung}
        semuaLaporan={d.laporan}
        onUbahIndeks={setIndeksPendukung}
      />

      {/* ═══════════════════ MODAL / SHEET M20: LAPORKAN KENDALA ═══════════════════ */}
      <ResponsiveDialog
        terbuka={bukaKendala}
        onTutup={() => setBukaKendala(false)}
        judul="Laporkan kendala"
        deskripsi={`${judulJenis}, ${d.kode}. Operator ${d.opd?.singkatan ?? "OPD"} akan menerima laporan Anda.`}
      >
        <FormLaporkanKendala
          key={bukaKendala ? d.id : "tutup"}
          aduanId={d.id}
          singkatanOpd={d.opd?.singkatan ?? "OPD"}
          onBatal={() => setBukaKendala(false)}
          onBerhasil={() => {
            setBukaKendala(false);
            tampilkanToast({ jenis: "sukses", pesan: "Kendala berhasil dikirim ke Operator OPD." });
            router.refresh();
          }}
        />
      </ResponsiveDialog>
    </div>
  );
}

function KartuBuktiTerakhir({
  bukti,
  fotoSebelumUrl,
}: {
  bukti: DetailTugasPetugas["riwayatBukti"][number];
  fotoSebelumUrl: string | null;
}) {
  const { cek, ai } = ekstrakHasilCekBukti(bukti.hasilCek);
  const galeriBukti = React.useMemo<FotoGaleri[]>(() => {
    const daftar: FotoGaleri[] = [];
    if (fotoSebelumUrl) daftar.push({ src: fotoSebelumUrl, label: "Foto sebelum" });
    if (bukti.fotoUrl) daftar.push({ src: bukti.fotoUrl, label: "Foto sesudah (kamera Anda)" });
    return daftar;
  }, [fotoSebelumUrl, bukti.fotoUrl]);
  return (
    <section className="rounded-card border border-border bg-card p-4 shadow-card lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15.5px] font-bold text-fg">Bukti perbaikan terakhir</h3>
        <Badge tone={bukti.keputusan === "lolos" ? "info" : "netral"}>
          {bukti.keputusan === "lolos"
            ? "Lolos"
            : bukti.keputusan === "gagal"
              ? "Perlu foto ulang"
              : bukti.keputusan === "perlu_tinjau"
                ? "Ditinjau admin"
                : "Menunggu AI"}
        </Badge>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <p className="mb-1 text-[11.5px] font-semibold text-fg-muted">Sebelum</p>
          <div className="aspect-[4/3] overflow-hidden rounded-[10px] border border-border bg-subtle">
            {fotoSebelumUrl ? (
              <TombolFotoZoom
                foto={galeriBukti}
                indeksAwal={0}
                ariaLabel="Perbesar foto sebelum"
                className="block h-full w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fotoSebelumUrl} alt="Foto sebelum" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
              </TombolFotoZoom>
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] text-fg-muted">Tanpa foto</div>
            )}
          </div>
        </div>
        <div>
          <p className="mb-1 text-[11.5px] font-semibold text-fg-muted">Sesudah (kamera Anda)</p>
          <div className="aspect-[4/3] overflow-hidden rounded-[10px] border border-border bg-subtle">
            {bukti.fotoUrl ? (
              <TombolFotoZoom
                foto={galeriBukti}
                indeksAwal={fotoSebelumUrl ? 1 : 0}
                ariaLabel="Perbesar foto sesudah perbaikan"
                className="block h-full w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={bukti.fotoUrl} alt="Foto bukti perbaikan" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
              </TombolFotoZoom>
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] text-fg-muted">Tanpa foto</div>
            )}
          </div>
        </div>
      </div>

      {bukti.catatan && (
        <p className="mt-3 text-[13px] text-fg-muted-strong">
          <span className="font-medium text-fg-muted">Catatan Anda: </span>“{bukti.catatan}”
        </p>
      )}

      {(cek.length > 0 || ai) && (
        <DaftarCek
          className="mt-3.5 rounded-[10px] border border-border px-3.5"
          item={[
            ...cek.map((c) => ({
              kunci: c.kode,
              sumber: "Sistem" as const,
              judul: c.pesan,
              status: c.lolos ? ("lolos" as const) : ("gagal" as const),
            })),
            ...(ai
              ? [
                  {
                    kunci: "ai",
                    sumber: "AI" as const,
                    judul: ai.indikasiEditan
                      ? "Foto terindikasi tidak asli"
                      : ai.perbaikanTerlihat
                        ? "Perbaikan terlihat"
                        : "Perbaikan belum terlihat jelas",
                    keterangan: ai.catatan,
                    status: statusCekAi(ai),
                  },
                ]
              : []),
          ]}
        />
      )}

      <p className="mt-2.5 text-[11.5px] text-fg-muted">
        AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto.
      </p>
    </section>
  );
}

/* ── Modal M19: Laporan Pendukung ── */
function ModalLaporanPendukung({
  indeks,
  kodeAduan,
  daftar,
  semuaLaporan,
  onUbahIndeks,
}: {
  indeks: number | null;
  kodeAduan: string;
  daftar: DetailTugasPetugas["laporanPendukung"];
  semuaLaporan: DetailTugasPetugas["laporan"];
  onUbahIndeks: (i: number | null) => void;
}) {
  const item = indeks !== null ? daftar[indeks] ?? null : null;
  const lapPenuh = item ? semuaLaporan.find((l) => l.kode === item.kode) : null;
  const ai = ekstrakHasilAiLaporan(lapPenuh?.hasilAi);

  return (
    <ResponsiveDialog
      terbuka={item !== null}
      onTutup={() => onUbahIndeks(null)}
      judul="Laporan pendukung"
      deskripsi={`Untuk tugas ${kodeAduan}`}
    >
      {item && indeks !== null && (
        <div className="space-y-4">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[12px] border border-border bg-subtle">
            {item.fotoUrl ? (
              <TombolFotoZoom
                foto={[{ src: item.fotoUrl, label: `Foto laporan pendukung ${item.kode}` }]}
                ariaLabel={`Perbesar foto ${item.kode}`}
                className="block h-full w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.fotoUrl} alt={`Foto ${item.kode}`} className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
              </TombolFotoZoom>
            ) : (
              <div className="flex h-full items-center justify-center text-[13px] text-fg-muted">
                Tidak ada foto pada laporan pendukung ini
              </div>
            )}
            <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/65 px-2.5 py-1 text-[11.5px] font-medium text-white">
              Foto warga · {formatTanggalJamWib(item.dibuatPada)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <p className="text-[17px] font-bold text-fg tabular-nums">{item.kode}</p>
            <span className="rounded-full bg-status-info-bg px-2.5 py-0.5 text-[12px] font-semibold text-status-info-fg">
              Laporan pendukung
            </span>
          </div>

          {item.deskripsi && (
            <blockquote className="rounded-[10px] border-l-4 border-brand bg-subtle/70 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-fg">
              “{item.deskripsi}”
            </blockquote>
          )}

          <dl className="divide-y divide-border rounded-[12px] border border-border px-3.5 text-[13px]">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-fg-muted">Pelapor</dt>
              <dd className="font-semibold text-fg">Warga (identitas disamarkan)</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-fg-muted">Dilaporkan</dt>
              <dd className="font-semibold text-fg">{formatTanggalJamWib(item.dibuatPada)}, lewat web</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-fg-muted">Jarak</dt>
              <dd className="font-semibold text-fg">{Math.round(item.jarakDariUtamaM)} m dari titik utama</dd>
            </div>
            {ai.jenisKerusakan && (
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-fg-muted">Jenis kerusakan</dt>
                <dd className="font-semibold text-fg">
                  {ai.jenisKerusakan}
                  {ai.keparahan ? `, keparahan ${ai.keparahan} dari 5` : ""}
                </dd>
              </div>
            )}
          </dl>

          {/* Ilustrasi radius jarak 20 m sesuai M19 */}
          <div className="relative flex h-28 items-center justify-center overflow-hidden rounded-[12px] border border-border bg-brand-soft">
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-dashed border-brand/55 bg-brand/10">
              <span className="h-3 w-3 rounded-full bg-status-bahaya-fg ring-2 ring-white" />
              <span className="absolute -bottom-1 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-status-bahaya-fg shadow-2xs">
                Titik utama
              </span>
              <span className="absolute right-1 top-4 h-3 w-3 rounded-full bg-brand ring-2 ring-white" />
              <span className="absolute -right-14 -top-1 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-brand shadow-2xs">
                Pendukung ini, {Math.round(item.jarakDariUtamaM)} m
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-[10px] bg-attention-bg px-3.5 py-2.5 text-[12.5px] leading-relaxed text-attention-fg">
            <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <p>
              Pastikan titik ini ikut diperbaiki dan terlihat di foto bukti. Pelapor ini juga akan menilai hasilnya.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={indeks <= 0}
              onClick={() => onUbahIndeks(indeks - 1)}
              className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-control border border-border bg-card px-3.5 text-[13.5px] font-semibold text-fg hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Sebelumnya
            </button>
            <span className="text-[12.5px] font-medium text-fg-muted tabular-nums">
              {indeks + 1} dari {daftar.length}
            </span>
            <button
              type="button"
              disabled={indeks >= daftar.length - 1}
              onClick={() => onUbahIndeks(indeks + 1)}
              className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-control bg-brand px-3.5 text-[13.5px] font-semibold text-fg-inverse hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              Berikutnya
              <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </ResponsiveDialog>
  );
}

/* ── Form M20: Laporkan Kendala ke Operator ── */
const OPSI_ALASAN: Array<{
  nilai: DetailTugasPetugas["kendala"][number]["alasan"];
  label: string;
}> = [
  { nilai: "menunggu_material", label: "Menunggu material atau alat" },
  { nilai: "cuaca", label: "Cuaca tidak memungkinkan" },
  { nilai: "koordinasi_dinas", label: "Butuh koordinasi dinas lain" },
  { nilai: "lainnya", label: "Lainnya" },
];

function FormLaporkanKendala({
  aduanId,
  singkatanOpd,
  onBatal,
  onBerhasil,
}: {
  aduanId: string;
  singkatanOpd: string;
  onBatal: () => void;
  onBerhasil: () => void;
}) {
  const [usulanHari, setUsulanHari] = React.useState<number | null>(null);
  const [alasan, setAlasan] = React.useState<DetailTugasPetugas["kendala"][number]["alasan"]>("menunggu_material");
  const [catatan, setCatatan] = React.useState("");
  const [foto, setFoto] = React.useState<File | null>(null);
  const [galat, setGalat] = React.useState<string | null>(null);
  const [sedangKirim, startKirim] = React.useTransition();

  function kirim(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    if (catatan.trim().length < 5) {
      setGalat("Jelaskan kendala di lapangan minimal 5 karakter.");
      return;
    }
    startKirim(async () => {
      const fd = new FormData();
      fd.set("aduanId", aduanId);
      fd.set("alasan", alasan);
      fd.set("catatan", catatan.trim());
      if (usulanHari !== null) fd.set("usulanHari", String(usulanHari));
      if (foto) fd.set("foto", foto);
      const h = await laporkanKendalaAksi(fd);
      if (!h.ok) {
        setGalat(h.pesan);
        return;
      }
      onBerhasil();
    });
  }

  return (
    <form onSubmit={kirim} className="space-y-4">
      <div>
        <p className="text-[13px] font-semibold text-fg">Usulan tambahan waktu (opsional)</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {[1, 3, 7].map((h) => {
            const aktif = usulanHari === h;
            return (
              <button
                key={h}
                type="button"
                onClick={() => setUsulanHari(aktif ? null : h)}
                className={cn(
                  "h-10 cursor-pointer rounded-control border text-[13.5px] font-semibold transition-colors",
                  aktif
                    ? "border-brand bg-brand text-fg-inverse"
                    : "border-border bg-card text-fg hover:border-border-control hover:bg-subtle",
                )}
              >
                +{h} hari
              </button>
            );
          })}
        </div>
      </div>

      <fieldset>
        <legend className="text-[13px] font-semibold text-fg">Alasan</legend>
        <div className="mt-2 space-y-2">
          {OPSI_ALASAN.map((op) => {
            const dipilih = alasan === op.nilai;
            return (
              <label
                key={op.nilai}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-[10px] border px-3.5 py-3 text-[14px] font-medium transition-colors",
                  dipilih ? "border-brand bg-selection-bg/60 text-fg" : "border-border bg-card text-fg hover:bg-subtle/60",
                )}
              >
                <input
                  type="radio"
                  name="alasan-kendala"
                  value={op.nilai}
                  checked={dipilih}
                  onChange={() => setAlasan(op.nilai)}
                  className="h-4 w-4 accent-[#0F2C59]"
                />
                <span>{op.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="catatan-kendala-petugas" className="sr-only">
          Rincian kendala lapangan
        </label>
        <textarea
          id="catatan-kendala-petugas"
          rows={3}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Contoh: Aspal hotmix baru dikirim dari AMP hari Jumat."
          className="w-full rounded-[10px] border border-border-control bg-card p-3 text-[16px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 lg:text-[14px]"
        />
      </div>

      {/* Foto kondisi hanya diizinkan oleh server saat dikirim dari HP */}
      <div className="lg:hidden">
        <label className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-dashed border-border bg-card px-3.5 py-2.5 text-[13.5px] font-semibold text-fg hover:bg-subtle">
          <Camera className="h-4 w-4 text-brand" strokeWidth={2} aria-hidden="true" />
          <span className="truncate">{foto ? foto.name : "Tambah foto kondisi (opsional)"}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </label>
      </div>

      <div className="flex items-start gap-2.5 rounded-[10px] bg-selection-bg px-3.5 py-2.5 text-[12.5px] leading-relaxed text-brand">
        <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        <p>
          Dikirim ke Operator {singkatanOpd}. Bila perlu, operator yang mengajukan perpanjangan ke admin.
        </p>
      </div>

      {galat && (
        <p role="alert" className="rounded-control bg-status-bahaya-bg px-3 py-2 text-[13px] font-medium text-status-bahaya-fg">
          {galat}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={onBatal}
          disabled={sedangKirim}
          className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[10px] border border-border bg-card px-4 text-[14px] font-semibold text-fg hover:bg-subtle disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={sedangKirim}
          className="inline-flex h-11 cursor-pointer items-center justify-center rounded-[10px] bg-brand px-4 text-[14px] font-semibold text-fg-inverse hover:bg-brand/92 disabled:opacity-60"
        >
          {sedangKirim ? "Mengirim…" : "Kirim ke operator"}
        </button>
      </div>
    </form>
  );
}
