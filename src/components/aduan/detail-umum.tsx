import * as React from "react";
import Link from "next/link";
import { ArrowRight, History } from "lucide-react";
import { TombolKembali } from "@/components/layout/tombol-kembali";
import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";
import { JudulAduan } from "@/components/publik/judul-aduan";
import { PetaDetailLokasi } from "@/components/publik/peta-detail-publik";
import { PrioritasBadge, StatusBadge } from "@/components/ui/badge";
import { BadgeLaporanUlang } from "@/components/ui/badge-laporan-ulang";
import { TimelineAduan, type LangkahTimelineAduan } from "@/components/ui/timeline-aduan";
import { buktiDisahkanAdmin } from "@/domain/status";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import type { DetailAduanPublik } from "@/server/dal/publik";
import { itemPendukungAduan, titikPendukungAduan, type PendukungMilik } from "./item-pendukung";
import {
  KartuDetail,
  KartuFotoAduan,
  KartuLaporanTerkait,
  KartuPendukung,
  KartuPenilaian,
  KartuRincianAduan,
  KartuRincianLaporan,
  TataDetail,
  URUT,
  waktuWib,
} from "./kartu-detail";

/**
 * Detail aduan untuk tamu dan warga: satu tampilan, satu sumber data. Perbedaan peran hanya lewat prop:
 * `kartuAksi` (ajakan masuk / dukung / nilai), `milikSaya`, dan timeline ber-pelaku + catatan untuk warga pelapor.
 */
