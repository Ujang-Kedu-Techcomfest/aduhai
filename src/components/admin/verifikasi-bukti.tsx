"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Camera, CheckCircle2, Info, RotateCcw, Scale, Search, XCircle } from "lucide-react";
import type { DetailVerifikasiBukti, ItemVerifikasiBukti } from "@/server/dal/verifikasi-bukti";
import { putuskanVerifikasiBuktiAksi } from "@/app/admin/actions";
import { Badge, Button, EmptyState, Textarea, TombolFotoZoom, useToast, type FotoGaleri } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KELAS_HALAMAN_ADMIN } from "./halaman-admin";

type Tab = "terbuka" | "diputuskan";

const RELATIF = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });
function waktuRelatif(d: Date | string) {
  const detik = (new Date(d).getTime() - Date.now()) / 1000;
  for (const [u, s] of [["day", 86400], ["hour", 3600], ["minute", 60]] as const)
    if (Math.abs(detik) >= s) return RELATIF.format(Math.round(detik / s), u).replace("kemarin dulu", "2 hari lalu").replace(" yang lalu", " lalu");
  return "baru saja";
}
const FORMAT_TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" });

const LABEL_CEK: Record<"perangkat" | "akurasi" | "lokasi" | "waktu", string> = {
  perangkat: "Foto dari kamera HP di lokasi",
  akurasi: "Akurasi GPS memadai",
  lokasi: "Lokasi cocok dengan titik laporan",
  waktu: "Waktu tercatat dari server",
};

function tingkatKeyakinan(k: number) {
  return k >= 0.8 ? "tinggi" : k >= 0.5 ? "sedang" : "rendah";
}

/* ───────────── Baris penilaian [AI]/[Sistem] ───────────── */

function BarisPenilaian({ lolos, ragu, judul, sumber, keterangan }: { lolos: boolean; ragu?: boolean; judul: string; sumber: "AI" | "Sistem"; keterangan: string }) {
  const Ikon = ragu ? AlertTriangle : lolos ? CheckCircle2 : XCircle;
  return (
    <li className="flex items-start gap-3 py-3">
      <Ikon className={cn("mt-0.5 h-5 w-5 shrink-0", ragu ? "text-accent-gold-strong" : lolos ? "text-status-sukses-fg" : "text-status-bahaya-fg")} strokeWidth={2} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-fg">{judul}</p>
        <p className="text-[12.5px] text-fg-muted">
          [{sumber}] {keterangan}
        </p>
      </div>
      <Badge tone={ragu ? "menunggu" : lolos ? "sukses" : "bahaya"}>{ragu ? "Ragu" : lolos ? "Lolos" : "Gagal"}</Badge>
    </li>
  );
}

/* ───────────── Detail ───────────── */

function Foto({
  url,
  label,
  keterangan,
  galeri,
  indeksAwal = 0,
}: {
  url: string | null;
  label: string;
  keterangan: string;
  galeri?: FotoGaleri[];
  indeksAwal?: number;
}) {
  return (
    <figure>
      <div className="relative aspect-[4/3] overflow-hidden rounded-card border border-border bg-subtle">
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
          <div className="flex h-full flex-col items-center justify-center gap-2 text-fg-muted">
            <Camera className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[13px]">Foto belum tersedia</span>
          </div>
        )}
        <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-fg/75 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-sm">{label}</span>
      </div>
      <figcaption className="mt-1.5 text-[12.5px] text-fg-muted">{keterangan}</figcaption>
    </figure>
  );
}

