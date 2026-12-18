"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  History,
  ListChecks,
  MapPin,
  MessageSquareText,
  MinusCircle,
  Navigation,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TimelineAduan, type PeranTimeline } from "@/components/ui/timeline-aduan";
import { cn } from "@/lib/cn";
import type { HasilBukti } from "@/server/ai/bandingkan-bukti";
import type { CekBukti } from "@/server/bukti/periksa";
import {
  alamatLengkap,
  bacaUtama,
  kodePendukungInternal,
  sumberPendukungInternal,
  timelineInternal,
  type DetailInternal,
} from "./internal";
import { itemPendukungAduan } from "./item-pendukung";
import {
  KartuDetail,
  KartuFotoAduan,
  KartuLaporanTerkait,
  KartuPendukung,
  KartuPenilaian,
  KartuRincianAduan,
  KartuRincianLaporan,
  waktuWib,
} from "./kartu-detail";

/*
 * Kartu detail aduan untuk peran internal (admin, OPD, petugas). Isinya satu sumber; perbedaan peran hanya lewat prop.
 */

const PetaTitik = dynamic(() => import("@/components/admin/peta-titik").then((m) => m.PetaTitik), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-card bg-subtle" />,
});

const TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
const tanggal = (iso: string) => TGL.format(new Date(`${iso}T00:00:00+07:00`));
const sudahFinal = (s: DetailInternal["status"]) => ["selesai", "selesai_terverifikasi", "ditolak"].includes(s);
const pudar = (teks: string) => <span className="font-medium text-fg-muted">{teks}</span>;

type BuktiInternal = {
  fotoUrl: string | null;
  diambilPada: Date | string;
  jarakM: number | null;
  akurasiM?: number | null;
  catatan: string | null;
  keputusan: string | null;
  cek: CekBukti[];
  ai: HasilBukti | null;
};

/** Bukti disahkan walau ada pemeriksaan yang tidak lolos: keputusan itu dari admin, bukan dari sistem. */
const disahkanAdmin = (b: BuktiInternal) =>
  b.keputusan === "lolos" &&
  (b.cek.some((c) => !c.lolos) || Boolean(b.ai && (b.ai.indikasiEditan || !b.ai.perbaikanTerlihat)));

/** Foto sebelum–sesudah dan isi laporan utama. */
export function KartuLaporanInternal({
  d,
  bukti,
  kelasFoto,
}: {
  d: DetailInternal;
  bukti: BuktiInternal | null;
  kelasFoto?: string;
}) {
  const u = bacaUtama(d);
  return (
    <>
      <KartuFotoAduan
        className={kelasFoto}
        sebelum={{
          url: u.fotoUrl,
          ket: u.fotoDariAsal
            ? `Foto aduan asal ${u.fotoDariAsal} · laporan ulang tanpa foto baru`
            : `Dilaporkan ${waktuWib(u.dibuatPada)}`,
        }}
        sesudah={
          bukti && {
            url: bukti.fotoUrl,
            ket: [
              `Diambil ${waktuWib(bukti.diambilPada)}`,
              bukti.jarakM != null && `${Math.round(bukti.jarakM)} m dari titik aduan`,
              bukti.akurasiM != null && `GPS ±${Math.round(bukti.akurasiM)} m`,
            ]
              .filter(Boolean)
              .join(" · "),
          }
        }
        lolos={bukti?.keputusan === "lolos"}
        labelLolos={bukti && disahkanAdmin(bukti) ? "Bukti disahkan admin" : undefined}
        catatan={bukti?.catatan ? `Catatan petugas: “${bukti.catatan}”` : undefined}
      />
      <KartuRincianLaporan
        kategori={d.kategori.nama}
        jenis={u.jenis}
        keparahan={d.keparahan}
        deskripsi={u.deskripsi}
        dariAi={u.dariAi}
        fotoRelevan={u.fotoRelevan}
      />
    </>
  );
}

export function KartuPendukungInternal({
  d,
  urlInduk,
  ket,
  className,
}: {
  d: DetailInternal;
  /** URL detail aduan untuk peran ini; halaman pendukung ada di bawahnya. */
  urlInduk: string;
  ket: string;
  className?: string;
}) {
  return (
    <KartuPendukung
      className={className}
      ket={ket}
      item={itemPendukungAduan(sumberPendukungInternal(d), urlInduk, kodePendukungInternal(d))}
    />
  );
}