export function DetailAduanUmum({
  peran,
  detail: d,
  timeline,
  timelineRinci = false,
  lokasiPenting,
  milikSaya = false,
  pendukungMilik,
  kembali,
  kartuAksi,
}: {
  peran: "publik" | "warga";
  detail: DetailAduanPublik;
  timeline: LangkahTimelineAduan[];
  /** Timeline memuat pelaku & catatan (hanya untuk pelapornya sendiri). */
  timelineRinci?: boolean;
  lokasiPenting: LokasiPeta[];
  milikSaya?: boolean;
  /** Kode dan kepemilikan tiap laporan pendukung; hanya untuk pelapor aduan ini. */
  pendukungMilik?: PendukungMilik[];
  kembali: { href: string; label: string };
  kartuAksi?: React.ReactNode;
}) {
  const jenis = rapikanJenisPetugas(d.jenisKerusakan);
  const urlAduan = (kode: string) => `${peran === "warga" ? "/warga/aduan" : "/aduan"}/${encodeURIComponent(kode)}`;
  const urlPeta = `${peran === "warga" ? "/warga/peta" : "/peta"}?kode=${encodeURIComponent(d.kode)}`;
  const ditolak = d.status === "ditolak";
  const disahkanAdmin = buktiDisahkanAdmin(d.timeline);
  const sudahSelesai = d.status === "selesai" || d.status === "selesai_terverifikasi";
  const adaPenilaian = d.ringkasanTanggapan.beres + d.ringkasanTanggapan.belumBeres > 0;
  const fasilitas = d.faktorSkor?.lokasiPenting;

  return (
    <div className="wadah space-y-6 py-7 text-fg sm:py-9">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 space-y-1.5">
          <TombolKembali cadangan={kembali.href} labelCadangan={kembali.label} />
          <JudulAduan
            as="h1"
            className="pt-1"
            kategori={d.kategoriNama}
            jenis={d.jenisKerusakan}
            kelasJudul="text-[26px] tracking-tight leading-tight sm:text-[32px]"
          />
          <p className="text-sm text-fg-muted-strong sm:text-base">{d.alamat ?? "Alamat belum terisi"}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1.5">
            <StatusBadge status={d.status} publik={peran === "publik"} />
            <PrioritasBadge skor={d.skorPrioritas} awalan />
            {milikSaya && (
              <span className="inline-flex h-6 items-center rounded-full border border-selection-border bg-selection-bg px-2.5 text-[12px] font-semibold text-brand">
                Laporan Anda
              </span>
            )}
            {d.aduanAsal && (
              <BadgeLaporanUlang className="h-6! text-[12px]!" kodeAsal={d.aduanAsal.kode} href={urlAduan(d.aduanAsal.kode)} />
            )}
          </div>
        </div>
        {!ditolak && (
          <Link
            href={urlPeta}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-control border border-border bg-card px-4 text-sm font-semibold text-brand transition-colors hover:border-selection-border hover:bg-subtle"
          >
            Lihat di peta sebaran
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </header>

      <TataDetail
        kiri={
          <>
            <KartuFotoAduan
              sebelum={{ url: d.fotoSebelumUrl, ket: `Dilaporkan ${waktuWib(d.dibuatPada)}` }}
              sesudah={
                d.fotoSesudahUrl
                  ? { url: d.fotoSesudahUrl, ket: d.buktiDiambilPada ? `Diambil petugas ${waktuWib(d.buktiDiambilPada)}` : undefined }
                  : null
              }
              lolos={Boolean(d.fotoSesudahUrl)}
              labelLolos={disahkanAdmin ? "Bukti disahkan admin" : undefined}
              catatan={
                d.fotoSesudahUrl ? (
                  <>
                    Foto petugas diambil langsung dari kamera di sekitar titik aduan.
                    {disahkanAdmin
                      ? " Admin Kota meninjau dan mengesahkan foto ini."
                      : `${d.skorAi !== null ? ` AI menilai perbaikan terlihat dengan keyakinan ${d.skorAi}%.` : ""} Penilaian AI tidak menjamin keaslian foto.`}
                  </>
                ) : undefined
              }
            />
            <KartuRincianLaporan
              kategori={d.kategoriNama}
              jenis={jenis}
              keparahan={d.keparahan}
              deskripsi={d.deskripsi}
              dariAi={d.dianalisisAi}
              fotoRelevan={d.fotoRelevan}
            />
            <KartuPendukung
              className={URUT.lain}
              ket="Laporan lain tentang kerusakan yang sama di titik ini, digabung agar lebih prioritas. Identitas pelapor disamarkan."
              item={itemPendukungAduan(d, urlAduan(d.kode), pendukungMilik)}
            />
            <PetaDetailLokasi
              className={URUT.lain}
              kode={d.kode}
              alamat={d.alamat ?? "Alamat belum terisi"}
              lat={d.titik.lat}
              lng={d.titik.lng}
              titikPendukung={titikPendukungAduan(d)}
              lokasiPenting={lokasiPenting}
              tautanPetaSebaran={ditolak ? undefined : urlPeta}
            />
          </>
        }
        kanan={
          <>
            <KartuRincianAduan
              className={URUT.rincianAduan}
              kode={d.kode}
              status={<StatusBadge status={d.status} publik={peran === "publik"} />}
              skor={d.skorPrioritas}
              faktorSkor={d.faktorSkor}
              baris={[
                { label: "Kategori", isi: d.kategoriNama },
                jenis ? { label: "Jenis kerusakan", isi: jenis } : null,
                {
                  label: "Dinas penanggung jawab",
                  isi: d.opd?.nama ?? <span className="font-medium text-fg-muted">{ditolak ? "Tidak diteruskan" : "Belum ditentukan"}</span>,
                },
                {
                  label: "Fasilitas terdekat",
                  isi: fasilitas ? (
                    <>
                      {fasilitas.nama} <span className="font-medium text-fg-muted">({fasilitas.jarakM} m)</span>
                    </>
                  ) : (
                    <span className="font-medium text-fg-muted">Tidak ada di sekitar lokasi</span>
                  ),
                },
                { label: "Jumlah pelapor", isi: `${d.jumlahPelapor} warga` },
                peran === "warga" && { label: "Kepemilikan", isi: milikSaya ? "Laporan Anda" : "Aduan warga lain" },
                { label: "Dilaporkan", isi: <span className="tabular-nums">{waktuWib(d.dibuatPada)}</span> },
              ]}
            />
            {kartuAksi && <div className={URUT.aksi}>{kartuAksi}</div>}
            <KartuDetail
              ikon={History}
              judul="Timeline aduan"
              className={URUT.timeline}
              kanan={
                <Link
                  href={peran === "warga" ? "/warga/bantuan#topik-status" : "/bantuan#topik-status"}
                  className="text-[12.5px] font-semibold text-brand hover:underline"
                >
                  Arti status
                </Link>
              }
            >
              <TimelineAduan peran={peran} tanpaPelaku={!timelineRinci} langkah={timeline} />
            </KartuDetail>
            {(adaPenilaian || sudahSelesai) && <KartuPenilaian className={URUT.lain} {...d.ringkasanTanggapan} />}
            <KartuLaporanTerkait
              className={URUT.lain}
              publik={peran === "publik"}
              asal={d.aduanAsal ? { ...d.aduanAsal, href: urlAduan(d.aduanAsal.kode) } : null}
              ulang={d.laporanUlang.map((u) => ({ kode: u.kode, status: u.status, href: urlAduan(u.kode) }))}
            />
          </>
        }
      />
    </div>
  );
}
