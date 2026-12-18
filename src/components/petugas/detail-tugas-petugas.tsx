"use client";

import { BadgeLaporanUlang } from "@/components/ui/badge-laporan-ulang";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Check,
  Clock,
  Info,
  MoreHorizontal,
  Play,
  Users,
} from "lucide-react";
import { laporkanKendalaAksi, mulaiKerjakanAksi } from "@/app/petugas/actions";
import { formatJenisKerusakan } from "@/components/opd/halaman-opd";
import { ResponsiveDialog, TombolFotoZoom, useToast, type FotoGaleri } from "@/components/ui";
import { bacaUtama } from "@/components/aduan/internal";
import { TataDetail, URUT } from "@/components/aduan/kartu-detail";
import {
  KartuCekBukti,
  KartuInstruksi,
  KartuKendala,
  KartuLaporanInternal,
  KartuLokasiInternal,
  KartuPendukungInternal,
  KartuProgres,
  KartuRincianInternal,
  KartuRiwayatInternal,
  langkahPenyelesaian,
  type TahapProgres,
} from "@/components/aduan/kartu-internal";
import { buktiDisahkanAdmin } from "@/domain/status";
import { cn } from "@/lib/cn";
import type { HasilBukti } from "@/server/ai/bandingkan-bukti";
import type { CekBukti } from "@/server/bukti/periksa";
import type { DetailTugasPetugas, LabelTugas } from "@/server/dal/petugas";
import { rapikanJenisPetugas } from "./jenis-label";
import {
  AppBarHp,
  BadgeStatusPetugas,
  KartuUnggahLewatHp,
  PilPrioritasPetugas,
  TeksSisaHariPetugas,
  formatTanggalSingkat,
  gabungAlamatKecamatan,
} from "./halaman-petugas";

