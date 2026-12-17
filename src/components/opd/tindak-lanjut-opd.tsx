"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Camera, CheckCircle2, Info, RotateCcw, Search } from "lucide-react";
import { gantiPetugasAksi, tindaklanjutiKendalaAksi } from "@/app/opd/actions";
import { cn } from "@/lib/cn";
import { Badge, Button, EmptyState, TombolFotoZoom, useToast } from "@/components/ui";
import type { PetugasOpd } from "@/server/dal/akun-dinas";
import type { ItemKendala } from "@/server/dal/kendala";
import type { TindakLanjutOpd } from "@/server/dal/opd-tugas";
import type { InfoTampilanAduan } from "@/server/dal/opd-tampilan";
import {
  HalamanOpd,
  KELAS_KARTU,
  KepalaHalaman,
  ModalPilihPetugas,
  PilPrioritasOpd,
  gayaBarisMasuk,
} from "./halaman-opd";

const TGL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

const LABEL_ALASAN_KENDALA: Record<string, string> = {
  menunggu_material: "Menunggu material",
  cuaca: "Terkendala cuaca",
  koordinasi_dinas: "Perlu koordinasi dinas lain",
  lainnya: "Kendala lapangan",
};

/** 05 Perlu Tindak Lanjut Operator OPD (Figma `Hi-fi / Operator / 05 Perlu Tindak Lanjut`). */
export function PerluTindakLanjutOpd({
  daftar,
  kendala,
  infoAduan,
  petugas,
}: {
  daftar: TindakLanjutOpd[];
  kendala: ItemKendala[];
  infoAduan: Record<string, InfoTampilanAduan>;
  petugas: PetugasOpd[];
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [cari, setCari] = React.useState("");
  const [tab, setTab] = React.useState<"foto_ulang" | "kendala">("foto_ulang");
  const [tugaskanUlang, setTugaskanUlang] = React.useState<TindakLanjutOpd | null>(null);
  const [sibuk, mulai] = React.useTransition();

  const q = cari.trim().toLowerCase();
  const fotoTersaring = daftar.filter((d) => {
    if (!q) return true;
    const info = infoAduan[d.aduanId];
    return [d.kode, d.kategoriNama, info?.jenisKerusakan, d.alamat, d.petugasNama, d.catatanAdmin]
      .some((v) => v?.toLowerCase().includes(q));
  });

  const kendalaTersaring = kendala.filter(
    (k) =>
      !q ||
      [k.aduan.kode, k.aduan.kategoriNama, k.petugasNama, k.catatan].some((v) => v?.toLowerCase().includes(q)),
  );

  const petugasAktif = React.useMemo(() => petugas.filter((p) => p.aktif), [petugas]);

  const daftarUntukModal = React.useMemo(() => {
    if (!tugaskanUlang) return [];
    const kec = infoAduan[tugaskanUlang.aduanId]?.kecamatanNama ?? null;
    return petugasAktif
      .map((p) => ({
        id: p.id,
        nama: p.nama,
        kecamatanNama: p.kecamatanNama,
        tugasAktif: p.tugasAktif,
        disarankan: !!kec && p.kecamatanNama === kec,
      }))
      .sort(
        (x, y) =>
          Number(y.disarankan) - Number(x.disarankan) ||
          x.tugasAktif - y.tugasAktif ||
          x.nama.localeCompare(y.nama, "id"),
      );
  }, [tugaskanUlang, infoAduan, petugasAktif]);

  function lakukanTugaskanUlang(petugasId: string) {
    if (!tugaskanUlang) return;
    const item = tugaskanUlang;
    const nama = petugasAktif.find((p) => p.id === petugasId)?.nama ?? "petugas";
    mulai(async () => {
      const h = await gantiPetugasAksi({ aduanId: item.aduanId, petugasId });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      setTugaskanUlang(null);
      tampilkanToast({
        jenis: "sukses",
        pesan: `${item.kode} ditugaskan kembali ke ${nama} untuk pengambilan foto ulang.`,
      });
      router.refresh();
    });
  }

  function tandaiKendala(id: string, kode: string) {
    mulai(async () => {
      const h = await tindaklanjutiKendalaAksi({ kendalaId: id });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: `Kendala pada ${kode} ditandai sudah ditindaklanjuti.` });
      router.refresh();
    });
  }

  return (
    <HalamanOpd>
      <KepalaHalaman
        judul="Perlu Tindak Lanjut"
        deskripsi="Aduan yang foto buktinya diminta ulang oleh admin dan perlu segera dikerjakan."
      />

      {/* Toolbar cari + pil tab */}
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative w-full sm:w-[272px]">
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

        <div role="group" aria-label="Kategori tindak lanjut" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={tab === "foto_ulang"}
            onClick={() => setTab("foto_ulang")}
            className={cn(
              "inline-flex h-10 cursor-pointer items-center rounded-full border px-3.5 text-[13px] font-medium transition-colors",
              tab === "foto_ulang"
                ? "border-brand bg-brand font-semibold text-fg-inverse"
                : "border-border bg-card text-fg hover:border-border-control hover:bg-subtle",
            )}
          >
            Minta foto ulang ({daftar.length})
          </button>
          {kendala.length > 0 && (
            <button
              type="button"
              aria-pressed={tab === "kendala"}
              onClick={() => setTab("kendala")}
              className={cn(
                "inline-flex h-10 cursor-pointer items-center rounded-full border px-3.5 text-[13px] font-medium transition-colors",
                tab === "kendala"
                  ? "border-brand bg-brand font-semibold text-fg-inverse"
                  : "border-border bg-card text-fg hover:border-border-control hover:bg-subtle",
              )}
            >
              Kendala petugas ({kendala.length})
            </button>
          )}
        </div>
      </div>

      {/* Catatan aturan */}
      <div className="flex items-center gap-2.5 rounded-control border border-border bg-subtle/70 px-4 py-3 text-[13px] text-fg-muted-strong">
        <Info className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
        <span>
          {tab === "foto_ulang"
            ? "Admin meminta foto ulang bila AI ragu dan admin menilai bukti belum cukup. Tugaskan kembali ke petugas."
            : "Laporan kendala dikirim petugas lapangan dari HP. Anda dapat menindaklanjuti atau mengajukan perpanjangan waktu."}
        </span>
      </div>

      {tab === "foto_ulang" ? (
        fotoTersaring.length === 0 ? (
          <div className={KELAS_KARTU}>
            <EmptyState
              ikon={<RotateCcw className="h-6 w-6" strokeWidth={2} aria-hidden="true" />}
              judul={daftar.length === 0 ? "Tidak ada permintaan foto ulang" : "Tidak ada hasil yang cocok"}
              deskripsi={
                daftar.length === 0
                  ? "Seluruh bukti foto yang dikirim petugas telah lolos atau sedang diperiksa."
                  : "Coba ubah kata kunci pencarian di atas."
              }
            />
          </div>
        ) : (
          <ul className="flex flex-col gap-3.5">
            {fotoTersaring.map((d, i) => {
              const info = infoAduan[d.aduanId];
              const judul = info?.jenisKerusakan ?? d.kategoriNama;
              return (
                <li
                  key={d.aduanId}
                  style={gayaBarisMasuk(i)}
                  className={cn(KELAS_KARTU, "animate-[aduhai-muncul_320ms_var(--ease-out)_both] p-4 sm:px-5")}
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <span className="flex h-[76px] w-[104px] shrink-0 items-center justify-center overflow-hidden rounded-control bg-subtle text-fg-muted ring-1 ring-inset ring-border">
                        {info?.fotoUrl ? (
                          <TombolFotoZoom
                            foto={[{ src: info.fotoUrl, label: `Foto laporan ${d.kode}` }]}
                            ariaLabel={`Perbesar foto ${d.kode}`}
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
                        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-fg-muted">
                          Minta foto ulang
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2">
                          <h2 className="text-[16px] font-semibold text-fg">
                            {d.kode} · {judul}
                          </h2>
                          <PilPrioritasOpd skor={d.skor} lengkap />
                        </div>
                        <p className="mt-1 text-[13.5px] text-fg-muted-strong">
                          Admin: {d.catatanAdmin ?? "Foto bukti perlu diambil ulang dari sudut yang sama dengan foto sebelum."}
                        </p>
                        <p className="mt-1 text-[13px] text-fg-muted">
                          {d.targetSelesai
                            ? `Foto ulang sebelum ${TGL.format(new Date(`${d.targetSelesai}T00:00:00+07:00`))}`
                            : "Segera ambil foto ulang"}
                          {d.petugasNama ? ` · petugas ${d.petugasNama}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                      <Link
                        href={`/opd/tugas/${d.aduanId}?dari=tindak-lanjut`}
                        className="inline-flex h-10 items-center justify-center rounded-control border border-border bg-card px-4 text-[14px] font-medium text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.97]"
                      >
                        Lihat Detail
                      </Link>
                      <Button onClick={() => setTugaskanUlang(d)}>
                        <Camera className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                        Tugaskan ulang
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <ul className="flex flex-col gap-3.5">
          {kendalaTersaring.map((k, i) => (
            <li
              key={k.id}
              style={gayaBarisMasuk(i)}
              className={cn(KELAS_KARTU, "animate-[aduhai-muncul_320ms_var(--ease-out)_both] p-4 sm:px-5")}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-attention-fg" strokeWidth={2} aria-hidden="true" />
                    <h2 className="text-[15.5px] font-semibold text-fg">
                      {k.aduan.kode} · {k.aduan.kategoriNama}
                    </h2>
                    <Badge tone="menunggu">{LABEL_ALASAN_KENDALA[k.alasan] ?? k.alasan}</Badge>
                    {k.usulanHari && <Badge tone="info">Usulan +{k.usulanHari} hari</Badge>}
                  </div>
                  <p className="mt-1 text-[13.5px] text-fg-muted-strong">“{k.catatan}”</p>
                  <p className="mt-1 text-[12.5px] text-fg-muted">Dilaporkan oleh petugas {k.petugasNama}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/opd/tugas/${k.aduan.id}?dari=tindak-lanjut`}
                    className="inline-flex h-10 items-center justify-center rounded-control border border-border bg-card px-4 text-[14px] font-medium text-fg hover:bg-subtle"
                  >
                    Buka Tugas
                  </Link>
                  <Button loading={sibuk} onClick={() => tandaiKendala(k.id, k.aduan.kode)}>
                    <CheckCircle2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    Tandai ditindaklanjuti
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ModalPilihPetugas
        terbuka={!!tugaskanUlang}
        onTutup={() => setTugaskanUlang(null)}
        judul="Tugaskan ulang pengambilan foto"
        deskripsi={
          tugaskanUlang
            ? `${tugaskanUlang.kode} · ${infoAduan[tugaskanUlang.aduanId]?.jenisKerusakan ?? tugaskanUlang.kategoriNama}. Petugas terpilih akan menerima instruksi foto ulang di HP.`
            : ""
        }
        labelKonfirmasi="Tugaskan ulang"
        daftarPetugas={daftarUntukModal}
        sedangMemproses={sibuk}
        onKonfirmasi={lakukanTugaskanUlang}
      />
    </HalamanOpd>
  );
}
