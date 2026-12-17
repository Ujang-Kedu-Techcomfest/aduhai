import { DaftarPendukung } from "./daftar-pendukung";
import { bacaAi } from "./baca-ai";
import { PetaTitik } from "./peta-titik";
import * as React from "react";
import {
  CheckCircle2,
  ImageOff,
  ShieldCheck,
  Star,
  XCircle,
  Check,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getTampilanStatus } from "@/lib/status-tampilan";
import { Badge, PrioritasBadge, StatusBadge, TombolFotoZoom, type FotoGaleri } from "@/components/ui";
import { UbahDisposisi } from "./ubah-disposisi";
import type { DetailAduan as Data } from "@/server/dal/admin-aduan";
import type { BuktiAduan } from "@/server/dal/verifikasi-bukti";
import { HalamanAdmin, KELAS_KARTU, KepalaHalaman } from "./halaman-admin";

const TGL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});
const JAM = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "Asia/Jakarta",
});

function Sub({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "mt-0.5 block text-[12.5px] font-normal text-fg-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Sisa hari ke target (WIB); null bila aduan sudah final atau tanpa target. */
function sisaTarget(target: string | null, status: string) {
  if (
    !target ||
    ["ditolak", "selesai", "selesai_terverifikasi"].includes(status)
  )
    return null;
  const hariIni = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const selisih = Math.round(
    (Date.parse(`${target}T00:00:00Z`) - Date.parse(`${hariIni}T00:00:00Z`)) /
      86_400_000,
  );
  if (selisih < 0) return { teks: `Terlambat ${-selisih} hari`, telat: true };
  if (selisih === 0) return { teks: "Jatuh tempo hari ini", telat: true };
  return { teks: `Sisa ${selisih} hari`, telat: false };
}

const WAKTU = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const PERAN: Record<string, string> = {
  admin: "Admin",
  operator: "Operator OPD",
  petugas: "Petugas",
  warga: "Warga",
};
const LABEL_CEK: Record<string, string> = {
  lokasi: "Lokasi cocok",
  perangkat: "Foto langsung dari kamera",
  akurasi: "Akurasi GPS",
  waktu: "Waktu tercatat server",
};

function Kartu({
  judul,
  ket,
  kanan,
  children,
  className,
}: {
  judul: string;
  ket?: string;
  kanan?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(KELAS_KARTU, "px-5 py-4", className)}>
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold text-fg">{judul}</h2>
          {ket && <p className="text-[12.5px] text-fg-muted">{ket}</p>}
        </div>
        {kanan}
      </header>
      {children}
    </section>
  );
}

function Foto({
  url,
  label,
  ket,
  terverifikasi,
  galeri,
  indeksAwal = 0,
}: {
  url: string | null;
  label: string;
  ket: string;
  terverifikasi?: boolean;
  galeri?: FotoGaleri[];
  indeksAwal?: number;
}) {
  return (
    <figure className="min-w-0">
      <div className="relative aspect-[4/3] overflow-hidden rounded-control bg-subtle ring-1 ring-inset ring-border">
        {url ? (
          <TombolFotoZoom
            foto={galeri && galeri.length > 0 ? galeri : [{ src: url, label }]}
            indeksAwal={galeri && galeri.length > 0 ? indeksAwal : 0}
            ariaLabel={`Perbesar ${label}`}
            className="block h-full w-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={label} className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
          </TombolFotoZoom>
        ) : (
          <span className="grid h-full w-full place-items-center text-fg-muted">
            <ImageOff
              className="h-6 w-6"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
        )}
        {terverifikasi && (
          <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11.5px] font-semibold text-status-sukses-fg shadow-sm">
            <ShieldCheck
              className="h-3.5 w-3.5"
              strokeWidth={2.25}
              aria-hidden="true"
            />
            Terverifikasi ADUHAI
          </span>
        )}
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-control bg-black/70 px-2 py-0.5 text-[11.5px] font-medium text-white">
          {label}
        </span>
      </div>
      <figcaption className="mt-1.5 text-[12px] text-fg-muted">
        {ket}
      </figcaption>
    </figure>
  );
}

function Info({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-fg-muted">{label}</dt>
      <dd className="text-[14px] font-semibold text-fg">{children}</dd>
    </div>
  );
}