const ASAL_KEMBALI: Record<string, { href: string; label: string }> = {
  beranda: { href: "/petugas", label: "Beranda" },
  tugas: { href: "/petugas/tugas", label: "Tugas Saya" },
  "tindak-lanjut": { href: "/petugas/tindak-lanjut", label: "Perlu Tindak Lanjut" },
  peta: { href: "/petugas/peta", label: "Peta Tugas" },
  riwayat: { href: "/petugas/riwayat", label: "Riwayat Pekerjaan" },
};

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
}: {
  detail: DetailTugasPetugas;
  dari?: string;
  radiusBuktiM: number;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [sedangMulai, startMulai] = React.useTransition();
  const [bukaKendala, setBukaKendala] = React.useState(false);
  const [menuAksiHp, setMenuAksiHp] = React.useState(false);

  const asal = (dari && ASAL_KEMBALI[dari]) || ASAL_KEMBALI.tugas;
  const utama = bacaUtama(d);
  const judulJenis = formatJenisKerusakan(rapikanJenisPetugas(utama.jenis), d.kategori.nama);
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

  const tahap: TahapProgres = d.progres.langkah === "selesai" ? 4 : d.progres.langkah === "diperiksa" ? 3 : 2;

  const buktiTerbaru = d.riwayatBukti[0];
  const bukti = buktiTerbaru ? { ...buktiTerbaru, ...ekstrakHasilCekBukti(buktiTerbaru.hasilCek) } : null;
  const galeriTugas: FotoGaleri[] = utama.fotoUrl ? [{ src: utama.fotoUrl, label: `Foto laporan ${d.kode}` }] : [];
  const catatanFotoUlang =
    d.status === "foto_ulang"
      ? [...d.riwayat].reverse().find((r) => r.ke === "foto_ulang")?.catatan ?? "Foto bukti perlu diambil ulang dari sudut yang jelas."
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

  const langkahDaftar = langkahPenyelesaian({
    d,
    tahap,
    belumMulai: belumDimulai,
    sisaHari: d.progres.sisaHari,
    radiusBuktiM,
    buktiPada: bukti?.diambilPada ?? null,
    sudutPetugas: true,
  });

  const ringkasanProgresHp =
    d.progres.langkah === "selesai"
      ? d.status === "selesai_terverifikasi"
        ? "Foto bukti sudah disetujui. Aduan selesai dan terverifikasi."
        : "Foto bukti sudah disetujui. Pelapor dapat menilai hasilnya dalam 14 hari."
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

  // Tanpa bukti dan pendukung kolom kiri pendek: timeline pindah ke kiri supaya kedua kolom seimbang.
  const riwayatDiKiri = !bukti && d.laporanPendukung.length === 0;
  const riwayat = (
    <KartuRiwayatInternal d={d} peran="petugas" kelasTimeline={URUT.timeline} kelasLain={URUT.lain} />
  );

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
        {!bukti && (
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[16px] border border-border bg-subtle">
            {utama.fotoUrl ? (
              <TombolFotoZoom
                foto={galeriTugas}
                indeksAwal={0}
                ariaLabel={`Perbesar foto laporan ${d.kode}`}
                className="block h-full w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={utama.fotoUrl}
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
        )}

        <div>
          <h2 className="text-[22px] font-bold leading-tight text-fg">{judulJenis}</h2>
          <p className="mt-1 text-[13.5px] text-fg-muted">{lokasiTeks || d.kode}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <PilPrioritasPetugas skor={d.skorPrioritas} />
            <BadgeStatusPetugas status={d.status} label={labelTugas} />
            {d.aduanAsal && <BadgeLaporanUlang kodeAsal={d.aduanAsal.kode} />}
            {tahap < 4 && (
              <span className="inline-flex items-center rounded-full bg-subtle px-2.5 py-0.5">
                <TeksSisaHariPetugas sisaHari={d.progres.sisaHari} />
              </span>
            )}
          </div>
        </div>

        {/* Banner catatan Foto Ulang dari Admin */}
        {catatanFotoUlang && (
          <div className="rounded-card border border-attention-border bg-attention-bg px-4 py-3 text-[13px] text-attention-fg">
            <p className="font-semibold">Admin meminta foto ulang</p>
            <p className="mt-0.5 leading-relaxed">“{catatanFotoUlang}”</p>
          </div>
        )}

        {/* Stepper horizontal HP sesuai M03 */}
        <div className="rounded-card border border-border bg-card p-4 shadow-card">
          <h3 className="text-[15px] font-bold text-fg">Progres penyelesaian</h3>
          <ol className="mt-3.5 grid grid-cols-4 gap-1 text-center">
            {langkahDaftar.map((s, idx) => {
              const selesaiLangkah = tahap > s.no || tahap === 4;
              const aktifLangkah = !selesaiLangkah && tahap === s.no;
              return (
                <li key={s.no} className="relative flex flex-col items-center">
                  {idx < langkahDaftar.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute left-1/2 top-3.5 h-0.5 w-full",
                        selesaiLangkah ? "bg-status-sukses-fg" : "bg-border",
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      "relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-bold",
                      selesaiLangkah
                        ? "bg-status-sukses-fg text-fg-inverse"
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

      <div className="mt-4 space-y-5 px-4 lg:mt-0 lg:px-0">
        {catatanFotoUlang && (
          <div className="hidden rounded-card border border-attention-border bg-attention-bg px-5 py-3.5 text-[13.5px] text-attention-fg lg:block">
            <p className="font-semibold">Admin meminta foto ulang</p>
            <p className="mt-0.5">“{catatanFotoUlang}”</p>
          </div>
        )}
        <TataDetail
          kiri={
            <>
              {/* Di HP foto laporan sudah tampil di hero; kartu foto baru muncul saat ada pasangan sebelum–sesudah. */}
              <KartuLaporanInternal d={d} bukti={bukti} kelasFoto={bukti ? undefined : "hidden lg:block"} />
              {d.instruksiAdmin && (
                <KartuInstruksi className={URUT.aksi} catatan={d.instruksiAdmin.catatan} pada={d.instruksiAdmin.pada} />
              )}
              <KartuPendukungInternal
                className={URUT.lain}
                d={d}
                urlInduk={`/petugas/aduan/${d.id}`}
                ket="Warga lain melaporkan kerusakan yang sama. Periksa fotonya agar tidak ada titik yang terlewat."
              />
              <KartuLokasiInternal
                className={URUT.aksi}
                d={d}
                radiusM={radiusBuktiM}
                labelRadius={`Radius lokasi cocok ${radiusBuktiM} m`}
                ket={`foto bukti harus ≤ ${radiusBuktiM} m dari titik ini`}
              />
              {bukti && <KartuCekBukti className={URUT.lain} bukti={bukti} disahkanAdmin={buktiDisahkanAdmin(d.riwayat)} />}
              {riwayatDiKiri && riwayat}
            </>
          }
          kanan={
            <>
              <KartuProgres
                className="hidden lg:block"
                tahap={tahap}
                langkah={langkahDaftar}
                kanan={
                  belumDimulai && (
                    <button
                      type="button"
                      disabled={sedangMulai}
                      onClick={tanganiMulaiKerjakan}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control bg-brand px-3 text-[12.5px] font-semibold text-fg-inverse hover:bg-brand/90 disabled:opacity-60"
                    >
                      <Play className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      {sedangMulai ? "Mencatat…" : "Mulai kerjakan"}
                    </button>
                  )
                }
              />
              {bisaAmbilBukti && (
                <div className="hidden lg:block">
                  <KartuUnggahLewatHp varian="detail" />
                </div>
              )}
              <KartuRincianInternal
                className={URUT.rincianAduan}
                d={d}
                status={<BadgeStatusPetugas status={d.status} label={labelTugas} />}
                sisaHari={d.progres.sisaHari}
              />
              <KartuKendala
                className={URUT.aksi}
                item={d.kendala}
                kaki={
                  bisaLaporKendala && (
                    <button
                      type="button"
                      onClick={() => setBukaKendala(true)}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[13.5px] font-semibold text-brand hover:underline"
                    >
                      <Clock className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                      Laporkan kendala ke operator
                    </button>
                  )
                }
              />
              {!riwayatDiKiri && riwayat}
            </>
          }
        />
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