function Detail({ d, onSelesai }: { d: DetailVerifikasiBukti; onSelesai: (pesan: string) => void }) {
  const { tampilkanToast } = useToast();
  const [catatan, setCatatan] = React.useState("");
  const [sibuk, mulai] = React.useTransition();
  const ai = d.bukti?.ai ?? null;
  const tingkat = ai ? tingkatKeyakinan(ai.keyakinan) : null;
  const catatanSah = catatan.trim().length >= 5;
  const galeriFoto: FotoGaleri[] = [];
  if (d.fotoSebelumUrl) galeriFoto.push({ src: d.fotoSebelumUrl, label: "Sebelum · foto warga" });
  if (d.bukti?.fotoUrl) galeriFoto.push({ src: d.bukti.fotoUrl, label: "Sesudah · foto petugas" });

  function putuskan(keputusan: "sahkan" | "foto_ulang") {
    mulai(async () => {
      const h = await putuskanVerifikasiBuktiAksi({ sengketaId: d.sengketaId, keputusan, catatan: catatan.trim() });
      if (!h.ok) return tampilkanToast({ jenis: "gagal", pesan: h.pesan });
      onSelesai(keputusan === "sahkan" ? `${d.aduan.kode} disahkan selesai.` : `Foto ulang diminta untuk ${d.aduan.kode}.`);
    });
  }

  return (
    <article className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-[22px] font-bold tracking-tight text-fg">
          {d.aduan.kode} · {d.aduan.kategoriNama}
        </h2>
        {ai && <Badge tone={ai.perbaikanTerlihat && tingkat === "tinggi" ? "sukses" : "menunggu"}>AI ragu · keyakinan {tingkat}</Badge>}
      </header>

      <div className="rounded-card bg-subtle px-4 py-3.5">
        <p className="text-[12.5px] font-medium text-fg-muted-strong">
          Hasil cek otomatis bukti dari {d.aduan.opdNama ?? "OPD"}
          {d.petugasNama ? `, diambil oleh ${d.petugasNama}` : ""}
        </p>
        <p className="mt-1 text-[14px] italic leading-relaxed text-fg">
          [AI] {ai ? `${ai.perbaikanTerlihat ? "Perbaikan terlihat" : "Perbaikan belum terlihat"} · keyakinan ${tingkat}: ${ai.catatan}` : (d.alasan ?? "AI belum memberi penilaian.")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Foto
          url={d.fotoSebelumUrl}
          label="Sebelum · foto warga"
          keterangan="Titik laporan warga"
          galeri={galeriFoto}
          indeksAwal={0}
        />
        <Foto
          url={d.bukti?.fotoUrl ?? null}
          label="Sesudah · foto petugas"
          keterangan={
            d.bukti
              ? `${FORMAT_TANGGAL.format(new Date(d.bukti.diambilPada))}${d.bukti.jarakM != null ? ` · ${Math.round(d.bukti.jarakM)} m dari titik` : ""}${d.bukti.akurasiM != null ? ` · akurasi ±${Math.round(d.bukti.akurasiM)} m` : ""}`
              : "Belum ada bukti"
          }
          galeri={galeriFoto}
          indeksAwal={d.fotoSebelumUrl ? 1 : 0}
        />
      </div>

      <section>
        <h3 className="text-[16px] font-semibold text-fg">Penilaian bukti</h3>
        <ul className="mt-1 divide-y divide-border">
          {ai && (
            <BarisPenilaian
              lolos={ai.perbaikanTerlihat}
              ragu={tingkat !== "tinggi"}
              judul="Perbaikan terlihat"
              sumber="AI"
              keterangan={`keyakinan ${tingkat} (${Math.round(ai.keyakinan * 100)}%)${ai.indikasiEditan ? " · ada indikasi foto diedit" : ""}`}
            />
          )}
          {(d.bukti?.cek ?? []).map((c) => (
            <BarisPenilaian key={c.kode} lolos={c.lolos} judul={LABEL_CEK[c.kode]} sumber="Sistem" keterangan={c.pesan} />
          ))}
          {!ai && (d.bukti?.cek ?? []).length === 0 && <li className="py-3 text-[14px] text-fg-muted">Belum ada hasil pemeriksaan.</li>}
        </ul>
        <p className="mt-2 text-[12.5px] text-fg-muted">AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto.</p>
      </section>

      {d.keputusan ? (
        <section className="rounded-card border border-border bg-page p-5">
          <h3 className="flex items-center gap-2 text-[16px] font-semibold text-fg">
            Keputusan admin
            <Badge tone={d.keputusan === "sahkan" ? "sukses" : "bahaya"}>{d.keputusan === "sahkan" ? "Disahkan selesai" : "Foto ulang diminta"}</Badge>
          </h3>
          <p className="mt-3 text-[14px] leading-relaxed text-fg">{d.catatanAdmin ?? "-"}</p>
          <p className="mt-2 text-[12.5px] text-fg-muted">
            Oleh {d.diputuskanOlehNama ?? "admin"}
            {d.diputuskanPada ? ` · ${FORMAT_TANGGAL.format(new Date(d.diputuskanPada))}` : ""} · tercatat di riwayat aduan
          </p>
        </section>
      ) : (
        <section className="rounded-card border border-border bg-page p-5">
          <h3 className="text-[16px] font-semibold text-fg">Keputusan admin</h3>
          <label className="mt-3 block text-[13.5px] font-semibold text-fg">
            Catatan keputusan (wajib, tercatat di riwayat aduan)
            <Textarea
              className="mt-1.5 font-normal"
              value={catatan}
              maxLength={500}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Jelaskan dasar keputusan Anda…"
            />
          </label>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12.5px] text-fg-muted">
              {!d.bukti ? "Belum ada foto bukti, jadi aduan belum bisa disahkan. Minta foto ulang ke petugas." : catatanSah ? `${catatan.trim().length}/500 karakter` : "Isi catatan minimal 5 karakter untuk mengaktifkan tombol."}
            </p>
            <div className="flex gap-2">
              <Button variant="sekunder" disabled={!catatanSah || sibuk} onClick={() => putuskan("foto_ulang")}>
                <RotateCcw className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                Minta foto ulang
              </Button>
              <Button disabled={!catatanSah || !d.bukti} loading={sibuk} onClick={() => putuskan("sahkan")}>
                <CheckCircle2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                Sahkan selesai
              </Button>
            </div>
          </div>
        </section>
      )}
    </article>
  );
}

