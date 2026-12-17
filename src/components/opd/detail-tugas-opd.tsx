"use client";

import { BadgeLaporanUlang } from "@/components/ui/badge-laporan-ulang";
import { RincianSkorPrioritas } from "@/components/ui/rincian-skor-prioritas";
import { BadgeSumberData, dianalisisAi } from "@/components/ui/badge-sumber-data";
import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Navigation,
  XCircle,
} from "lucide-react";
import {
  ajukanPerpanjanganAksi,
  gantiPetugasAksi,
  terimaTugaskan,
  tindaklanjutiKendalaAksi,
} from "@/app/opd/actions";
import { cn } from "@/lib/cn";
import { getTampilanStatus } from "@/lib/status-tampilan";
import {
  AvatarInisial,
  Badge,
  Button,
  FormField,
  ResponsiveDialog,
  Select,
  Textarea,
  TombolFotoZoom,
  useToast,
  type FotoGaleri,
} from "@/components/ui";
import type { DetailAduan } from "@/server/dal/admin-aduan";
import type { PetugasUntukPenugasan } from "@/server/dal/opd-tugas";
import type { BuktiTugasOpd } from "@/server/dal/opd-tampilan";
import {
  BadgeStatusTugasOpd,
  HalamanOpd,
  IlustrasiHpBukti,
  KELAS_KARTU,
  KepalaHalaman,
  ModalPilihPetugas,
  PilPrioritasOpd,
  formatJenisKerusakan,
} from "./halaman-opd";
import { DialogKembalikanDisposisi } from "./tugas-masuk";

const PetaTitik = dynamic(() => import("@/components/admin/peta-titik").then((m) => m.PetaTitik), {
  ssr: false,
  loading: () => <div className="h-[220px] w-full animate-pulse rounded-card bg-subtle" />,
});

const TGL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});
const WAKTU = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const LABEL_CEK: Record<string, string> = {
  lokasi: "Lokasi cocok (≤ 30 m)",
  perangkat: "Foto langsung dari kamera",
  akurasi: "Akurasi GPS memenuhi syarat",
  waktu: "Waktu server tercatat",
};

function bacaAiLaporan(x: unknown): { jenis: string | null; deskripsi: string | null } {
  const o = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
  const j =
    typeof o.jenisKerusakan === "string"
      ? o.jenisKerusakan
      : typeof o.jenis_kerusakan === "string"
        ? o.jenis_kerusakan
        : null;
  return {
    jenis: j?.trim() || null,
    deskripsi: typeof o.deskripsi === "string" ? o.deskripsi : null,
  };
}