/** Tabel data pokok aduan. */
export function KartuRincianInternal({
  d,
  status,
  sisaHari,
  className,
}: {
  d: DetailInternal;
  status: React.ReactNode;
  /** Sisa hari ke target; null bila jam batas waktu berhenti atau aduan sudah final. */
  sisaHari: number | null;
  className?: string;
}) {
  const jenis = bacaUtama(d).jenis;
  const pendukung = d.laporan.length - 1;
  return (
    <KartuRincianAduan
      className={className}
      kode={d.kode}
      status={status}
      skor={d.skorPrioritas}
      faktorSkor={d.faktorSkor}
      baris={[
        { label: "Kategori", isi: d.kategori.nama },
        jenis ? { label: "Jenis kerusakan", isi: jenis } : null,
        {
          label: "Dinas penanggung jawab",
          isi: d.opd?.nama ?? pudar(d.status === "ditolak" ? "Tidak diteruskan" : "Belum didisposisikan"),
        },
        { label: "Petugas", isi: d.petugas?.nama ?? pudar("Belum ditugaskan") },
        {
          label: "Target selesai",
          isi: d.targetSelesai ? (
            <>
              {tanggal(d.targetSelesai)}
              {sisaHari !== null && !sudahFinal(d.status) && (
                <span
                  className={cn(
                    "block text-[12.5px] font-semibold",
                    sisaHari < 0 ? "text-status-bahaya-fg" : sisaHari <= 2 ? "text-status-menunggu-fg" : "text-fg-muted",
                  )}
                >
                  {sisaHari < 0 ? `Lewat ${-sisaHari} hari` : sisaHari === 0 ? "Jatuh tempo hari ini" : `Sisa ${sisaHari} hari`}
                </span>
              )}
            </>
          ) : (
            pudar("Belum ditentukan")
          ),
        },
        {
          label: "Fasilitas terdekat",
          isi: d.lokasiPenting ? (
            <>
              {d.lokasiPenting.nama} {pudar(`(${Math.round(d.lokasiPenting.jarakM)} m)`)}
            </>
          ) : (
            pudar("Tidak ada di sekitar lokasi")
          ),
        },
        { label: "Kecamatan", isi: d.kecamatanNama ?? pudar("Belum terisi") },
        { label: "Laporan", isi: pendukung > 0 ? `1 utama + ${pendukung} pendukung` : "1 utama" },
        { label: "Pelapor", isi: pudar("Identitas disamarkan") },
        { label: "Dilaporkan", isi: <span className="tabular-nums">{waktuWib(d.dibuatPada)}</span> },
      ]}
    />
  );
}

/** Peta titik aduan, pendukung, dan (bila ada) titik petugas memotret bukti. */
export function KartuLokasiInternal({
  d,
  radiusM,
  labelRadius,
  titikPetugas,
  ket,
  className,
}: {
  d: DetailInternal;
  radiusM?: number;
  labelRadius?: string;
  titikPetugas?: { lat: number; lng: number; akurasiM?: number | null } | null;
  ket?: string;
  className?: string;
}) {
  return (
    <KartuDetail
      ikon={MapPin}
      judul="Lokasi"
      className={className}
      kanan={
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${d.titik.lat},${d.titik.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center gap-1.5 rounded-control border border-border bg-card px-3.5 text-[13px] font-semibold text-fg transition-colors hover:bg-subtle sm:h-9"
        >
          <Navigation className="h-3.5 w-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
          Buka Navigasi
        </a>
      }
    >
      <div className="h-[300px]">
        <PetaTitik
          lat={d.titik.lat}
          lng={d.titik.lng}
          radiusM={radiusM}
          labelRadius={labelRadius}
          titikPetugas={titikPetugas}
          titikPendukung={d.laporan
            .filter((l) => l.peran === "pendukung")
            .map((l) => ({ ...l.titik, label: `Laporan pendukung ${l.kode}` }))}
        />
      </div>
      <p className="mt-3 text-sm font-semibold text-fg">{alamatLengkap(d) ?? "Alamat belum terisi"}</p>
      <p className="mt-0.5 text-xs tabular-nums text-fg-muted">
        Koordinat: {d.titik.lat.toFixed(5)}, {d.titik.lng.toFixed(5)}
        {ket && ` · ${ket}`}
      </p>
    </KartuDetail>
  );
}

const JUDUL_CEK: Record<CekBukti["kode"], string> = {
  lokasi: "Lokasi cocok",
  perangkat: "Foto langsung dari kamera",
  akurasi: "Akurasi GPS",
  waktu: "Waktu tercatat server",
};

const NADA_CEK = {
  lolos: { ikon: CheckCircle2, warna: "text-status-sukses-fg", tone: "sukses", label: "Lolos" },
  gagal: { ikon: XCircle, warna: "text-status-bahaya-fg", tone: "bahaya", label: "Gagal" },
  tinjau: { ikon: MinusCircle, warna: "text-status-menunggu-fg", tone: "menunggu", label: "Perlu ditinjau" },
} as const;

function BarisCek({ sumber, judul, ket, nada }: { sumber: "Sistem" | "AI"; judul: string; ket: string; nada: keyof typeof NADA_CEK }) {
  const n = NADA_CEK[nada];
  const Ikon = n.ikon;
  return (
    <li className="flex items-start gap-3 py-3">
      <Ikon className={cn("mt-0.5 h-5 w-5 shrink-0", n.warna)} strokeWidth={2} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] font-medium text-fg">
          <span className="rounded bg-subtle px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted-strong">
            {sumber}
          </span>
          {judul}
        </p>
        <p className="mt-0.5 text-[12.5px] text-fg-muted">{ket}</p>
      </div>
      <Badge tone={n.tone}>{n.label}</Badge>
    </li>
  );
}

