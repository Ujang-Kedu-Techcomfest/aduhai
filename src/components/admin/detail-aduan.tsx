import * as React from "react";
import { CheckCircle2, ImageOff, ShieldCheck, Star, XCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { getTampilanStatus } from "@/lib/status-tampilan";
import { Badge, PrioritasBadge, StatusBadge } from "@/components/ui";
import { UbahDisposisi } from "./ubah-disposisi";
import type { DetailAduan as Data } from "@/server/dal/admin-aduan";
import type { BuktiAduan } from "@/server/dal/verifikasi-bukti";
import { HalamanAdmin, KELAS_KARTU, KepalaHalaman } from "./halaman-admin";

const TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

const PERAN: Record<string, string> = { admin: "Admin", operator: "Operator OPD", petugas: "Petugas", warga: "Warga" };
const LABEL_CEK: Record<string, string> = { lokasi: "Lokasi cocok", perangkat: "Foto langsung dari kamera", akurasi: "Akurasi GPS", waktu: "Waktu tercatat server" };

function Kartu({ judul, ket, kanan, children, className }: { judul: string; ket?: string; kanan?: React.ReactNode; children: React.ReactNode; className?: string }) {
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

function Foto({ url, label, ket, terverifikasi }: { url: string | null; label: string; ket: string; terverifikasi?: boolean }) {
  return (
    <figure className="min-w-0">
      <div className="relative aspect-[4/3] overflow-hidden rounded-control bg-subtle ring-1 ring-inset ring-border">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="grid h-full w-full place-items-center text-fg-muted">
            <ImageOff className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
        )}
        {terverifikasi && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11.5px] font-semibold text-status-sukses-fg shadow-sm">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
            Terverifikasi ADUHAI
          </span>
        )}
        <span className="absolute bottom-2.5 left-2.5 rounded-control bg-black/70 px-2 py-0.5 text-[11.5px] font-medium text-white">{label}</span>
      </div>
      <figcaption className="mt-1.5 text-[12px] text-fg-muted">{ket}</figcaption>
    </figure>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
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
  const lolos = bukti?.keputusan === "lolos" || d.status === "selesai_terverifikasi" || d.status === "selesai";
  const t = d.tanggapan;
  const totalTanggapan = t.beres + t.belumBeres;
  const riwayat = [...d.riwayat].reverse();

  return (
    <HalamanAdmin>
      <KepalaHalaman
        kembali={{ href: "/admin/aduan", label: "Daftar Aduan" }}
        judul={`${d.kode} · ${d.kategori.nama}`}
        deskripsi={[
          [d.alamat, d.kecamatanNama && `Kec. ${d.kecamatanNama}`].filter(Boolean).join(", ") || null,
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
          <Kartu judul={bukti ? "Bukti sebelum–sesudah" : "Foto laporan"} kanan={<span className="text-[12px] text-fg-muted">Wajah & pelat nomor diburamkan otomatis</span>}>
            <div className={cn("grid gap-4", bukti ? "sm:grid-cols-2" : "max-w-xl")}>
              <Foto
                url={bukti?.fotoSebelumUrl ?? utama?.fotoUrl ?? null}
                label="Sebelum · foto warga"
                ket={utama ? `Diambil ${WAKTU.format(new Date(utama.dibuatPada))}` : "Belum ada foto"}
              />
              {bukti && (
                <Foto
                  url={bukti.fotoUrl}
                  label="Sesudah · foto petugas"
                  ket={`Diambil langsung dari kamera · ${WAKTU.format(new Date(bukti.diambilPada))}`}
                  terverifikasi={lolos}
                />
              )}
            </div>
          </Kartu>

          {bukti && (
            <Kartu
              judul="Hasil verifikasi bukti"
              kanan={
                <Badge tone={lolos ? "sukses" : bukti.keputusan === "gagal" ? "bahaya" : "menunggu"}>
                  {lolos ? "Lolos verifikasi" : bukti.keputusan === "gagal" ? "Tidak lolos" : "Sedang diperiksa"}
                </Badge>
              }
            >
              <ul className="divide-y divide-border">
                {bukti.cek.map((c) => (
                  <BarisCek key={c.kode} sumber="Sistem" judul={LABEL_CEK[c.kode] ?? c.kode} ket={c.pesan} lolos={c.lolos} />
                ))}
                {bukti.ai && (
                  <BarisCek
                    sumber="AI"
                    judul="Perbaikan terlihat"
                    ket={`${bukti.ai.catatan} · keyakinan: ${bukti.ai.keyakinan >= 0.8 ? "Tinggi" : bukti.ai.keyakinan >= 0.5 ? "Sedang" : "Rendah"}`}
                    lolos={bukti.ai.perbaikanTerlihat && !bukti.ai.indikasiEditan}
                  />
                )}
                {bukti.cek.length === 0 && !bukti.ai && <li className="py-3 text-[13.5px] text-fg-muted">Belum ada hasil pemeriksaan.</li>}
              </ul>
              <p className="mt-2 text-[12px] text-fg-muted">
                Catatan: AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto. Keaslian dijaga sistem lewat foto langsung dari kamera, GPS, dan waktu server.
              </p>
            </Kartu>
          )}

          <Kartu judul="Tanggapan warga">
            {totalTanggapan === 0 ? (
              <p className="text-[13.5px] text-fg-muted">Belum ada tanggapan warga.</p>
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
                        <Star className="h-4 w-4 fill-accent-gold text-accent-gold" aria-hidden="true" />
                        {t.rataBintang.toLocaleString("id-ID")} / 5
                      </span>
                    )}
                  </Info>
                </dl>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(t.beres / totalTanggapan) * 100}%` }} />
                </div>
              </>
            )}
          </Kartu>

          <Kartu judul="Informasi aduan">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
              <Info label="Kategori">{d.kategori.nama}</Info>
              <Info label="Keparahan">{d.keparahan} dari 5</Info>
              <Info label="Skor prioritas">
                {/* Komponen klien: tingkat dihitung dari ambang aktif (context), aman di Server Component. */}
                <PrioritasBadge skor={d.skorPrioritas} />
              </Info>
              <Info label="OPD penanggung jawab">{d.opd?.nama ?? "Belum didisposisikan"}</Info>
              <Info label="Diambil oleh">{d.petugas?.nama ?? "–"}</Info>
              <Info label="Target selesai">{d.targetSelesai ? TGL.format(new Date(`${d.targetSelesai}T00:00:00+07:00`)) : "–"}</Info>
              <Info label="Pelapor">
                Disamarkan · 1 utama{pendukung.length ? ` + ${pendukung.length} pendukung` : ""}
              </Info>
              <Info label="Lokasi">{[d.alamat, d.kecamatanNama && `Kec. ${d.kecamatanNama}`].filter(Boolean).join(", ") || "–"}</Info>
              <Info label="Koordinat">
                <a
                  href={`https://www.openstreetmap.org/?mlat=${d.titik.lat}&mlon=${d.titik.lng}#map=18/${d.titik.lat}/${d.titik.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tabular-nums text-brand hover:underline"
                >
                  {d.titik.lat.toFixed(5)}, {d.titik.lng.toFixed(5)}
                </a>
              </Info>
            </dl>
            {utama?.deskripsi && <p className="mt-4 rounded-control bg-page px-3 py-2.5 text-[13.5px] text-fg-muted-strong">{utama.deskripsi}</p>}
          </Kartu>

          {pendukung.length > 0 && (
            <Kartu judul={`Laporan pendukung (${pendukung.length})`} ket="Digabung ke aduan ini karena berada di lokasi yang sama dan jenis kerusakannya sama.">
              <ul className="divide-y divide-border">
                {pendukung.map((l) => (
                  <li key={l.kode} className="flex gap-3 py-3">
                    <span className="h-14 w-14 shrink-0 overflow-hidden rounded-control bg-subtle ring-1 ring-inset ring-border">
                      {l.fotoUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={l.fotoUrl} alt="" className="h-full w-full object-cover" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-fg">{l.kode}</p>
                      <p className="text-[12px] text-fg-muted">{WAKTU.format(new Date(l.dibuatPada))}</p>
                      {l.deskripsi && <p className="mt-0.5 text-[13px] text-fg-muted-strong">“{l.deskripsi}”</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </Kartu>
          )}
        </div>

        <Kartu judul="Timeline aduan" ket="Sama dengan yang dilihat publik. Jejak audit tidak dapat diubah atau dihapus oleh siapa pun, termasuk admin." className="xl:sticky xl:top-6">
          {riwayat.length === 0 ? (
            <p className="text-[13.5px] text-fg-muted">Belum ada riwayat.</p>
          ) : (
            <ol className="relative mt-1 flex flex-col gap-4 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-border">
              {riwayat.map((r, i) => {
                const st = getTampilanStatus(r.ke);
                return (
                  <li key={`${r.ke}-${i}`} className="relative pl-6">
                    <span className={cn("absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full ring-2 ring-card", i === 0 ? "bg-status-sukses-fg" : "bg-brand")} aria-hidden="true" />
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Badge tone={st.varian}>{st.label}</Badge>
                      <span className="text-[12px] text-fg-muted">
                        {r.olehRole ? PERAN[r.olehRole] ?? r.olehRole : "Sistem"} · {WAKTU.format(new Date(r.dibuatPada))}
                      </span>
                    </div>
                    {r.catatan && <p className="mt-1.5 rounded-control border border-border bg-page px-3 py-2 text-[13px] text-fg-muted-strong">{r.catatan}</p>}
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

function BarisCek({ sumber, judul, ket, lolos }: { sumber: string; judul: string; ket: string; lolos: boolean }) {
  const Ikon = lolos ? CheckCircle2 : XCircle;
  return (
    <li className="flex items-start gap-3 py-3">
      <Ikon className={cn("mt-0.5 h-5 w-5 shrink-0", lolos ? "text-status-sukses-fg" : "text-status-bahaya-fg")} strokeWidth={2} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[14px] font-medium text-fg">
          <span className="rounded bg-subtle px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted-strong">{sumber}</span>
          {judul}
        </p>
        <p className="text-[12.5px] text-fg-muted">{ket}</p>
      </div>
      <Badge tone={lolos ? "sukses" : "bahaya"}>{lolos ? "Lolos" : "Gagal"}</Badge>
    </li>
  );
}
