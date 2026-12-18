import { alamatLengkap, bacaUtama } from "@/components/aduan/internal";
import { TataDetail, URUT } from "@/components/aduan/kartu-detail";
import {
  KartuCekBukti,
  KartuKendala,
  KartuLaporanInternal,
  KartuLokasiInternal,
  KartuPendukungInternal,
  KartuRincianInternal,
  KartuRiwayatInternal,
} from "@/components/aduan/kartu-internal";
import { PrioritasBadge, StatusBadge } from "@/components/ui";
import { BadgeLaporanUlang } from "@/components/ui/badge-laporan-ulang";
import { buktiDisahkanAdmin } from "@/domain/status";
import type { DetailAduan as Data } from "@/server/dal/admin-aduan";
import type { BuktiAduan } from "@/server/dal/verifikasi-bukti";
import { HalamanAdmin, KepalaHalaman } from "./halaman-admin";
import { UbahDisposisi } from "./ubah-disposisi";

/** 04 Detail Aduan (admin): ringkasan lengkap satu aduan; kartunya sama dengan OPD dan petugas. */
export function DetailAduan({
  d,
  bukti,
  sisaHari,
  opdAktif = [],
}: {
  d: Data;
  bukti: BuktiAduan | null;
  sisaHari: number | null;
  opdAktif?: Array<{ id: string; nama: string }>;
}) {
  return (
    <HalamanAdmin>
      <KepalaHalaman
        kembali={{ href: "/admin/aduan", label: "Daftar Aduan" }}
        judul={`${d.kode} · ${bacaUtama(d).jenis ?? d.kategori.nama}`}
        deskripsi={alamatLengkap(d) ?? "Alamat belum terisi"}
        aksi={
          <>
            {/* Hanya sebelum OPD menerima tugas; setelah itu OPD yang mengembalikan bila salah tujuan. */}
            {d.status === "didisposisikan" && d.opd && (
              <UbahDisposisi
                aduanId={d.id}
                kode={d.kode}
                opdSekarang={{ id: d.opd.id, nama: d.opd.nama }}
                opdAktif={opdAktif}
                batasWaktuHari={d.kategori.batasWaktuHari}
              />
            )}
            {d.aduanAsal && <BadgeLaporanUlang kodeAsal={d.aduanAsal.kode} href={`/admin/aduan/${d.aduanAsal.id}`} />}
            <PrioritasBadge skor={d.skorPrioritas} awalan />
            <StatusBadge status={d.status} />
          </>
        }
      />
      <TataDetail
        kiri={
          <>
            <KartuLaporanInternal d={d} bukti={bukti} />
            <KartuKendala className={URUT.aksi} item={d.kendala ?? []} />
            <KartuPendukungInternal
              className={URUT.lain}
              d={d}
              urlInduk={`/admin/aduan/${d.id}`}
              ket="Digabung ke aduan ini karena lokasi dan jenis kerusakannya sama."
            />
            <KartuLokasiInternal
              className={URUT.lain}
              d={d}
              titikPetugas={bukti ? { ...bukti.titik, akurasiM: bukti.akurasiM } : null}
            />
            {bukti && <KartuCekBukti className={URUT.lain} bukti={bukti} disahkanAdmin={buktiDisahkanAdmin(d.riwayat)} />}
          </>
        }
        kanan={
          <>
            <KartuRincianInternal
              className={URUT.rincianAduan}
              d={d}
              status={<StatusBadge status={d.status} />}
              sisaHari={sisaHari}
            />
            <KartuRiwayatInternal
              d={d}
              peran="admin"
              ket="Jejak audit tidak dapat diubah atau dihapus oleh siapa pun, termasuk admin."
              dasarUrlAduan="/admin/aduan"
              kelasTimeline={URUT.timeline}
              kelasLain={URUT.lain}
            />
          </>
        }
      />
    </HalamanAdmin>
  );
}