/** Hasil pemeriksaan foto bukti: cek sistem dan penilaian AI. */
export function KartuCekBukti({ bukti, className }: { bukti: BuktiInternal; className?: string }) {
  const { ai, cek, keputusan } = bukti;
  return (
    <KartuDetail
      ikon={ShieldCheck}
      judul="Hasil cek bukti"
      className={className}
      kanan={
        keputusan === "lolos" ? (
          <Badge tone="sukses">{disahkanAdmin(bukti) ? "Disahkan admin" : "Lolos pemeriksaan"}</Badge>
        ) : keputusan === "gagal" ? (
          <Badge tone="bahaya">Tidak lolos</Badge>
        ) : keputusan === "perlu_tinjau" ? (
          <Badge tone="menunggu">Ditinjau admin</Badge>
        ) : (
          <Badge tone="menunggu">Sedang diperiksa</Badge>
        )
      }
    >
      {cek.length === 0 && !ai ? (
        <p className="text-[14px] text-fg-muted">Belum ada hasil pemeriksaan.</p>
      ) : (
        <ul className="-mt-2 divide-y divide-border">
          {cek.map((c) => (
            <BarisCek key={c.kode} sumber="Sistem" judul={JUDUL_CEK[c.kode] ?? c.kode} ket={c.pesan} nada={c.lolos ? "lolos" : "gagal"} />
          ))}
          {ai && (
            <BarisCek
              sumber="AI"
              judul={
                ai.indikasiEditan
                  ? "Foto terindikasi tidak asli"
                  : ai.perbaikanTerlihat
                    ? "Perbaikan terlihat"
                    : "Perbaikan belum terlihat jelas"
              }
              ket={`${ai.catatan} · keyakinan ${Math.round(ai.keyakinan * 100)}%`}
              nada={ai.indikasiEditan ? "gagal" : ai.perbaikanTerlihat ? "lolos" : "tinjau"}
            />
          )}
        </ul>
      )}
      <p className="mt-2 border-t border-border pt-3 text-[12.5px] leading-relaxed text-fg-muted">
        AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto. Keaslian dijaga lewat foto langsung dari
        kamera, GPS, dan waktu server.
      </p>
    </KartuDetail>
  );
}

export type TahapProgres = 0 | 1 | 2 | 3 | 4;