/** Jarak (meter) dua titik, rumus haversine. */
function jarakMeter(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

function Kartu({
  judul,
  kanan,
  children,
}: {
  judul: string;
  kanan?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className={cn(KELAS_KARTU, "p-5")}>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[16px] font-semibold text-fg">{judul}</h2>
        {kanan}
      </div>
      {children}
    </section>
  );
}

/** 04 Detail Tugas Operator OPD (Figma `Hi-fi / Operator / 04 Detail Tugas`). */
export function DetailTugasOpd({
  d,
  bukti,
  mulaiDikerjakanPada,
  perpanjanganMenunggu,
  sisaHari,
  daftarPetugas,
  opd,
  opdLain,
  dari,
}: {
  d: DetailAduan;
  bukti: BuktiTugasOpd | null;
  mulaiDikerjakanPada: string | null;
  perpanjanganMenunggu: { tambahanHari: number; dibuatPada: string } | null;
  sisaHari: number | null;
  daftarPetugas: PetugasUntukPenugasan[];
  opd: { nama: string; singkatan: string };
  opdLain: Array<{ id: string; nama: string; singkatan: string }>;
  dari?: string | null;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [modalGanti, setModalGanti] = React.useState(false);
  const [modalTerima, setModalTerima] = React.useState(false);
  const [modalKembalikan, setModalKembalikan] = React.useState(false);
  const [modalPerpanjangan, setModalPerpanjangan] = React.useState(false);
  const [pendukungDilihat, setPendukungDilihat] = React.useState<DetailAduan["laporan"][number] | null>(null);
  const [semuaRiwayat, setSemuaRiwayat] = React.useState(false);
  const [sibuk, mulai] = React.useTransition();

  const utama = d.laporan.find((l) => l.peran === "utama") ?? d.laporan[0];
  const pendukung = d.laporan.filter((l) => l !== utama);
  const ai = bacaAiLaporan(utama?.hasilAi);
  const judulJenis = formatJenisKerusakan(ai.jenis, d.kategori.nama);

  const galeriTugas: FotoGaleri[] = [];
  // Laporan ulang tanpa foto baru: foto aduan asal menjadi foto "sebelum".
  const fotoUtama = utama?.fotoUrl ?? d.fotoAsal?.url ?? null;
  if (fotoUtama) galeriTugas.push({ src: fotoUtama, label: utama?.fotoUrl ? `Foto laporan ${d.kode} (Sebelum)` : `Foto aduan asal ${d.fotoAsal?.kode} (Sebelum)` });
  if (bukti?.fotoUrl) galeriTugas.push({ src: bukti.fotoUrl, label: `Foto bukti petugas ${d.kode} (Sesudah)` });

  const bolehGantiPetugas = ["dikerjakan", "foto_ulang", "dibuka_kembali"].includes(d.status);
  const bolehPerpanjangan = bolehGantiPetugas && !!d.targetSelesai && !perpanjanganMenunggu;
  const belumDiterima = d.status === "didisposisikan";

  const disposisiTerakhir = [...d.riwayat]
    .reverse()
    .find((r) => r.ke === "didisposisikan");

  const petugasAktifDetail = daftarPetugas.find((p) => p.id === d.petugas?.id) ?? null;

  const tampilSisa = !["selesai", "selesai_terverifikasi", "ditolak"].includes(d.status);
  const teksTarget = d.targetSelesai ? (
    <>
      target selesai {TGL.format(new Date(`${d.targetSelesai}T00:00:00+07:00`))}
      {sisaHari === null || !tampilSisa ? null : sisaHari < 0 ? (
        <span className="font-semibold text-status-bahaya-fg"> (lewat {Math.abs(sisaHari)} hari)</span>
      ) : sisaHari === 0 ? (
        <span className="font-semibold text-status-menunggu-fg"> (jatuh tempo hari ini)</span>
      ) : (
        <span className={sisaHari <= 2 ? "font-semibold text-status-menunggu-fg" : undefined}> (sisa {sisaHari} hari)</span>
      )}
    </>
  ) : null;

  const lokasiTeks = [d.alamat, d.kecamatanNama ? `Kec. ${d.kecamatanNama}` : null].filter(Boolean).join(" · ");
  const subjudul =
    lokasiTeks || teksTarget ? (
      <>
        {lokasiTeks}
        {lokasiTeks && teksTarget ? " · " : null}
        {teksTarget}
      </>
    ) : null;

  // Tahap progres 1..4 sesuai Figma 04
  const tahap =
    d.status === "selesai" || d.status === "selesai_terverifikasi"
      ? 4
      : d.status === "menunggu_cek_bukti" || d.status === "perlu_tinjau_bukti"
        ? 3
        : d.status === "didisposisikan"
          ? 0
          : 2;

  const riwayatTerbaruDulu = [...d.riwayat].reverse();
  const riwayatTampil = semuaRiwayat ? riwayatTerbaruDulu : riwayatTerbaruDulu.slice(0, 4);

  function jalankanGanti(petugasId: string) {
    const nama = daftarPetugas.find((p) => p.id === petugasId)?.nama ?? "petugas";
    mulai(async () => {
      const h = await gantiPetugasAksi({ aduanId: d.id, petugasId });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      setModalGanti(false);
      tampilkanToast({ jenis: "sukses", pesan: `Petugas lapangan diganti ke ${nama}.` });
      router.refresh();
    });
  }

  function jalankanTerima(petugasId: string) {
    const nama = daftarPetugas.find((p) => p.id === petugasId)?.nama ?? "petugas";
    mulai(async () => {
      const h = await terimaTugaskan({ aduanId: d.id, petugasId });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      setModalTerima(false);
      tampilkanToast({ jenis: "sukses", pesan: `${d.kode} diterima dan ditugaskan ke ${nama}.` });
      router.refresh();
    });
  }

  function tandaiKendala(id: string) {
    mulai(async () => {
      const h = await tindaklanjutiKendalaAksi({ kendalaId: id });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: "Kendala ditandai sudah ditindaklanjuti." });
      router.refresh();
    });
  }

  return (
    <HalamanOpd>
      <KepalaHalaman
        kembali={
          dari === "tugas-masuk" || belumDiterima
            ? { href: "/opd/tugas-masuk", label: "Tugas Masuk" }
            : dari === "tindak-lanjut"
              ? { href: "/opd/tindak-lanjut", label: "Perlu Tindak Lanjut" }
              : dari === "peta-tugas"
                ? { href: "/opd/peta", label: "Peta Tugas" }
                : dari === "riwayat" || d.status === "selesai" || d.status === "selesai_terverifikasi"
                  ? { href: "/opd/riwayat", label: "Riwayat Pekerjaan" }
                  : { href: "/opd/tugas-aktif", label: "Tugas Aktif" }
        }
        judul={`${d.kode} · ${judulJenis}`}
        deskripsi={subjudul || "Detail penanganan tugas lapangan."}
        aksi={
          <>
            {d.aduanAsal && <BadgeLaporanUlang kodeAsal={d.aduanAsal.kode} />}
            <PilPrioritasOpd skor={d.skorPrioritas} />
            <BadgeStatusTugasOpd
              status={d.status}
              mulaiDikerjakanPada={mulaiDikerjakanPada}
              jenisUlang={d.aduanAsal?.jenisUlang ?? null}
            />
            {belumDiterima && (
              <>
                <Button variant="sekunder" onClick={() => setModalKembalikan(true)}>
                  Kembalikan Disposisi
                </Button>
                <Button onClick={() => setModalTerima(true)}>
                  <Check className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                  Terima &amp; tugaskan
                </Button>
              </>
            )}
            {bolehPerpanjangan && (
              <Button variant="sekunder" onClick={() => setModalPerpanjangan(true)}>
                <Clock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                Ajukan Perpanjangan
              </Button>
            )}
            {perpanjanganMenunggu && (
              <Badge tone="menunggu">Perpanjangan +{perpanjanganMenunggu.tambahanHari} hari menunggu admin</Badge>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Kolom kiri */}
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          {/* Laporan warga */}
          <Kartu
            judul="Rincian laporan"
            kanan={
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] text-fg-muted">
                  Laporan utama{pendukung.length > 0 ? ` + ${pendukung.length} pendukung` : ""} · identitas disamarkan
                </span>
                <BadgeSumberData dariAi={dianalisisAi(utama?.hasilAi)} />
              </span>
            }
          >
            <div className="grid gap-5 md:grid-cols-[260px_1fr]">
              <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-card border border-border bg-subtle text-fg-muted">
                {fotoUtama ? (
                  <TombolFotoZoom
                    foto={galeriTugas}
                    indeksAwal={0}
                    ariaLabel={`Perbesar foto laporan ${d.kode}`}
                    className="block h-full w-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={fotoUtama} alt={`Foto laporan ${d.kode}`} className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
                  </TombolFotoZoom>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-[12.5px]">
                    <Camera className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
                    <span>Foto belum tersedia</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between gap-4">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5">
                  <div>
                    <dt className="text-[12.5px] text-fg-muted">Kategori</dt>
                    <dd className="mt-0.5 text-[14px] font-semibold text-fg">{d.kategori.nama}</dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] text-fg-muted">Keparahan</dt>
                    <dd className="mt-0.5 text-[14px] font-semibold text-fg">{d.keparahan} dari 5</dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] text-fg-muted">Jenis kerusakan</dt>
                    <dd className="mt-0.5 text-[14px] font-semibold text-fg">{judulJenis}</dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] text-fg-muted">Skor prioritas</dt>
                    <dd className="mt-0.5 text-[14px] font-semibold tabular-nums text-fg">{d.skorPrioritas} / 100</dd>
                  </div>
                </dl>
                {d.faktorSkor && <RincianSkorPrioritas faktor={d.faktorSkor} skor={d.skorPrioritas} />}

                <p className="rounded-control bg-subtle/70 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-fg-muted-strong">
                  <span className="font-medium text-fg">Deskripsi pelapor: </span>
                  {utama?.deskripsi ?? ai.deskripsi ?? "Tidak ada deskripsi tertulis."}
                </p>
              </div>
            </div>
          </Kartu>

          {/* Laporan pendukung */}
          {pendukung.length > 0 && (
            <Kartu
              judul={`Laporan pendukung (${pendukung.length})`}
              kanan={<span className="text-[12.5px] text-fg-muted">Radius 20 m</span>}
            >
              <p className="-mt-2 mb-3 text-[13px] text-fg-muted">
                Warga lain melaporkan kerusakan yang sama. Periksa fotonya agar tidak ada titik yang terlewat.
              </p>
              <ul className="divide-y divide-border">
                {pendukung.map((l) => (
                  <li key={l.kode} className="flex items-center gap-3.5 py-3 first:pt-0 last:pb-0">
                    <span className="flex h-12 w-14 shrink-0 items-center justify-center overflow-hidden rounded-control bg-subtle text-fg-muted ring-1 ring-inset ring-border">
                      {l.fotoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={l.fotoUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Camera className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold text-fg">{l.kode}</p>
                      <p className="text-[12px] text-fg-muted">{WAKTU.format(new Date(l.dibuatPada))}</p>
                      {l.deskripsi && (
                        <p className="mt-0.5 line-clamp-1 text-[13px] text-fg-muted-strong">“{l.deskripsi}”</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendukungDilihat(l)}
                      className="cursor-pointer rounded-control px-2.5 py-1.5 text-[13px] font-semibold text-brand transition-colors hover:bg-brand-soft"
                    >
                      Lihat
                    </button>
                  </li>
                ))}
              </ul>
            </Kartu>
          )}

          {/* Lokasi + Buka Navigasi */}
          <Kartu
            judul="Lokasi"
            kanan={
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${d.titik.lat},${d.titik.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-card px-3.5 text-[13px] font-semibold text-fg transition-[background-color,transform] hover:bg-subtle active:scale-[0.97]"
              >
                <Navigation className="h-3.5 w-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
                Buka Navigasi
              </a>
            }
          >
            <div className="h-[260px] w-full sm:h-[320px]">
              <PetaTitik
                lat={d.titik.lat}
                lng={d.titik.lng}
                radiusM={30}
                zoomAwal={15.6}
                labelRadius="Radius lokasi cocok 30 m"
              />
            </div>
            <p className="mt-3 text-[13.5px] text-fg-muted-strong">
              {[d.alamat, d.kecamatanNama ? `Kec. ${d.kecamatanNama}` : null].filter(Boolean).join(", ") ||
                `Koordinat ${d.titik.lat.toFixed(5)}, ${d.titik.lng.toFixed(5)}`}
            </p>
          </Kartu>

          {/* Instruksi dari admin */}
          <Kartu
            judul="Instruksi dari admin"
            kanan={
              disposisiTerakhir && (
                <span className="text-[12px] text-fg-muted">
                  Admin Kota · {TGL.format(new Date(disposisiTerakhir.dibuatPada))}
                </span>
              )
            }
          >
            <p className="text-[14px] italic leading-relaxed text-fg-muted-strong">
              {disposisiTerakhir?.catatan
                ? `“${disposisiTerakhir.catatan}”`
                : "Tidak ada instruksi khusus dari Admin Kota. Kerjakan sesuai standar teknis kategori."}
            </p>
          </Kartu>

          {/* Kendala dari petugas (bila ada) */}
          {d.kendala && d.kendala.length > 0 && (
            <Kartu judul={`Kendala dari petugas (${d.kendala.length})`}>
              <ul className="divide-y divide-border">
                {d.kendala.map((k) => (
                  <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-attention-fg" strokeWidth={2} aria-hidden="true" />
                        <span className="text-[13.5px] font-semibold text-fg">{k.petugasNama}</span>
                        <Badge tone={k.status === "baru" ? "menunggu" : "sukses"}>
                          {k.status === "baru" ? "Baru" : "Ditindaklanjuti"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[13px] text-fg-muted-strong">“{k.catatan}”</p>
                    </div>
                    {k.status === "baru" && (
                      <Button size="sm" variant="sekunder" loading={sibuk} onClick={() => tandaiKendala(k.id)}>
                        Tandai ditindaklanjuti
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Kartu>
          )}
        </div>

        {/* Kolom kanan */}
        <div className="flex w-full shrink-0 flex-col gap-5 lg:w-[372px]">
          {/* Progres penyelesaian */}
          <Kartu judul="Progres penyelesaian">
            <ol className="relative space-y-4">
              {[
                {
                  no: 1,
                  judul: "Diterima",
                  ket:
                    tahap >= 1
                      ? `Diterima Operator ${opd.singkatan}${d.petugas ? ` dan ditugaskan ke ${d.petugas.nama}` : ""}.`
                      : "Menunggu diterima dan ditugaskan ke petugas lapangan.",
                },
                {
                  no: 2,
                  judul: tahap === 2 && d.status === "dikerjakan" && !mulaiDikerjakanPada ? "Menunggu petugas mulai" : "Dikerjakan",
                  ket: d.targetSelesai
                    ? `Target ${TGL.format(new Date(`${d.targetSelesai}T00:00:00+07:00`))}. Berikutnya: petugas mengambil foto bukti di lokasi.`
                    : "Petugas memperbaiki kerusakan dan memotret bukti di lokasi.",
                },
                {
                  no: 3,
                  judul: "Diperiksa",
                  ket: "Cek sistem (lokasi ≤ 30 m, kamera langsung, waktu server) dan AI. Jam batas waktu berhenti.",
                },
                {
                  no: 4,
                  judul: "Selesai",
                  ket: "Keluar otomatis setelah bukti lolos. Warga menilai hasilnya selama masa tanggapan.",
                },
              ].map((s, idx) => {
                const selesaiLangkah = tahap > s.no || (s.no === 4 && tahap === 4);
                const aktifLangkah = tahap === s.no && s.no < 4;
                return (
                  <li key={s.no} className="relative flex gap-3">
                    {idx < 3 && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute left-[13px] top-7 bottom-[-16px] w-0.5",
                          selesaiLangkah ? "bg-status-sukses-fg" : "bg-border",
                        )}
                      />
                    )}
                    <span
                      className={cn(
                        "relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                        selesaiLangkah
                          ? "bg-status-sukses-fg text-fg-inverse"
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
          </Kartu>

          {/* Petugas lapangan */}
          <Kartu
            judul="Petugas lapangan"
            kanan={
              bolehGantiPetugas && (
                <button
                  type="button"
                  onClick={() => setModalGanti(true)}
                  className="inline-flex h-8 cursor-pointer items-center rounded-control border border-border bg-card px-3 text-[13px] font-semibold text-fg transition-[background-color,transform] hover:bg-subtle active:scale-[0.97]"
                >
                  Ganti
                </button>
              )
            }
          >
            {d.petugas ? (
              <div className="flex items-center gap-3">
                <AvatarInisial nama={d.petugas.nama} ukuran="md" />
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold text-fg">{d.petugas.nama}</p>
                  <p className="truncate text-[12.5px] text-fg-muted">
                    {petugasAktifDetail
                      ? `${petugasAktifDetail.tugasAktif} tugas aktif${
                          petugasAktifDetail.kecamatanNama ? ` · wilayah ${petugasAktifDetail.kecamatanNama}` : ""
                        }`
                      : "Ditugaskan menangani aduan ini"}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-[13.5px] text-fg-muted">
                Belum ada petugas yang ditugaskan. Terima disposisi untuk memilih petugas lapangan.
              </p>
            )}
          </Kartu>

          {/* Foto bukti oleh petugas */}
          <Kartu judul="Foto bukti oleh petugas">
            {!bukti ? (
              <div className="flex items-center gap-3.5">
                <IlustrasiHpBukti />
                <p className="text-[12.5px] leading-relaxed text-fg-muted-strong">
                  {d.petugas?.nama ?? "Petugas lapangan"} mengambil foto bukti dari aplikasi petugas di HP-nya, langsung di lokasi. Unggah dari laptop atau galeri tidak tersedia.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {bukti.fotoUrl && (
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-control border border-border bg-subtle">
                    <TombolFotoZoom
                      foto={galeriTugas}
                      indeksAwal={utama?.fotoUrl ? 1 : 0}
                      ariaLabel="Perbesar foto bukti petugas"
                      className="block h-full w-full"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={bukti.fotoUrl} alt="Foto bukti petugas" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
                    </TombolFotoZoom>
                  </div>
                )}
                <p className="text-[12.5px] text-fg-muted">
                  Diunggah {WAKTU.format(new Date(bukti.diambilPada))}
                  {bukti.jarakM !== null ? ` · jarak ${Math.round(bukti.jarakM)} m` : ""}
                </p>
                <ul className="divide-y divide-border text-[12.5px]">
                  {bukti.cek.map((c) => {
                    const Ikon = c.lolos ? CheckCircle2 : XCircle;
                    return (
                      <li key={c.kode} className="flex items-center justify-between gap-2 py-2">
                        <span className="flex items-center gap-2 text-fg">
                          <Ikon
                            className={cn("h-4 w-4 shrink-0", c.lolos ? "text-status-sukses-fg" : "text-status-bahaya-fg")}
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          <span>[Sistem] {LABEL_CEK[c.kode] ?? c.kode}</span>
                        </span>
                        <Badge tone={c.lolos ? "sukses" : "bahaya"}>{c.lolos ? "Lolos" : "Gagal"}</Badge>
                      </li>
                    );
                  })}
                  {bukti.ai && (
                    <li className="flex items-center justify-between gap-2 py-2">
                      <span className="text-fg">[AI] Perbaikan terlihat</span>
                      <Badge tone={bukti.ai.perbaikanTerlihat && !bukti.ai.indikasiEditan ? "sukses" : "menunggu"}>
                        {bukti.ai.perbaikanTerlihat ? "Terlihat" : "Perlu tinjau"}
                      </Badge>
                    </li>
                  )}
                </ul>
              </div>
            )}
          </Kartu>

          {/* Riwayat aduan */}
          <Kartu
            judul="Riwayat aduan"
            kanan={
              riwayatTerbaruDulu.length > 4 && (
                <button
                  type="button"
                  onClick={() => setSemuaRiwayat((v) => !v)}
                  className="cursor-pointer text-[12.5px] font-medium text-brand hover:underline"
                >
                  {semuaRiwayat ? "Ringkas" : "Lihat semua →"}
                </button>
              )
            }
          >
            <ol className="mt-1">
              {riwayatTampil.map((r, i) => {
                const st = getTampilanStatus(r.ke);
                // Sama dengan timeline admin: terbaru = navy + halo (hijau bila selesai), langkah lampau = navy + centang.
                const sekarang = i === 0;
                const terakhir = i === riwayatTampil.length - 1;
                const beres = sekarang && (r.ke === "selesai" || r.ke === "selesai_terverifikasi");
                return (
                  <li
                    key={`${r.ke}-${i}`}
                    className="grid grid-cols-[22px_minmax(0,1fr)] gap-x-3 animate-[aduhai-muncul_280ms_var(--ease-out)_both]"
                    style={{ animationDelay: `${i * 40}ms` }}
                    aria-current={sekarang ? "step" : undefined}
                  >
                    <div className="flex flex-col items-center" aria-hidden="true">
                      <span
                        className={cn(
                          "mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full",
                          beres ? "bg-status-sukses-fg" : "bg-brand",
                          sekarang && (beres ? "ring-4 ring-status-sukses-fg/15" : "ring-4 ring-brand/15"),
                        )}
                      >
                        {sekarang && !beres ? (
                          <span className="h-[7px] w-[7px] rounded-full bg-white" />
                        ) : (
                          <Check className="h-3 w-3 text-white" strokeWidth={3.25} />
                        )}
                      </span>
                      {!terakhir && <span className="my-1.5 w-0.5 flex-1 rounded-full bg-border" />}
                    </div>
                    <div className={cn("min-w-0", !terakhir && "pb-5")}>
                      <div className="flex min-h-[26px] flex-wrap items-center gap-x-2 gap-y-1">
                        <Badge tone={st.varian}>{st.label}</Badge>
                        {sekarang && <span className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Terkini</span>}
                      </div>
                      <p className="mt-1 text-[12.5px] text-fg-muted">
                        <span className="font-medium text-fg-muted-strong">
                          {r.olehRole ? r.olehRole.charAt(0).toUpperCase() + r.olehRole.slice(1) : "Sistem"}
                        </span>
                        {" · "}
                        {WAKTU.format(new Date(r.dibuatPada))}
                      </p>
                      {r.catatan && (
                        <p className="mt-2 rounded-control border-l-2 border-border bg-page px-3 py-2 text-[13px] leading-relaxed text-fg-muted-strong">
                          {r.catatan}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Kartu>
        </div>
      </div>

      {/* Modal Ganti Petugas */}
      <ModalPilihPetugas
        terbuka={modalGanti}
        onTutup={() => setModalGanti(false)}
        judul="Ganti petugas"
        deskripsi={`${d.kode} · ${judulJenis}. Petugas baru menerima notifikasi; riwayat penugasan tercatat.`}
        labelKonfirmasi="Ganti petugas"
        daftarPetugas={daftarPetugas}
        petugasSaatIniId={d.petugas?.id}
        sedangMemproses={sibuk}
        onKonfirmasi={jalankanGanti}
      />

      {/* Modal Terima & Tugaskan (bila dibuka dari Tugas Masuk) */}
      <ModalPilihPetugas
        terbuka={modalTerima}
        onTutup={() => setModalTerima(false)}
        judul="Terima & tugaskan"
        deskripsi={`${judulJenis}${d.kecamatanNama ? ` · Kec. ${d.kecamatanNama}` : ""} · Skor ${d.skorPrioritas}/100. Pilih petugas lapangan; ia langsung menerima tugas di HP.`}
        labelKonfirmasi="Terima & tugaskan"
        daftarPetugas={daftarPetugas}
        sedangMemproses={sibuk}
        onKonfirmasi={jalankanTerima}
      />

      {/* Modal Kembalikan Disposisi */}
      <DialogKembalikanDisposisi
        tugas={modalKembalikan ? { id: d.id, kode: d.kode } : null}
        opd={opd}
        opdLain={opdLain}
        onTutup={() => setModalKembalikan(false)}
        onBerhasil={(kode) => {
          setModalKembalikan(false);
          tampilkanToast({ jenis: "sukses", pesan: `Disposisi ${kode} dikembalikan ke Admin Kota.` });
          router.push("/opd/tugas-masuk");
        }}
      />

      {/* Modal Ajukan Perpanjangan */}
      <DialogAjukanPerpanjangan
        terbuka={modalPerpanjangan}
        onTutup={() => setModalPerpanjangan(false)}
        aduanId={d.id}
        targetSaatIni={d.targetSelesai}
        sisaHari={sisaHari}
        onBerhasil={() => {
          setModalPerpanjangan(false);
          tampilkanToast({ jenis: "sukses", pesan: "Pengajuan perpanjangan dikirim ke Admin Kota." });
          router.refresh();
        }}
      />

      {/* Modal Laporan Pendukung */}
      <ResponsiveDialog
        terbuka={!!pendukungDilihat}
        onTutup={() => setPendukungDilihat(null)}
        judul={pendukungDilihat ? `Laporan pendukung ${pendukungDilihat.kode}` : "Laporan pendukung"}
        deskripsi={
          pendukungDilihat ? `Dikirim pada ${WAKTU.format(new Date(pendukungDilihat.dibuatPada))} WIB` : undefined
        }
        ukuran="md"
        footer={<Button onClick={() => setPendukungDilihat(null)}>Tutup</Button>}
      >
        {pendukungDilihat && (
          <div className="space-y-3">
            {pendukungDilihat.fotoUrl && (
              <div className="aspect-[4/3] w-full overflow-hidden rounded-card border border-border bg-subtle">
                <TombolFotoZoom
                  foto={[{ src: pendukungDilihat.fotoUrl, label: `Foto laporan pendukung ${pendukungDilihat.kode}` }]}
                  ariaLabel={`Perbesar foto ${pendukungDilihat.kode}`}
                  className="block h-full w-full"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pendukungDilihat.fotoUrl} alt={`Foto laporan pendukung ${pendukungDilihat.kode}`} className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
                </TombolFotoZoom>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] text-fg-muted">Identitas pelapor disamarkan</span>
              <BadgeSumberData dariAi={dianalisisAi(pendukungDilihat.hasilAi)} />
            </div>
            <dl className="divide-y divide-border rounded-control border border-border text-[13.5px]">
              {[
                ["Jenis kerusakan", bacaAiLaporan(pendukungDilihat.hasilAi).jenis ?? pendukungDilihat.kategoriNama ?? d.kategori.nama],
                ["Keparahan", pendukungDilihat.keparahan ? `${pendukungDilihat.keparahan} dari 5` : "Tidak diisi"],
                ["Jarak", `${Math.round(jarakMeter(d.titik, pendukungDilihat.titik))} m dari titik aduan`],
                ["Alamat", pendukungDilihat.alamat ?? "Tidak diisi"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-4 px-3.5 py-2.5">
                  <dt className="shrink-0 text-fg-muted">{k}</dt>
                  <dd className="text-right font-semibold text-fg">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="rounded-control bg-subtle px-3.5 py-2.5 text-[14px] text-fg">
              <span className="font-medium">Deskripsi pelapor: </span>
              {pendukungDilihat.deskripsi ?? "Tidak ada catatan tambahan dari pelapor."}
            </p>
          </div>
        )}
      </ResponsiveDialog>
    </HalamanOpd>
  );
}

function DialogAjukanPerpanjangan({
  terbuka,
  onTutup,
  aduanId,
  targetSaatIni,
  sisaHari,
  onBerhasil,
}: {
  terbuka: boolean;
  onTutup: () => void;
  aduanId: string;
  targetSaatIni: string | null;
  sisaHari: number | null;
  onBerhasil: () => void;
}) {
  const { tampilkanToast } = useToast();
  const [tambahanHari, setTambahanHari] = React.useState("3");
  const [alasanPokok, setAlasanPokok] = React.useState("Menunggu material perbaikan");
  const [penjelasan, setPenjelasan] = React.useState("");
  const [sibuk, mulai] = React.useTransition();

  const gabungAlasan = [alasanPokok, penjelasan.trim()].filter(Boolean).join(" — ");
  const labelTarget = targetSaatIni ? TGL.format(new Date(`${targetSaatIni}T00:00:00+07:00`)) : "–";

  function tutupBersih() {
    setTambahanHari("3");
    setAlasanPokok("Menunggu material perbaikan");
    setPenjelasan("");
    onTutup();
  }

  function kirim() {
    mulai(async () => {
      const h = await ajukanPerpanjanganAksi({
        aduanId,
        tambahanHari: Number(tambahanHari),
        alasan: gabungAlasan,
      });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      setTambahanHari("3");
      setAlasanPokok("Menunggu material perbaikan");
      setPenjelasan("");
      onBerhasil();
    });
  }

  return (
    <ResponsiveDialog
      terbuka={terbuka}
      onTutup={tutupBersih}
      judul="Ajukan perpanjangan batas waktu?"
      deskripsi={`Target selesai saat ini ${labelTarget}${
        sisaHari !== null
          ? sisaHari < 0
            ? ` (lewat ${Math.abs(sisaHari)} hari)`
            : ` (sisa ${sisaHari} hari)`
          : ""
      }. Perpanjangan perlu persetujuan admin.`}
      ukuran="md"
      footer={
        <>
          <Button variant="sekunder" onClick={tutupBersih} disabled={sibuk}>
            Batal
          </Button>
          <Button loading={sibuk} disabled={gabungAlasan.length < 5} onClick={kirim}>
            Kirim Pengajuan
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField label="Tambahan waktu" htmlFor="tambahan-waktu-perp" required>
          <Select
            id="tambahan-waktu-perp"
            value={tambahanHari}
            onValueChange={setTambahanHari}
            options={[
              { value: "1", label: "1 hari" },
              { value: "3", label: "3 hari" },
              { value: "5", label: "5 hari" },
              { value: "7", label: "7 hari" },
            ]}
          />
        </FormField>

        <FormField label="Alasan (wajib)" htmlFor="alasan-perp" required>
          <Select
            id="alasan-perp"
            value={alasanPokok}
            onValueChange={setAlasanPokok}
            options={[
              { value: "Menunggu material perbaikan", label: "Menunggu material perbaikan" },
              { value: "Cuaca hujan ekstrem di lokasi", label: "Cuaca hujan ekstrem di lokasi" },
              { value: "Perlu koordinasi utilitas / dinas lain", label: "Perlu koordinasi utilitas / dinas lain" },
              { value: "Volume kerusakan lebih luas dari perkiraan", label: "Volume kerusakan lebih luas dari perkiraan" },
            ]}
          />
        </FormField>

        <FormField label="Penjelasan" htmlFor="penjelasan-perp">
          <Textarea
            id="penjelasan-perp"
            value={penjelasan}
            maxLength={400}
            onChange={(e) => setPenjelasan(e.target.value)}
            placeholder="Jelaskan jadwal kedatangan material atau kendala teknis…"
          />
        </FormField>

        <div className="flex items-start gap-2.5 rounded-control bg-subtle px-3.5 py-2.5 text-[12.5px] text-fg-muted-strong">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
          <span>
            Selama menunggu persetujuan, batas waktu lama tetap berlaku. Pengajuan &amp; keputusan tampil di riwayat aduan dan papan publik.
          </span>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