/* ───────────── Halaman ───────────── */

export function VerifikasiBukti({
  tab,
  daftar,
  jumlah,
  detail,
}: {
  tab: Tab;
  daftar: ItemVerifikasiBukti[];
  jumlah: { terbuka: number; diputuskan: number };
  detail: DetailVerifikasiBukti | null;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [cari, setCari] = React.useState("");
  const [dipilih, setDipilih] = React.useState(detail?.sengketaId ?? null);
  const [memuat, mulai] = React.useTransition();

  const q = cari.trim().toLowerCase();
  const tampil = daftar.filter((x) => !q || x.aduan.kode.toLowerCase().includes(q) || x.aduan.alamat?.toLowerCase().includes(q));

  function buka(params: string) {
    mulai(() => router.push(`?${params}`, { scroll: false }));
  }
  function selesai(pesan: string) {
    tampilkanToast({ jenis: "sukses", pesan });
    const berikut = tampil.find((x) => x.sengketaId !== detail?.sengketaId)?.sengketaId;
    setDipilih(berikut ?? null);
    mulai(() => {
      router.push(berikut ? `?id=${berikut}` : "?", { scroll: false });
      router.refresh();
    });
  }

  return (
    <div className={KELAS_HALAMAN_ADMIN}>
      <div>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-fg">Verifikasi Bukti</h1>
        <p className="mt-1.5 text-[15px] text-fg-muted-strong">Bukti perbaikan dari petugas yang diragukan AI. Periksa fotonya, lalu sahkan atau minta foto ulang.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative w-full sm:w-[280px]">
          <span className="sr-only">Cari</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" strokeWidth={2} aria-hidden="true" />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nomor aduan atau alamat…"
            className="h-10 w-full rounded-control border border-border bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-border-control focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </label>
        <div role="group" aria-label="Status verifikasi" className="flex flex-wrap gap-2">
          {([
            ["terbuka", `Perlu ditinjau (${jumlah.terbuka})`],
            ["diputuskan", `Sudah diputuskan (${jumlah.diputuskan})`],
          ] as const).map(([t, label]) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => buka(`tab=${t}`)}
              className={cn(
                "h-10 cursor-pointer rounded-full border px-4 text-[14px] font-medium transition-[background-color,border-color,color,transform] active:scale-[0.97]",
                tab === t ? "border-brand bg-brand text-fg-inverse" : "border-border bg-card text-fg hover:border-brand hover:text-brand",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="flex items-start gap-2.5 rounded-card bg-brand-soft px-4 py-3 text-[14px] text-fg-muted-strong">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />
        Bukti masuk ke sini bila AI ragu menilai foto petugas (keyakinan di bawah batas di Pengaturan). Keputusan Anda tercatat di riwayat aduan dan dikirim ke petugas.
      </p>

      {daftar.length === 0 ? (
        <EmptyState
          ikon={<Scale className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
          judul={tab === "terbuka" ? "Tidak ada bukti yang perlu ditinjau" : "Belum ada keputusan"}
          deskripsi={tab === "terbuka" ? "Bukti yang diragukan AI akan muncul di sini." : "Keputusan verifikasi bukti akan tercatat di sini."}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[minmax(300px,360px)_1fr]">
          <div className="rounded-large border border-border bg-card p-2 shadow-card lg:sticky lg:top-[88px]">
            {tampil.length === 0 ? (
              <p className="px-3 py-8 text-center text-[14px] text-fg-muted">Tidak ada yang cocok.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {tampil.map((x) => {
                  const aktif = x.sengketaId === dipilih;
                  return (
                    <li key={x.sengketaId}>
                      <button
                        type="button"
                        aria-current={aktif ? "true" : undefined}
                        onClick={() => {
                          setDipilih(x.sengketaId);
                          buka(`${tab === "diputuskan" ? "tab=diputuskan&" : ""}id=${x.sengketaId}`);
                        }}
                        className={cn(
                          "group w-full cursor-pointer rounded-card border p-3 text-left transition-[background-color,border-color,transform] active:scale-[0.99]",
                          aktif ? "border-selection-border bg-selection-bg" : "border-transparent hover:border-border hover:bg-subtle",
                        )}
                      >
                        <p className={cn("text-[13.5px] font-semibold", aktif ? "text-brand" : "text-fg group-hover:text-brand")}>
                          {x.aduan.kode} · {x.aduan.kategoriNama}
                        </p>
                        <p className="mt-0.5 truncate text-[12.5px] text-fg-muted">
                          {x.aduan.alamat ?? "-"}
                          {x.aduan.kecamatanNama ? `, Kec. ${x.aduan.kecamatanNama}` : ""}
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2 text-[12px]">
                          {x.keputusan ? (
                            <Badge tone={x.keputusan === "sahkan" ? "sukses" : "bahaya"}>{x.keputusan === "sahkan" ? "Disahkan" : "Foto ulang"}</Badge>
                          ) : (
                            <Badge tone="bahaya">AI: foto diragukan</Badge>
                          )}
                          <span className="text-fg-muted">{waktuRelatif(x.diputuskanPada ?? x.dibuatPada)}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className={cn("rounded-large border border-border bg-card p-5 shadow-card transition-opacity sm:p-6", memuat && "opacity-60")} aria-busy={memuat}>
            {detail ? <Detail key={detail.sengketaId} d={detail} onSelesai={selesai} /> : <p className="py-16 text-center text-[14px] text-fg-muted">Pilih bukti di sebelah kiri.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