/** Empat langkah penyelesaian dengan keterangan sesuai posisi sekarang (OPD & petugas). */
export function langkahPenyelesaian({
  d,
  tahap,
  belumMulai,
  sisaHari,
  radiusBuktiM,
  buktiPada,
  sudutPetugas = false,
}: {
  d: DetailInternal;
  tahap: TahapProgres;
  belumMulai: boolean;
  sisaHari: number | null;
  radiusBuktiM: number;
  buktiPada: Date | string | null;
  /** true: kalimat menyapa petugas ("Anda"). */
  sudutPetugas?: boolean;
}) {
  const terima = [...d.riwayat].reverse().find((r) => r.ke === "dikerjakan" && r.dari === "didisposisikan");
  const penerima = sudutPetugas ? "Anda" : d.petugas?.nama;
  const target = d.targetSelesai
    ? `Target ${tanggal(d.targetSelesai)}${
        sisaHari === null ? "" : sisaHari < 0 ? `, lewat ${-sisaHari} hari` : sisaHari === 0 ? ", jatuh tempo hari ini" : `, sisa ${sisaHari} hari`
      }. `
    : "";
  return [
    {
      no: 1,
      judul: "Diterima",
      ket:
        tahap >= 1
          ? `Diterima Operator ${d.opd?.singkatan ?? "OPD"}${penerima ? ` dan ditugaskan ke ${penerima}` : ""}${terima ? `, ${waktuWib(terima.dibuatPada)}` : ""}.`
          : "Menunggu diterima dan ditugaskan ke petugas lapangan.",
    },
    {
      no: 2,
      judul: tahap === 2 && belumMulai ? (sudutPetugas ? "Siap dikerjakan" : "Menunggu petugas mulai") : "Dikerjakan",
      ket:
        tahap > 2
          ? buktiPada
            ? `Perbaikan dikerjakan; foto bukti dikirim ${waktuWib(buktiPada)}.`
            : "Perbaikan sudah dikerjakan."
          : `${target}${tahap === 0 ? "Petugas memperbaiki kerusakan di lokasi." : belumMulai ? "Berikutnya: mulai pengerjaan di lokasi." : "Berikutnya: ambil foto bukti di lokasi."}`,
    },
    {
      no: 3,
      judul: "Diperiksa",
      ket:
        tahap > 3
          ? "Foto bukti sudah disetujui."
          : tahap === 3
            ? d.status === "perlu_tinjau_bukti"
              ? "Foto bukti sedang ditinjau Admin Kota."
              : "Foto bukti sedang diperiksa sistem dan AI."
            : `Sistem mengecek lokasi (≤ ${radiusBuktiM} m), kamera langsung, dan waktu server; AI menilai hasilnya.`,
    },
    {
      no: 4,
      judul: "Selesai",
      ket:
        d.status === "selesai_terverifikasi"
          ? "Aduan selesai dan terverifikasi."
          : d.status === "selesai"
            ? "Aduan selesai. Warga dapat menilai hasilnya dalam 14 hari."
            : "Keluar otomatis setelah bukti lolos, lalu warga menilai hasilnya.",
    },
  ];
}

export function KartuProgres({
  langkah,
  tahap,
  kanan,
  className,
}: {
  langkah: ReturnType<typeof langkahPenyelesaian>;
  tahap: TahapProgres;
  kanan?: React.ReactNode;
  className?: string;
}) {
  return (
    <KartuDetail ikon={ListChecks} judul="Progres penyelesaian" kanan={kanan} className={className}>
      <ol className="space-y-4">
        {langkah.map((s, i) => {
          const beres = tahap > s.no || tahap === 4;
          const kini = !beres && tahap === s.no;
          return (
            <li key={s.no} className="relative flex items-start gap-3" aria-current={kini ? "step" : undefined}>
              {i < langkah.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn("absolute -bottom-4 left-3.5 top-7 w-0.5 -translate-x-1/2", beres ? "bg-status-sukses-fg" : "bg-border")}
                />
              )}
              <span
                className={cn(
                  "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                  beres ? "bg-status-sukses-fg text-fg-inverse" : kini ? "bg-brand text-fg-inverse" : "border border-border bg-card text-fg-muted",
                )}
              >
                {beres ? <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> : s.no}
              </span>
              <div className="min-w-0">
                <p className={cn("flex flex-wrap items-center gap-2 text-[14px] font-semibold", beres || kini ? "text-fg" : "text-fg-muted")}>
                  {s.judul}
                  {kini && <Badge tone="info">Sekarang</Badge>}
                </p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">{s.ket}</p>
              </div>
            </li>
          );
        })}
      </ol>
      {tahap < 3 && (
        <p className="mt-4 rounded-control bg-subtle px-3.5 py-2.5 text-[12.5px] leading-relaxed text-fg-muted-strong">
          OPD tidak dapat menandai Selesai sendiri. Foto bukti hanya bisa diambil lewat ADUHAI di HP.
        </p>
      )}
    </KartuDetail>
  );
}