/** 04 Detail Aduan (admin): ringkasan lengkap satu aduan, hanya-baca. */
export function DetailAduan({
  d,
  bukti,
  opdAktif = [],
}: {
  d: Data;
  bukti: BuktiAduan | null;
  opdAktif?: Array<{ id: string; nama: string }>;
}) {
  const utama = d.laporan.find((l) => l.peran === "utama") ?? d.laporan[0];
  const pendukung = d.laporan.filter((l) => l.peran === "pendukung");
  const lolos =
    bukti?.keputusan === "lolos" ||
    d.status === "selesai_terverifikasi" ||
    d.status === "selesai";
  const t = d.tanggapan;
  const totalTanggapan = t.beres + t.belumBeres;
  // Timeline runtut: riwayat status + kejadian yang tidak mengubah status (mulai dikerjakan oleh petugas).
  type Kejadian = {
    ke: (typeof d.riwayat)[number]["ke"];
    label?: string;
    oleh: string;
    tambahan?: string;
    catatan: string | null;
    dibuatPada: Date;
  };
  const idxTerimaTerakhir = d.riwayat.map((r) => r.ke === "dikerjakan" && r.dari === "didisposisikan").lastIndexOf(true);
  const kejadian: Kejadian[] = d.riwayat.map((r, i) => {
    const terimaOpd = r.ke === "dikerjakan" && r.dari === "didisposisikan";
    return {
      ke: r.ke,
      label: terimaOpd ? "Diterima OPD" : undefined,
      oleh: r.olehRole ? (PERAN[r.olehRole] ?? r.olehRole) : "Sistem",
      tambahan: terimaOpd && i === idxTerimaTerakhir && d.petugas ? `Ditugaskan ke ${d.petugas.nama}` : undefined,
      catatan: r.catatan,
      dibuatPada: new Date(r.dibuatPada),
    };
  });
  if (d.mulaiDikerjakanPada) {
    kejadian.push({
      ke: "dikerjakan",
      label: "Mulai Dikerjakan",
      oleh: d.petugas ? `Petugas · ${d.petugas.nama}` : "Petugas",
      tambahan: "Petugas tiba di lokasi dan memulai perbaikan",
      catatan: null,
      dibuatPada: new Date(d.mulaiDikerjakanPada),
    });
  }
  const riwayat = kejadian.sort((a, b) => b.dibuatPada.getTime() - a.dibuatPada.getTime());
  const jenisKerusakan = bacaAi(utama?.hasilAi).jenis;
  const sisa = sisaTarget(d.targetSelesai, d.status);
  const urlSebelum = bukti?.fotoSebelumUrl ?? utama?.fotoUrl ?? d.fotoAsal?.url ?? null;
  const galeriFoto: FotoGaleri[] = [];
  if (urlSebelum) galeriFoto.push({ src: urlSebelum, label: "Sebelum · foto warga" });
  if (bukti?.fotoUrl) galeriFoto.push({ src: bukti.fotoUrl, label: "Sesudah · foto petugas" });
  const peta = (
    <PetaTitik
      lat={d.titik.lat}
      lng={d.titik.lng}
      titikPetugas={bukti ? { ...bukti.titik, akurasiM: bukti.akurasiM } : null}
      titikPendukung={pendukung.map((x) => ({ ...x.titik, label: x.kode }))}
    />
  );

  return (
    <HalamanAdmin>
      <KepalaHalaman
        kembali={{ href: "/admin/aduan", label: "Daftar Aduan" }}
        judul={`${d.kode} · ${d.kategori.nama}`}
        deskripsi={[
          [d.alamat, d.kecamatanNama && `Kec. ${d.kecamatanNama}`]
            .filter(Boolean)
            .join(", ") || null,
          `Dilaporkan ${TGL.format(new Date(d.dibuatPada))}`,
          `1 laporan utama${pendukung.length ? ` + ${pendukung.length} pendukung` : ""}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        aksi={
          <div className="flex flex-wrap items-center gap-2">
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
            <StatusBadge status={d.status} />
          </div>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Kartu
            judul={bukti ? "Bukti sebelum–sesudah" : "Foto & lokasi laporan"}
            kanan={
              <span className="text-[12px] text-fg-muted">
                Wajah & pelat nomor diburamkan otomatis
              </span>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Foto
                url={urlSebelum}
                label="Sebelum · foto warga"
                ket={
                  utama
                    ? `Diambil ${WAKTU.format(new Date(utama.dibuatPada))}`
                    : "Belum ada foto"
                }
                galeri={galeriFoto}
                indeksAwal={0}
              />
              {bukti && (
                <Foto
                  url={bukti.fotoUrl}
                  label="Sesudah · foto petugas"
                  ket={[
                    `Diambil langsung dari kamera · ${WAKTU.format(new Date(bukti.diambilPada))}`,
                    bukti.jarakM != null
                      ? `${Math.round(bukti.jarakM)} m dari titik aduan`
                      : null,
                    bukti.akurasiM != null
                      ? `GPS ±${Math.round(bukti.akurasiM)} m`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  terverifikasi={lolos}
                  galeri={galeriFoto}
                  indeksAwal={urlSebelum ? 1 : 0}
                />
              )}
              {!bukti && (
                <div className="flex flex-col">
                  <div className="aspect-[4/3]">{peta}</div>
                  <p className="mt-2 text-[12.5px] text-fg-muted">
                    {[d.alamat, d.kecamatanNama && `Kec. ${d.kecamatanNama}`]
                      .filter(Boolean)
                      .join(", ") || "Alamat belum terisi"}
                  </p>
                </div>
              )}
            </div>
          </Kartu>

          {bukti && (
            <Kartu
              judul="Lokasi"
              ket={
                [d.alamat, d.kecamatanNama && `Kec. ${d.kecamatanNama}`]
                  .filter(Boolean)
                  .join(", ") || undefined
              }
            >
              <div className="h-[300px]">{peta}</div>
            </Kartu>
          )}

          {bukti && (
            <Kartu
              judul="Hasil verifikasi bukti"
              kanan={
                <Badge
                  tone={
                    lolos
                      ? "sukses"
                      : bukti.keputusan === "gagal"
                        ? "bahaya"
                        : "menunggu"
                  }
                >
                  {lolos
                    ? "Lolos verifikasi"
                    : bukti.keputusan === "gagal"
                      ? "Tidak lolos"
                      : "Sedang diperiksa"}
                </Badge>
              }
            >
              <ul className="divide-y divide-border">
                {bukti.cek.map((c) => (
                  <BarisCek
                    key={c.kode}
                    sumber="Sistem"
                    judul={LABEL_CEK[c.kode] ?? c.kode}
                    ket={c.pesan}
                    lolos={c.lolos}
                  />
                ))}
                {bukti.ai && (
                  <BarisCek
                    sumber="AI"
                    judul="Perbaikan terlihat"
                    ket={`${bukti.ai.catatan} · keyakinan: ${bukti.ai.keyakinan >= 0.8 ? "Tinggi" : bukti.ai.keyakinan >= 0.5 ? "Sedang" : "Rendah"}`}
                    lolos={
                      bukti.ai.perbaikanTerlihat && !bukti.ai.indikasiEditan
                    }
                  />
                )}
                {bukti.cek.length === 0 && !bukti.ai && (
                  <li className="py-3 text-[13.5px] text-fg-muted">
                    Belum ada hasil pemeriksaan.
                  </li>
                )}
              </ul>
              <p className="mt-2 text-[12px] text-fg-muted">
                Catatan: AI menilai apakah perbaikan terlihat, bukan menjamin
                keaslian foto. Keaslian dijaga sistem lewat foto langsung dari
                kamera, GPS, dan waktu server.
              </p>
            </Kartu>
          )}

          <Kartu judul="Tanggapan warga">
            {totalTanggapan === 0 ? (
              <p className="text-[13.5px] text-fg-muted">
                Belum ada tanggapan warga.
              </p>
            ) : (
              <>
                <dl className="grid grid-cols-3 gap-4">
                  <Info label="Sudah beres">{t.beres} warga</Info>
                  <Info label="Belum beres">{t.belumBeres} warga</Info>
                  <Info label="Kepuasan warga">
                    {t.rataBintang === null ? (
                      "–"
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Star
                          className="h-4 w-4 fill-accent-gold text-accent-gold"
                          aria-hidden="true"
                        />
                        {t.rataBintang.toLocaleString("id-ID")} / 5
                      </span>
                    )}
                  </Info>
                </dl>
                <div
                  className="mt-3 h-2 overflow-hidden rounded-full bg-subtle"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${(t.beres / totalTanggapan) * 100}%` }}
                  />
                </div>
              </>
            )}
          </Kartu>

          <Kartu judul="Informasi aduan">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
              <Info label="Kategori">{d.kategori.nama}</Info>
              <Info label="Jenis kerusakan">{jenisKerusakan ?? "–"}</Info>
              <Info label="Keparahan">{d.keparahan} dari 5</Info>
              <Info label="Skor prioritas">
                {/* Komponen klien: tingkat dihitung dari ambang aktif (context), aman di Server Component. */}
                <PrioritasBadge skor={d.skorPrioritas} />
              </Info>
              <Info label="OPD penanggung jawab">
                {d.opd?.nama ?? "Belum didisposisikan"}
              </Info>
              <Info label="Petugas">{d.petugas?.nama ?? "Belum diambil"}</Info>
              <Info label="Dilaporkan">
                {TGL.format(new Date(d.dibuatPada))}
                <Sub>
                  {JAM.format(new Date(d.dibuatPada)).replace(/\./g, ":")} WIB
                </Sub>
              </Info>
              <Info label="Target selesai">
                {d.targetSelesai
                  ? TGL.format(new Date(`${d.targetSelesai}T00:00:00+07:00`))
                  : "–"}
                {sisa && (
                  <Sub
                    className={
                      sisa.telat
                        ? "font-semibold text-status-bahaya-fg"
                        : undefined
                    }
                  >
                    {sisa.teks}
                  </Sub>
                )}
              </Info>
              <Info label="Pelapor">
                {d.laporan.length} warga
                <Sub>
                  Disamarkan · 1 utama
                  {pendukung.length ? ` + ${pendukung.length} pendukung` : ""}
                </Sub>
              </Info>
              <Info label="Kecamatan">{d.kecamatanNama ?? "–"}</Info>
              <Info label="Koordinat">
                <a
                  href={`https://www.google.com/maps?q=${d.titik.lat},${d.titik.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tabular-nums text-brand hover:underline"
                >
                  {d.titik.lat.toFixed(6)}, {d.titik.lng.toFixed(6)}
                </a>
              </Info>
            </dl>
            {utama?.deskripsi && (
              <div className="mt-5">
                <p className="text-[12.5px] text-fg-muted">Deskripsi pelapor</p>
                <p className="mt-1.5 rounded-control bg-page px-3.5 py-3 text-[14px] leading-relaxed text-fg">
                  {utama.deskripsi}
                </p>
              </div>
            )}
          </Kartu>

          {pendukung.length > 0 && (
            <Kartu
              judul={`Laporan pendukung (${pendukung.length})`}
              kanan={
                <span className="text-[12px] text-fg-muted">Radius 20 m</span>
              }
              ket="Digabung ke aduan ini karena berada di lokasi yang sama dan jenis kerusakannya sama."
            >
              <DaftarPendukung d={d} />
            </Kartu>
          )}
        </div>

        <Kartu
          judul="Timeline aduan"
          ket="Sama dengan yang dilihat publik. Jejak audit tidak dapat diubah atau dihapus oleh siapa pun, termasuk admin."
          className="xl:sticky xl:top-6"
        >
          {riwayat.length === 0 ? (
            <p className="text-[13.5px] text-fg-muted">Belum ada riwayat.</p>
          ) : (
            <ol className="mt-2">
              {riwayat.map((r, i) => {
                const st = getTampilanStatus(r.ke);
                // Terbaru = posisi sekarang (navy + halo); hijau hanya bila aduan sudah selesai. Langkah lampau: navy + centang.
                const sekarang = i === 0;
                const terakhir = i === riwayat.length - 1;
                const beres = sekarang && (r.ke === "selesai" || r.ke === "selesai_terverifikasi");
                return (
                  <li key={`${r.ke}-${i}`} className="grid grid-cols-[22px_minmax(0,1fr)] gap-x-3.5" aria-current={sekarang ? "step" : undefined}>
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
                    <div className={cn("min-w-0", !terakhir && "pb-6")}>
                      <div className="flex min-h-[26px] flex-wrap items-center gap-x-2 gap-y-1">
                        <Badge tone={st.varian}>{r.label ?? st.label}</Badge>
                        {sekarang && <span className="text-[11.5px] font-semibold uppercase tracking-wide text-fg-muted">Terkini</span>}
                      </div>
                      <p className="mt-1 text-[12.5px] text-fg-muted">
                        <span className="font-medium text-fg-muted-strong">{r.oleh}</span>
                        {" · "}
                        {WAKTU.format(r.dibuatPada)}
                      </p>
                      {r.tambahan && <p className="mt-1 text-[13px] font-medium text-fg">{r.tambahan}</p>}
                      {r.catatan && (
                        <p className="mt-2 rounded-control border-l-2 border-border bg-page py-2 pl-3 pr-3 text-[13px] leading-relaxed text-fg-muted-strong">
                          {r.catatan}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Kartu>
      </div>
    </HalamanAdmin>
  );
}

function BarisCek({
  sumber,
  judul,
  ket,
  lolos,
}: {
  sumber: string;
  judul: string;
  ket: string;
  lolos: boolean;
}) {
  const Ikon = lolos ? CheckCircle2 : XCircle;
  return (
    <li className="flex items-start gap-3 py-3">
      <Ikon
        className={cn(
          "mt-0.5 h-5 w-5 shrink-0",
          lolos ? "text-status-sukses-fg" : "text-status-bahaya-fg",
        )}
        strokeWidth={2}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[14px] font-medium text-fg">
          <span className="rounded bg-subtle px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted-strong">
            {sumber}
          </span>
          {judul}
        </p>
        <p className="text-[12.5px] text-fg-muted">{ket}</p>
      </div>
      <Badge tone={lolos ? "sukses" : "bahaya"}>
        {lolos ? "Lolos" : "Gagal"}
      </Badge>
    </li>
  );
}
