"use client";

import { BadgeLaporanUlang } from "@/components/ui/badge-laporan-ulang";
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  Clock,
  HardHat,
  Info,
} from "lucide-react";
import {
  ajukanPerpanjanganAksi,
  gantiPetugasAksi,
  terimaTugaskan,
  tindaklanjutiKendalaAksi,
} from "@/app/opd/actions";
import { bacaUtama } from "@/components/aduan/internal";
import { KartuDetail, TataDetail, URUT } from "@/components/aduan/kartu-detail";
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
import {
  AvatarInisial,
  Badge,
  Button,
  FormField,
  ResponsiveDialog,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import type { DetailAduan } from "@/server/dal/admin-aduan";
import type { PetugasUntukPenugasan } from "@/server/dal/opd-tugas";
import type { BuktiTugasOpd } from "@/server/dal/opd-tampilan";
import {
  BadgeStatusTugasOpd,
  HalamanOpd,
  IlustrasiHpBukti,
  KepalaHalaman,
  ModalPilihPetugas,
  PilPrioritasOpd,
  formatJenisKerusakan,
} from "./halaman-opd";
import { buktiDisahkanAdmin } from "@/domain/status";
import { DialogKembalikanDisposisi } from "./tugas-masuk";

const TGL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});
/** 04 Detail Tugas Operator OPD (Figma `Hi-fi / Operator / 04 Detail Tugas`). */
export function DetailTugasOpd({
  d,
  bukti,
  mulaiDikerjakanPada,
  perpanjanganMenunggu,
  sisaHari,
  radiusBuktiM,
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
  radiusBuktiM: number;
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
  const [sibuk, mulai] = React.useTransition();

  const judulJenis = formatJenisKerusakan(bacaUtama(d).jenis, d.kategori.nama);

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
  const tahap: TahapProgres =
    d.status === "selesai" || d.status === "selesai_terverifikasi"
      ? 4
      : d.status === "menunggu_cek_bukti" || d.status === "perlu_tinjau_bukti"
        ? 3
        : d.status === "didisposisikan"
          ? 0
          : 2;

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

      <TataDetail
        kiri={
          <>
            <KartuLaporanInternal d={d} bukti={bukti} />
            <KartuKendala
              className={URUT.aksi}
              item={d.kendala ?? []}
              aksi={(k) =>
                k.status === "baru" && (
                  <Button className="mt-2.5" size="sm" variant="sekunder" loading={sibuk} onClick={() => tandaiKendala(k.id)}>
                    Tandai ditindaklanjuti
                  </Button>
                )
              }
            />
            <KartuInstruksi
              className={URUT.aksi}
              catatan={disposisiTerakhir?.catatan ?? null}
              pada={disposisiTerakhir?.dibuatPada ?? null}
            />
            <KartuPendukungInternal
              className={URUT.lain}
              d={d}
              urlInduk={`/opd/tugas/${d.id}`}
              ket="Warga lain melaporkan kerusakan yang sama. Periksa fotonya agar tidak ada titik yang terlewat."
            />
            <KartuLokasiInternal
              className={URUT.lain}
              d={d}
              radiusM={radiusBuktiM}
              labelRadius={`Radius lokasi cocok ${radiusBuktiM} m`}
              ket={`foto bukti harus ≤ ${radiusBuktiM} m dari titik ini`}
            />
            {bukti ? (
              <KartuCekBukti className={URUT.lain} bukti={bukti} disahkanAdmin={buktiDisahkanAdmin(d.riwayat)} />
            ) : (
              <KartuDetail ikon={Camera} judul="Foto bukti oleh petugas" className={URUT.lain}>
                <div className="flex items-center gap-3.5">
                  <IlustrasiHpBukti />
                  <p className="text-[13.5px] leading-relaxed text-fg-muted-strong">
                    {d.petugas?.nama ?? "Petugas lapangan"} mengambil foto bukti dari aplikasi petugas di HP-nya, langsung
                    di lokasi. Unggah dari laptop atau galeri tidak tersedia.
                  </p>
                </div>
              </KartuDetail>
            )}
          </>
        }
        kanan={
          <>
            <KartuProgres
              className={URUT.rincianAduan}
              tahap={tahap}
              langkah={langkahPenyelesaian({
                d,
                tahap,
                belumMulai: d.status === "dikerjakan" && !mulaiDikerjakanPada,
                sisaHari,
                radiusBuktiM,
                buktiPada: bukti?.diambilPada ?? null,
              })}
            />
            <KartuRincianInternal
              className={URUT.rincianAduan}
              d={d}
              status={
                <BadgeStatusTugasOpd
                  status={d.status}
                  mulaiDikerjakanPada={mulaiDikerjakanPada}
                  jenisUlang={d.aduanAsal?.jenisUlang ?? null}
                />
              }
              sisaHari={sisaHari}
            />
            <KartuDetail
              ikon={HardHat}
              judul="Petugas lapangan"
              className={URUT.aksi}
              kanan={
                bolehGantiPetugas && (
                  <Button size="sm" variant="sekunder" onClick={() => setModalGanti(true)}>
                    Ganti
                  </Button>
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
            </KartuDetail>
            <KartuRiwayatInternal d={d} peran="opd" kelasTimeline={URUT.timeline} kelasLain={URUT.lain} />
          </>
        }
      />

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