/** Instruksi admin saat mendisposisikan. */
export function KartuInstruksi({ catatan, pada, className }: { catatan: string | null; pada: Date | string | null; className?: string }) {
  return (
    <KartuDetail
      ikon={MessageSquareText}
      judul="Instruksi dari admin"
      className={className}
      kanan={pada && <span className="text-[12.5px] text-fg-muted">Admin Kota · {TGL.format(new Date(pada))}</span>}
    >
      <p className="text-[14px] leading-relaxed text-fg-muted-strong">
        {catatan ? `“${catatan}”` : "Tidak ada instruksi khusus. Kerjakan sesuai standar teknis kategori."}
      </p>
    </KartuDetail>
  );
}

const ALASAN_KENDALA = {
  menunggu_material: "Menunggu material atau alat",
  cuaca: "Cuaca tidak memungkinkan",
  koordinasi_dinas: "Butuh koordinasi dinas lain",
  lainnya: "Lainnya",
} as const;

type Kendala = {
  id: string;
  alasan: keyof typeof ALASAN_KENDALA;
  catatan: string;
  usulanHari: number | null;
  status: "baru" | "ditindaklanjuti";
  dibuatPada: Date | string;
  petugasNama?: string;
};

/** Kendala yang dilaporkan petugas; `aksi` dipakai OPD untuk menandai sudah ditindaklanjuti. */
export function KartuKendala({
  item,
  aksi,
  kaki,
  className,
}: {
  item: Kendala[];
  aksi?: (k: Kendala) => React.ReactNode;
  kaki?: React.ReactNode;
  className?: string;
}) {
  if (item.length === 0 && !kaki) return null;
  return (
    <KartuDetail
      ikon={AlertTriangle}
      judul={item.length > 0 ? `Kendala lapangan (${item.length})` : "Ada kendala?"}
      className={className}
    >
      {item.length > 0 && (
        <ul className="-my-3 divide-y divide-border">
          {item.map((k) => (
            <li key={k.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[14px] font-semibold text-fg">{ALASAN_KENDALA[k.alasan]}</p>
                <Badge tone={k.status === "ditindaklanjuti" ? "sukses" : "menunggu"}>
                  {k.status === "ditindaklanjuti" ? "Ditindaklanjuti OPD" : "Menunggu OPD"}
                </Badge>
              </div>
              <p className="mt-1 text-[13.5px] leading-relaxed text-fg-muted-strong">“{k.catatan}”</p>
              <p className="mt-1 text-[12.5px] tabular-nums text-fg-muted">
                {[k.petugasNama, waktuWib(k.dibuatPada), k.usulanHari ? `usulan +${k.usulanHari} hari` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {aksi?.(k)}
            </li>
          ))}
        </ul>
      )}
      {kaki && <div className={item.length > 0 ? "mt-5 border-t border-border pt-3" : undefined}>{kaki}</div>}
    </KartuDetail>
  );
}

/** Timeline, penilaian warga (setelah selesai), dan hubungan laporan ulang. */
export function KartuRiwayatInternal({
  d,
  peran,
  ket,
  dasarUrlAduan,
  kelasTimeline,
  kelasLain,
}: {
  d: DetailInternal;
  peran: Extract<PeranTimeline, "admin" | "opd" | "petugas">;
  ket?: string;
  /** Alamat dasar tautan ke aduan lain; hanya bila peran ini pasti boleh membukanya. */
  dasarUrlAduan?: string;
  kelasTimeline?: string;
  kelasLain?: string;
}) {
  const t = d.tanggapan;
  const urlAduan = (id: string) => (dasarUrlAduan ? `${dasarUrlAduan}/${id}` : undefined);
  return (
    <>
      <KartuDetail ikon={History} judul="Timeline aduan" ket={ket} className={kelasTimeline}>
        <TimelineAduan peran={peran} langkah={timelineInternal(d, peran)} />
      </KartuDetail>
      {(d.status === "selesai" || d.status === "selesai_terverifikasi" || t.beres + t.belumBeres > 0) && (
        <KartuPenilaian className={kelasLain} beres={t.beres} belumBeres={t.belumBeres} rataBintang={t.rataBintang} />
      )}
      <KartuLaporanTerkait
        className={kelasLain}
        asal={d.aduanAsal && { kode: d.aduanAsal.kode, href: urlAduan(d.aduanAsal.id) }}
        ulang={d.laporanUlang.map((u) => ({ kode: u.kode, status: u.status, href: urlAduan(u.id) }))}
      />
    </>
  );
}
