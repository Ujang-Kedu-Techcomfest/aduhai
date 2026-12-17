"use client";

import * as React from "react";
import { MenuUrutan } from "@/components/ui/menu-urutan";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, Inbox, Info, Search } from "lucide-react";
import { kembalikan, terimaTugaskan } from "@/app/opd/actions";
import { cn } from "@/lib/cn";
import {
  Badge,
  Button,
  EmptyState,
  FormField,
  ResponsiveDialog,
  Select,
  Textarea,
  TombolFotoZoom,
  useToast,
} from "@/components/ui";
import type { PetugasOpd } from "@/server/dal/akun-dinas";
import type { TugasMasuk } from "@/server/dal/opd-tugas";
import type { InfoTampilanAduan } from "@/server/dal/opd-tampilan";
import {
  HalamanOpd,
  KELAS_KARTU,
  KepalaHalaman,
  ModalPilihPetugas,
  PilPrioritasOpd,
  gayaBarisMasuk,
  waktuRelatif,
} from "./halaman-opd";
import { JudulAduan } from "@/components/publik/judul-aduan";

const TGL_PENDEK = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

function TargetBatas({ target, hariIni }: { target: string | null; hariIni: string }) {
  if (!target) return <>Mengikuti batas waktu kategori</>;
  const tgl = TGL_PENDEK.format(new Date(`${target}T00:00:00+07:00`));
  const selisih = Math.round(
    (Date.parse(`${target}T00:00:00Z`) - Date.parse(`${hariIni}T00:00:00Z`)) / 86_400_000,
  );
  return (
    <>
      Target selesai {tgl} ·{" "}
      {selisih < 0 ? (
        <span className="font-semibold text-status-bahaya-fg">lewat {Math.abs(selisih)} hari</span>
      ) : selisih === 0 ? (
        <span className="font-semibold text-status-menunggu-fg">jatuh tempo hari ini</span>
      ) : (
        <span className={selisih <= 2 ? "font-semibold text-status-menunggu-fg" : undefined}>sisa {selisih} hari</span>
      )}
    </>
  );
}

/** 02 Tugas Masuk Operator OPD (Figma `Hi-fi / Operator / 02 Tugas Masuk` + 2 modal). */
export function TugasMasukOpd({
  daftar,
  infoAduan,
  petugas,
  opd,
  opdLain,
  hariIni,
}: {
  daftar: TugasMasuk[];
  infoAduan: Record<string, InfoTampilanAduan>;
  petugas: PetugasOpd[];
  opd: { nama: string; singkatan: string };
  opdLain: Array<{ id: string; nama: string; singkatan: string }>;
  hariIni: string;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [cari, setCari] = React.useState("");
  const [kategori, setKategori] = React.useState("");
  const [kecamatan, setKecamatan] = React.useState("");
  const [urutTerbaru, setUrutTerbaru] = React.useState(false);

  const [tugasTerima, setTugasTerima] = React.useState<TugasMasuk | null>(null);
  const [tugasKembalikan, setTugasKembalikan] = React.useState<TugasMasuk | null>(null);
  const [sibuk, mulai] = React.useTransition();

  const kategoriAda = React.useMemo(
    () => [...new Set(daftar.map((d) => d.kategoriNama))].sort((a, b) => a.localeCompare(b, "id")),
    [daftar],
  );
  const kecamatanAda = React.useMemo(
    () =>
      [...new Set(daftar.map((d) => infoAduan[d.id]?.kecamatanNama).filter((v): v is string => !!v))].sort((a, b) =>
        a.localeCompare(b, "id"),
      ),
    [daftar, infoAduan],
  );

  const q = cari.trim().toLowerCase();
  const tersaring = daftar
    .filter((d) => !kategori || d.kategoriNama === kategori)
    .filter((d) => !kecamatan || infoAduan[d.id]?.kecamatanNama === kecamatan)
    .filter((d) => {
      if (!q) return true;
      const info = infoAduan[d.id];
      return [d.kode, d.kategoriNama, info?.jenisKerusakan, d.alamat, info?.kecamatanNama]
        .some((v) => v?.toLowerCase().includes(q));
    })
    .sort((a, b) =>
      urutTerbaru
        ? new Date(b.dibuatPada).getTime() - new Date(a.dibuatPada).getTime()
        : b.skorPrioritas - a.skorPrioritas,
    );

  const petugasAktif = React.useMemo(() => petugas.filter((p) => p.aktif), [petugas]);

  const daftarUntukModal = React.useMemo(() => {
    if (!tugasTerima) return [];
    const kecAduan = infoAduan[tugasTerima.id]?.kecamatanNama ?? null;
    return petugasAktif
      .map((p) => ({
        id: p.id,
        nama: p.nama,
        kecamatanNama: p.kecamatanNama,
        tugasAktif: p.tugasAktif,
        disarankan: !!kecAduan && p.kecamatanNama === kecAduan,
      }))
      .sort(
        (x, y) =>
          Number(y.disarankan) - Number(x.disarankan) ||
          x.tugasAktif - y.tugasAktif ||
          x.nama.localeCompare(y.nama, "id"),
      );
  }, [tugasTerima, infoAduan, petugasAktif]);

  function lakukanTerima(petugasId: string) {
    if (!tugasTerima) return;
    const target = tugasTerima;
    const namaPetugas = petugasAktif.find((p) => p.id === petugasId)?.nama ?? "petugas";
    mulai(async () => {
      const h = await terimaTugaskan({ aduanId: target.id, petugasId });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      setTugasTerima(null);
      tampilkanToast({
        jenis: "sukses",
        pesan: `${target.kode} diterima dan ditugaskan ke ${namaPetugas}.`,
      });
      router.refresh();
    });
  }

  return (
    <HalamanOpd>
      <KepalaHalaman
        judul="Tugas Masuk"
        deskripsi="Aduan yang baru didisposisikan admin ke OPD Anda. Terima lalu tugaskan ke petugas lapangan, atau kembalikan jika bukan wewenang OPD."
      />

      {/* Toolbar pencarian, filter kategori & kecamatan, dan pengurut */}
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative w-full sm:w-[280px]">
          <span className="sr-only">Cari nomor aduan atau alamat</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
            strokeWidth={2}
            aria-hidden="true"
          />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nomor aduan atau alamat…"
            className="h-10 w-full rounded-control border border-border bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-border-control focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </label>
        <Select
          className="!w-[calc(50%-5px)] sm:!w-[188px] [&>button]:h-10"
          value={kategori}
          placeholder="Kategori: Semua"
          onValueChange={setKategori}
          options={[{ value: "", label: "Kategori: Semua" }, ...kategoriAda.map((k) => ({ value: k, label: k }))]}
        />
        <Select
          className="!w-[calc(50%-5px)] sm:!w-[192px] [&>button]:h-10"
          value={kecamatan}
          placeholder="Kecamatan: Semua"
          onValueChange={setKecamatan}
          options={[{ value: "", label: "Kecamatan: Semua" }, ...kecamatanAda.map((k) => ({ value: k, label: k }))]}
        />
        <MenuUrutan
          ukuran="sedang"
          className="w-full sm:ml-auto sm:w-auto"
          nilai={urutTerbaru ? "terbaru" : "skor"}
          onPilih={(v) => setUrutTerbaru(v === "terbaru")}
          opsi={[{ value: "skor", label: "Skor prioritas", panjang: "Skor prioritas tertinggi" }, { value: "terbaru", label: "Waktu terbaru", panjang: "Waktu terbaru" }]}
        />
      </div>

      {/* Daftar kartu tugas masuk */}
      {tersaring.length === 0 ? (
        <div className={KELAS_KARTU}>
          <EmptyState
            ikon={<Inbox className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
            judul={daftar.length === 0 ? "Tidak ada tugas masuk" : "Tidak ada tugas yang cocok"}
            deskripsi={
              daftar.length === 0
                ? "Semua disposisi dari Admin Kota sudah diterima atau belum ada aduan baru untuk OPD Anda."
                : "Coba ubah kata kunci pencarian atau setel ulang filter di atas."
            }
          />
        </div>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {tersaring.map((t, i) => {
            const info = infoAduan[t.id];
            const lokasi = [t.alamat, info?.kecamatanNama ? `Kec. ${info.kecamatanNama}` : null]
              .filter(Boolean)
              .join(", ");
            return (
              <li
                key={t.id}
                style={gayaBarisMasuk(i)}
                className={cn(
                  KELAS_KARTU,
                  "animate-[aduhai-muncul_320ms_var(--ease-out)_both] p-4 transition-shadow hover:shadow-card sm:px-5 sm:py-4",
                )}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <span className="flex h-[64px] w-[84px] shrink-0 sm:h-[76px] sm:w-[104px] items-center justify-center overflow-hidden rounded-control bg-subtle text-fg-muted ring-1 ring-inset ring-border">
                      {info?.fotoUrl ? (
                        <TombolFotoZoom
                          foto={[{ src: info.fotoUrl, label: `Foto laporan ${t.kode}` }]}
                          ariaLabel={`Perbesar foto ${t.kode}`}
                          className="block h-full w-full"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={info.fotoUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" />
                        </TombolFotoZoom>
                      ) : (
                        <Camera className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <JudulAduan as="h2" kategori={t.kategoriNama} jenis={info?.jenisKerusakan} laporanUlang={info?.laporanUlang} kelasJudul="text-[16px] font-semibold" />
                        <span className="shrink-0 pt-0.5 text-[12px] text-fg-muted lg:hidden">
                          {waktuRelatif(t.dibuatPada).replace(" yang lalu", " lalu")}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <PilPrioritasOpd skor={t.skorPrioritas} lengkap />
                        <Badge tone="info">Baru didisposisikan</Badge>
                      </div>
                      <p className="mt-1 text-[13.5px] text-fg-muted">
                        {t.kode}
                        {lokasi ? ` · ${lokasi}` : ""}
                      </p>
                      <p className="mt-1 text-[13.5px] font-medium text-fg">
                        <TargetBatas target={t.targetSelesai} hariIni={hariIni} />
                      </p>
                      {t.catatanDisposisi && (
                        <p className="mt-1 text-[13px] text-fg-muted">
                          Catatan admin: <span className="italic text-fg-muted-strong">“{t.catatanDisposisi}”</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-stretch gap-2 lg:items-end">
                    <span className="hidden text-[12px] text-fg-muted lg:block">
                      {waktuRelatif(t.dibuatPada).replace(" yang lalu", " lalu")}
                    </span>
                    {/* HP: tombol utama lebar penuh di atas, dua tombol sekunder berdampingan. */}
                    <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-nowrap lg:items-center">
                      <Button className="col-span-2 lg:order-3" onClick={() => setTugasTerima(t)}>
                        <Check className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                        Terima &amp; tugaskan
                      </Button>
                      <Link
                        href={`/opd/tugas/${t.id}?dari=tugas-masuk`}
                        className="inline-flex h-10 items-center justify-center rounded-control border border-border bg-card px-4 text-[14px] font-medium text-fg transition-[background-color,border-color,transform] duration-[var(--duration-cepat)] hover:border-border-control hover:bg-subtle active:scale-[0.97] lg:order-2"
                      >
                        Lihat Detail
                      </Link>
                      <Button variant="sekunder" className="lg:order-1" onClick={() => setTugasKembalikan(t)}>
                        Kembalikan
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Catatan aturan batas waktu */}
      <div className="flex items-center gap-2.5 rounded-control border border-border bg-subtle/70 px-4 py-3 text-[13px] text-fg-muted-strong">
        <Info className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
        <span>
          Batas waktu mulai dihitung sejak disposisi. Mengembalikan disposisi wajib disertai alasan dan akan ditinjau admin.
        </span>
      </div>

      {/* Modal Terima & Tugaskan */}
      <ModalPilihPetugas
        terbuka={!!tugasTerima}
        onTutup={() => setTugasTerima(null)}
        judul="Terima & tugaskan"
        deskripsi={
          tugasTerima
            ? `${infoAduan[tugasTerima.id]?.jenisKerusakan ?? tugasTerima.kategoriNama}${
                infoAduan[tugasTerima.id]?.kecamatanNama ? ` · Kec. ${infoAduan[tugasTerima.id]?.kecamatanNama}` : ""
              } · Skor ${tugasTerima.skorPrioritas}/100. Pilih petugas lapangan; ia langsung menerima tugas di HP.`
            : ""
        }
        catatanBawah={`Bukan wewenang ${opd.singkatan}? Gunakan "Kembalikan Disposisi" di kartu tugas.`}
        labelKonfirmasi="Terima & tugaskan"
        daftarPetugas={daftarUntukModal}
        sedangMemproses={sibuk}
        onKonfirmasi={lakukanTerima}
      />

      {/* Modal Kembalikan Disposisi */}
      <DialogKembalikanDisposisi
        tugas={tugasKembalikan}
        opd={opd}
        opdLain={opdLain}
        onTutup={() => setTugasKembalikan(null)}
        onBerhasil={(kode) => {
          setTugasKembalikan(null);
          tampilkanToast({ jenis: "sukses", pesan: `Disposisi ${kode} dikembalikan ke Admin Kota.` });
          router.refresh();
        }}
      />
    </HalamanOpd>
  );
}

export function DialogKembalikanDisposisi({
  tugas,
  opd,
  opdLain,
  onTutup,
  onBerhasil,
}: {
  tugas: { id: string; kode: string } | null;
  opd: { nama: string; singkatan: string };
  opdLain: Array<{ id: string; nama: string; singkatan: string }>;
  onTutup: () => void;
  onBerhasil: (kode: string) => void;
}) {
  return (
    <IsiDialogKembalikan
      key={tugas?.id ?? "kosong"}
      tugas={tugas}
      opd={opd}
      opdLain={opdLain}
      onTutup={onTutup}
      onBerhasil={onBerhasil}
    />
  );
}

function IsiDialogKembalikan({
  tugas,
  opd,
  opdLain,
  onTutup,
  onBerhasil,
}: {
  tugas: { id: string; kode: string } | null;
  opd: { nama: string; singkatan: string };
  opdLain: Array<{ id: string; nama: string; singkatan: string }>;
  onTutup: () => void;
  onBerhasil: (kode: string) => void;
}) {
  const { tampilkanToast } = useToast();
  const [alasanPokok, setAlasanPokok] = React.useState(`Bukan wewenang ${opd.singkatan}`);
  const [saranOpdId, setSaranOpdId] = React.useState("");
  const [catatan, setCatatan] = React.useState("");
  const [sibuk, mulai] = React.useTransition();

  const alasanGabung = [alasanPokok, catatan.trim()].filter(Boolean).join(" — ");

  function kirim() {
    if (!tugas) return;
    const kode = tugas.kode;
    const id = tugas.id;
    mulai(async () => {
      const h = await kembalikan({
        aduanId: id,
        alasan: alasanGabung,
        saranOpdId: saranOpdId || undefined,
      });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      onBerhasil(kode);
    });
  }

  return (
    <ResponsiveDialog
      terbuka={!!tugas}
      onTutup={onTutup}
      judul={tugas ? `Kembalikan disposisi ${tugas.kode}?` : "Kembalikan disposisi?"}
      deskripsi={`Gunakan jika aduan bukan wewenang ${opd.nama}. Admin akan meninjau dan mendisposisikan ulang.`}
      ukuran="md"
      footer={
        <>
          <Button variant="sekunder" onClick={onTutup} disabled={sibuk}>
            Batal
          </Button>
          <Button loading={sibuk} disabled={alasanGabung.length < 5} onClick={kirim}>
            Kembalikan ke Admin
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField label="Alasan (wajib)" htmlFor="alasan-kembalikan" required>
          <Select
            id="alasan-kembalikan"
            value={alasanPokok}
            onValueChange={setAlasanPokok}
            options={[
              { value: `Bukan wewenang ${opd.singkatan}`, label: `Bukan wewenang ${opd.singkatan}` },
              { value: "Aset milik instansi vertikal / provinsi", label: "Aset milik instansi vertikal / provinsi" },
              { value: "Lokasi berada di luar wilayah kerja", label: "Lokasi berada di luar wilayah kerja" },
              { value: "Data lokasi atau foto belum jelas", label: "Data lokasi atau foto belum jelas" },
            ]}
          />
        </FormField>

        <FormField label="Saran OPD yang tepat" htmlFor="saran-opd-kembalikan">
          <Select
            id="saran-opd-kembalikan"
            value={saranOpdId}
            onValueChange={setSaranOpdId}
            placeholder="Pilih OPD saran (opsional)"
            options={[
              { value: "", label: "Tidak memberi saran OPD" },
              ...opdLain.map((o) => ({ value: o.id, label: `${o.nama} (${o.singkatan})` })),
            ]}
          />
        </FormField>

        <FormField label="Catatan untuk admin" htmlFor="catatan-kembalikan">
          <Textarea
            id="catatan-kembalikan"
            value={catatan}
            maxLength={400}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Jelaskan singkat alasan pengembalian (mis. tiang PJU dikelola Dishub)…"
          />
        </FormField>

        <div className="flex items-start gap-2.5 rounded-control bg-subtle px-3.5 py-2.5 text-[12.5px] text-fg-muted-strong">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
          <span>
            Batas waktu {opd.singkatan} berhenti dihitung sejak dikembalikan. Tercatat di riwayat aduan.
          </span>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
