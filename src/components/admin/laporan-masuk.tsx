"use client";

import * as React from "react";
import { MenuUrutan } from "@/components/ui/menu-urutan";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Camera,
  GitMerge,
  Inbox,
  MapPin,
  Search,
  Send,
  ClipboardList,
  Users,
  XCircle,
  Undo2,
  ChevronRight,
} from "lucide-react";
import type { AduanMasuk, DetailAduan } from "@/server/dal/admin-aduan";
import { abaikanDuplikat, disposisikan, gabungkan, koreksi, tolak } from "@/app/admin/actions";
import { KODE_KATEGORI, type KodeKategori } from "@/domain/kategori";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import { NAMA_KATEGORI } from "@/lib/kategori-tampilan";
import {
  Button,
  EmptyState,
  PrioritasBadge,
  ResponsiveDialog,
  Select,
  Skeleton,
  StatusBadge,
  TombolFotoZoom,
  Textarea,
  useToast,
} from "@/components/ui";
import { BadgeSumberData } from "@/components/ui/badge-sumber-data";
import { cn } from "@/lib/cn";
import { Thumbnail } from "./thumbnail";
import { KELAS_HALAMAN_ADMIN } from "./halaman-admin";
import { InputTanggal, formatTanggalPendek } from "@/components/ui/input-tanggal";
import { Bagian, DetailLaporanPendukung, FORMAT_TANGGAL, RincianLaporan, bacaAi, waktuRelatif } from "./laporan-pendukung";
import { JudulAduan } from "@/components/publik/judul-aduan";

const PetaTitik = dynamic(() => import("./peta-titik").then((m) => m.PetaTitik), {
  ssr: false,
  loading: () => <Skeleton className="h-full min-h-[220px] w-full rounded-card" />,
});

type OpdRingkas = { id: string; nama: string; singkatan: string };
type Tab = "semua" | "tinggi" | "serupa";

/** Cadangan pilihan jenis kerusakan bila kategori belum punya daftar di Pengaturan › Kategori. */
const JENIS_PER_KATEGORI: Record<string, string[]> = {
  jalan_jembatan: ["Jalan berlubang", "Jalan amblas", "Jalan retak", "Jembatan rusak"],
  drainase: ["Saluran tersumbat", "Drainase meluap", "Penutup gorong-gorong hilang", "Saluran rusak"],
  trotoar: ["Trotoar rusak", "Trotoar retak", "Trotoar berlubang"],
  lampu_penerangan: ["Lampu PJU mati", "Tiang lampu miring", "Kabel PJU terbuka"],
  rambu_marka: ["Marka jalan pudar", "Rambu lalu lintas rusak", "Rambu hilang"],
  pohon_taman: ["Dahan pohon patah", "Pohon tumbang", "Taman rusak"],
  halte: ["Halte rusak", "Atap halte bocor", "Bangku halte rusak"],
  taman_bermain: ["Wahana bermain rusak", "Fasilitas taman bermain berbahaya"],
};

/* ───────────────────────── Antrean ───────────────────────── */

function KartuAntrean({ a, foto, terpilih, onPilih }: { a: AduanMasuk; foto: string | null; terpilih: boolean; onPilih: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onPilih}
        aria-current={terpilih ? "true" : undefined}
        className={cn(
          "group flex w-full cursor-pointer items-center gap-3 rounded-card border p-2.5 text-left transition-[background-color,border-color,box-shadow,transform] duration-[var(--duration-cepat)]",
          terpilih
            ? "border-selection-border bg-selection-bg shadow-[inset_0_0_0_0.5px_var(--color-selection-border)]"
            : "border-transparent hover:border-border hover:bg-subtle active:scale-[0.99]",
        )}
      >
        <Thumbnail url={foto} ukuran="sedang" />
        <span className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <JudulAduan
            as="p"
            className="flex-1"
            kategori={a.kategoriNama}
            jenis={a.jenisKerusakan}
            kelasJudul={cn("text-[13.5px] font-semibold", terpilih ? "text-brand" : "group-hover:text-brand")}
          />
          <PrioritasBadge skor={a.skorPrioritas} className="h-5 shrink-0 px-2 text-[11px]" />
        </div>
        <p className="mt-0.5 truncate text-[12.5px] text-fg-muted">
          {a.alamat ?? "Lokasi belum terisi"}
          {a.kecamatanNama ? `, Kec. ${a.kecamatanNama}` : ""}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1 text-[11.5px]">
          <span className="shrink-0 rounded-full border border-border bg-card px-1.5 py-px font-medium text-fg-muted-strong">
            Keparahan {a.keparahan}/5
          </span>
          <span className="shrink-0 rounded-full border border-border bg-card px-1.5 py-px font-medium text-fg-muted-strong">
            {a.jumlahPelapor} pelapor
          </span>
          {a.dikembalikanOpd && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-status-bahaya-bg px-1.5 py-px font-medium text-status-bahaya-fg" title="Dikembalikan oleh OPD">
              <Undo2 className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
              Dikembalikan
            </span>
          )}
          {a.kemungkinanDuplikat && (
            <span className="shrink-0 rounded-full bg-attention-bg px-1.5 py-px font-medium text-attention-fg">Serupa</span>
          )}
          <span className="ml-auto shrink-0 whitespace-nowrap pl-1 text-fg-muted">{waktuRelatif(a.dibuatPada).replace(" yang lalu", " lalu")}</span>
        </div>
        </span>
      </button>
    </li>
  );
}

/* ───────────────────────── Detail ───────────────────────── */

function BarSkor({ label, nilai, keterangan }: { label: string; nilai: number; keterangan: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-[13.5px] sm:grid-cols-[150px_1fr_auto] sm:gap-y-0">
      <span className="text-fg">{label}</span>
      <span className="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full bg-subtle sm:col-span-1 sm:col-start-2 sm:row-start-1">
        <span
          className="block h-full origin-left rounded-full bg-brand animate-[aduhai-isi_700ms_var(--ease-out)_both]"
          style={{ width: `${Math.round(nilai * 100)}%` }}
        />
      </span>
      <span className="col-start-2 row-start-1 max-w-[190px] truncate text-right text-[12.5px] text-fg-muted sm:col-start-3 sm:max-w-[300px]" title={keterangan}>{keterangan}</span>
    </div>
  );
}

function DetailLaporan({
  d,
  opdAktif,
  jenisPerKategori = {},
  onSelesai,
}: {
  d: DetailAduan;
  opdAktif: OpdRingkas[];
  jenisPerKategori?: Record<string, string[]>;
  onSelesai: (pesan: string) => void;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [sibuk, mulai] = React.useTransition();

  const utama = d.laporan.find((l) => l.peran === "utama") ?? d.laporan[0];
  const pendukung = d.laporan.filter((l) => l !== utama);
  const ai = bacaAi(utama?.hasilAi);

  // Koreksi AI
  const [kategori, setKategori] = React.useState(d.kategori.kode);
  const [keparahan, setKeparahan] = React.useState(String(d.keparahan));
  const jenisAwal = ai.jenis ?? "";
  const [jenis, setJenis] = React.useState(jenisAwal);
  const jenisBerubah = jenis.length >= 3 && jenis !== jenisAwal;
  // Pilihan mengikuti kategori terpilih; tebakan AI yang di luar daftar tetap ditampilkan agar tidak hilang.
  const daftarDari = (k: string) => (jenisPerKategori[k]?.length ? jenisPerKategori[k] : (JENIS_PER_KATEGORI[k] ?? []));
  const daftarJenis = daftarDari(kategori);
  const opsiJenis = (jenisAwal && kategori === d.kategori.kode && !daftarJenis.includes(jenisAwal) ? [jenisAwal, ...daftarJenis] : daftarJenis).map(
    (j) => ({ value: j, label: j }),
  );
  function gantiKategori(k: string) {
    setKategori(k);
    const daftar = daftarDari(k);
    if (k === d.kategori.kode) setJenis(jenisAwal);
    else if (!daftar.includes(jenis)) setJenis(daftar[0] ?? "");
  }
  const adaKoreksi = kategori !== d.kategori.kode || Number(keparahan) !== d.keparahan || jenisBerubah;

  // Disposisi
  const saranId = new Set(d.saranOpd.map((o) => o.id));
  // OPD yang baru saja mengembalikan laporan ini ditandai dan tidak dijadikan pilihan bawaan.
  const opdKembali = d.dikembalikan?.opdId ?? null;
  const labelOpd = (id: string, nama: string, saran: boolean) =>
    id === opdKembali ? `${nama} (mengembalikan laporan ini)` : saran ? `${nama} (saran)` : nama;
  const opsiOpd = [
    ...d.saranOpd.map((o) => ({ value: o.id, label: labelOpd(o.id, o.nama, true) })),
    ...opdAktif.filter((o) => !saranId.has(o.id)).map((o) => ({ value: o.id, label: labelOpd(o.id, o.nama, false) })),
  ];
  const [opdId, setOpdId] = React.useState(d.saranOpd.find((o) => o.id !== opdKembali)?.id ?? "");
  const hariIniIso = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  // Bawaan: hari ini + batas waktu kategori (SLA); admin boleh mengubahnya.
  const [target, setTarget] = React.useState(() => {
    const t = new Date(`${hariIniIso}T00:00:00Z`);
    t.setUTCDate(t.getUTCDate() + d.kategori.batasWaktuHari);
    return t.toISOString().slice(0, 10);
  });
  const sisaHariTarget = target ? Math.round((Date.parse(`${target}T00:00:00Z`) - Date.parse(`${hariIniIso}T00:00:00Z`)) / 86_400_000) : null;
  const [catatan, setCatatan] = React.useState("");

  // Dialog
  const [dialogTolak, setDialogTolak] = React.useState(false);
  const [lihatLaporan, setLihatLaporan] = React.useState<(typeof d.laporan)[number] | null>(null);
  const [alasan, setAlasan] = React.useState("");
  const [gabungKe, setGabungKe] = React.useState<DetailAduan["kandidatDuplikat"][number] | null>(null);

  const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const [sekarang] = React.useState(() => Date.now());
  const umurHari = Math.max(0, (sekarang - new Date(d.dibuatPada).getTime()) / 86_400_000);
  const tingkat = useTingkatPrioritas()(d.skorPrioritas);

  function jalankan(fn: () => Promise<{ ok: true } | { ok: false; pesan: string }>, sukses: string, pindah = true) {
    mulai(async () => {
      const h = await fn();
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      if (pindah) onSelesai(sukses);
      else {
        tampilkanToast({ jenis: "sukses", pesan: sukses });
        router.refresh();
      }
    });
  }

  // Tampilan satu laporan pendukung menggantikan isi panel; kode dicocokkan agar ganti aduan otomatis kembali.
  const laporanDilihat = lihatLaporan ? d.laporan.find((l) => l.kode === lihatLaporan.kode) : undefined;
  if (laporanDilihat) {
    return <DetailLaporanPendukung l={laporanDilihat} d={d} onKembali={() => setLihatLaporan(null)} />;
  }

  return (
    <article className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-fg-muted">
            {d.kode}
            {utama ? ` · ${utama.kode}` : ""}
          </p>
          <h2 className="mt-0.5 text-[22px] font-bold tracking-tight text-fg">{ai.jenis ?? d.kategori.nama}</h2>
        </div>
        <StatusBadge status={d.status} />
      </header>

      {d.dikembalikan && (
        <div role="note" className="flex gap-3 rounded-card border border-status-bahaya-fg/20 bg-status-bahaya-bg px-4 py-3 text-[13.5px]">
          <Undo2 className="mt-0.5 h-4 w-4 shrink-0 text-status-bahaya-fg" strokeWidth={2.25} aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold text-status-bahaya-fg">
              Dikembalikan oleh {d.dikembalikan.opdNama ?? "OPD"} · {waktuRelatif(d.dikembalikan.pada).replace(" yang lalu", " lalu")}
            </p>
            <p className="mt-0.5 text-fg">
              <span className="text-fg-muted-strong">Alasan OPD: </span>
              {d.dikembalikan.alasan?.trim() || "Tidak ada alasan tertulis."}
            </p>
            <p className="mt-1 text-[12.5px] text-fg-muted">Periksa ulang lalu disposisikan ke OPD yang tepat, atau tolak laporan.</p>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <figure className="relative aspect-[4/3] overflow-hidden rounded-card border border-border bg-subtle">
          {utama?.fotoUrl ? (
            <TombolFotoZoom
              foto={[{ src: utama.fotoUrl, label: `Foto laporan ${utama.kode}` }]}
              ariaLabel={`Perbesar foto laporan ${utama.kode}`}
              className="block h-full w-full"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={utama.fotoUrl} alt={`Foto laporan ${utama.kode}`} className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
            </TombolFotoZoom>
          ) : d.fotoAsal ? (
            <TombolFotoZoom
              foto={[{ src: d.fotoAsal.url, label: `Foto aduan asal ${d.fotoAsal.kode}` }]}
              ariaLabel={`Perbesar foto aduan asal ${d.fotoAsal.kode}`}
              className="block h-full w-full"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.fotoAsal.url} alt={`Foto aduan asal ${d.fotoAsal.kode}`} className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
            </TombolFotoZoom>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-fg-muted">
              <Camera className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-[13px]">Foto tidak tersedia</span>
            </div>
          )}
          {utama && (
            <figcaption className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-fg/75 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-sm">
              {!utama.fotoUrl && d.fotoAsal
                ? `Foto aduan asal ${d.fotoAsal.kode} · laporan ulang tanpa foto baru`
                : `Foto warga · ${FORMAT_TANGGAL.format(new Date(utama.dibuatPada))}`}
            </figcaption>
          )}
        </figure>
        <div className="aspect-[4/3]">
          <PetaTitik lat={d.titik.lat} lng={d.titik.lng} titikPendukung={pendukung.map((x) => ({ ...x.titik, label: x.kode }))} />
        </div>
      </div>
      <p className="-mt-1 flex items-start gap-2 text-[13.5px] text-fg-muted-strong">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
        {d.alamat ?? "Alamat belum terisi"}
        {d.kecamatanNama ? `, Kec. ${d.kecamatanNama}` : ""}
      </p>
      {utama && <RincianLaporan l={utama} />}

      <Bagian
        judul="Rincian laporan"
        ikon={ClipboardList}
        aksi={
          <span className="flex flex-wrap items-center gap-1.5">
            {// Foto tak relevan biasanya sudah ditolak otomatis; cukup penanda ringkas, bukan isian sendiri.
          // relevan null: AI tidak pernah berjalan (laporan manual) atau tidak tersedia; admin memeriksa foto sendiri.
          ai.dariPelapor ? (
            <BadgeSumberData dariAi={false} />
          ) : ai.relevan === false ? (
            <span className="inline-flex h-6 items-center gap-1 rounded-full border border-attention-fg/20 bg-attention-bg px-2 text-[12px] font-semibold text-attention-fg">
              <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
              Foto diragukan
            </span>
          ) : (
            <span className="inline-flex h-6 items-center gap-1 rounded-full border border-status-sukses-fg/20 bg-status-sukses-bg px-2 text-[12px] font-semibold text-status-sukses-fg">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
              Foto relevan
            </span>
          )}
            {!ai.dariPelapor && <BadgeSumberData dariAi />}
          </span>
        
        }
      >
        <p className="-mt-1 mb-3 text-[12.5px] text-fg-muted">
          {ai.dariPelapor
            ? "Diisi pelapor tanpa analisis AI. Cocokkan dengan foto, lalu koreksi kategori, jenis, atau keparahan bila perlu sebelum disposisi; skor dihitung ulang."
            : "Kategori, jenis kerusakan, dan tingkat keparahan dapat dikoreksi sebelum disposisi; skor dihitung ulang."}
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-[13px] font-medium text-fg-muted-strong">
            Kategori
            <Select
              className="mt-1.5"
              value={kategori}
              onValueChange={gantiKategori}
              options={KODE_KATEGORI.map((k) => ({ value: k, label: NAMA_KATEGORI[k as KodeKategori] }))}
            />
          </label>
          <label className="text-[13px] font-medium text-fg-muted-strong">
            Jenis kerusakan
            <Select className="mt-1.5" value={jenis} onValueChange={setJenis} placeholder="Pilih jenis" options={opsiJenis} />
          </label>
          <label className="text-[13px] font-medium text-fg-muted-strong">
            Tingkat keparahan
            <Select
              className="mt-1.5"
              value={keparahan}
              onValueChange={setKeparahan}
              options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} dari 5` }))}
            />
          </label>
        </div>
        <p className="mt-3 text-[13px] font-medium text-fg-muted-strong">Deskripsi</p>
        <div className="mt-1.5 rounded-control border border-border bg-subtle px-3.5 py-3 text-[14px] leading-relaxed text-fg">
          {utama?.deskripsi ?? ai.deskripsi ?? "Tidak ada deskripsi."}
        </div>
        {adaKoreksi && (
          <div className="mt-3 flex items-center justify-end gap-2 animate-[aduhai-muncul_260ms_var(--ease-out)_both]">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setKategori(d.kategori.kode);
                setKeparahan(String(d.keparahan));
                setJenis(jenisAwal);
              }}
            >
              Batal
            </Button>
            <Button
              size="sm"
              loading={sibuk}
              onClick={() =>
                jalankan(
                  () =>
                    koreksi({
                      aduanId: d.id,
                      kategoriKode: kategori !== d.kategori.kode ? kategori : undefined,
                      keparahan: Number(keparahan) !== d.keparahan ? Number(keparahan) : undefined,
                      jenisKerusakan: jenisBerubah ? jenis : undefined,
                    }),
                  "Koreksi disimpan. Skor prioritas dihitung ulang.",
                  false,
                )
              }
            >
              Simpan koreksi
            </Button>
          </div>
        )}
      </Bagian>

      {(d.kandidatDuplikat.length > 0 || pendukung.length > 0) && (
        <Bagian judul={`Laporan serupa dalam radius 20 m (${d.kandidatDuplikat.length + pendukung.length})`} ikon={Users}>
          <ul className="divide-y divide-border">
            {d.kandidatDuplikat.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="h-11 w-11 shrink-0 overflow-hidden rounded-control bg-subtle">
                  {k.aduanMirip.fotoUrl && (
                    <TombolFotoZoom
                      foto={[{ src: k.aduanMirip.fotoUrl, label: `Foto kandidat ${k.aduanMirip.kode}` }]}
                      ariaLabel={`Perbesar foto ${k.aduanMirip.kode}`}
                      className="block h-full w-full"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={k.aduanMirip.fotoUrl} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" />
                    </TombolFotoZoom>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium text-fg">
                    <Link
                      href={k.aduanMirip.status === "menunggu_verifikasi" ? `/admin/laporan-masuk?id=${k.aduanMirip.id}` : `/admin/aduan/${k.aduanMirip.id}`}
                      target="_blank"
                      className="text-brand underline-offset-2 hover:underline"
                    >
                      {k.aduanMirip.kode}
                    </Link>{" "}
                    · kemiripan {Math.round(k.keyakinan * 100)}%
                  </p>
                  <p className="truncate text-[13px] text-fg-muted">{k.alasan}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" disabled={sibuk} onClick={() => jalankan(() => abaikanDuplikat({ kandidatId: k.id }), "Kandidat diabaikan.", false)}>
                    Abaikan
                  </Button>
                  <Button variant="sekunder" size="sm" disabled={sibuk} onClick={() => setGabungKe(k)}>
                    <GitMerge className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    Gabungkan
                  </Button>
                </div>
              </li>
            ))}
            {pendukung.map((l) => (
              <li key={l.kode}>
                <button
                  type="button"
                  onClick={() => setLihatLaporan(l)}
                  className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-control px-2 py-3 text-left transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span className="h-11 w-11 shrink-0 overflow-hidden rounded-control bg-subtle">
                    {(l.fotoUrl ?? d.fotoAsal?.url) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.fotoUrl ?? d.fotoAsal?.url} alt="" className="h-full w-full object-cover" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] text-fg">
                      {l.kode} <span className="text-fg-muted">· laporan pendukung · {waktuRelatif(l.dibuatPada)}</span>
                    </span>
                    {l.deskripsi && <span className="block truncate text-[13px] text-fg-muted">{l.deskripsi}</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Bagian>
      )}

      <Bagian
        judul={`Skor prioritas: ${d.skorPrioritas} / 100`}
        aksi={
          <span className="flex items-center gap-2 text-[12.5px] text-fg-muted">
            <PrioritasBadge skor={d.skorPrioritas} />
            Dihitung otomatis
          </span>
        }
      >
        <p className="mb-3 text-[12.5px] text-fg-muted">Kritis ≥ 80 · Tinggi 60–79 · Sedang 40–59 · Rendah &lt; 40</p>
        <div className="space-y-2.5">
          <BarSkor label="Tingkat keparahan" nilai={(d.keparahan - 1) / 4} keterangan={`${d.keparahan} dari 5`} />
          <BarSkor
            label="Dekat fasilitas penting"
            nilai={d.lokasiPenting?.faktor ?? 0}
            keterangan={d.lokasiPenting ? `${d.lokasiPenting.nama} · ${d.lokasiPenting.jarakM} m` : "Tidak ada dalam radius"}
          />
          <BarSkor label="Jumlah pelapor" nilai={Math.min((d.laporan.length - 1) / 4, 1)} keterangan={`${d.laporan.length} warga`} />
          <BarSkor label="Umur laporan" nilai={Math.min(umurHari / 14, 1)} keterangan={waktuRelatif(d.dibuatPada).replace(" yang lalu", "")} />
        </div>
        <span className="sr-only">Tingkat {tingkat}</span>
      </Bagian>

      <section className="rounded-card border border-border bg-page p-5">
        <h3 className="text-[16px] font-semibold text-fg">Disposisi</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-[13.5px] font-semibold text-fg">
            Disposisikan ke OPD
            <Select className="mt-1.5" value={opdId} onValueChange={setOpdId} placeholder="Pilih OPD" options={opsiOpd} />
          </label>
          <div className="text-[13.5px] font-semibold text-fg">
            <span id="label-target">Target selesai</span>
            <InputTanggal
              className="mt-1.5"
              value={target}
              onChange={setTarget}
              min={hariIni}
              aria-label="Target selesai"
              aria-describedby="ket-target"
            />
            <span id="ket-target" className="mt-1 block text-[12.5px] font-normal text-fg-muted">
              {target && sisaHariTarget !== null
                ? `${formatTanggalPendek(target)} · batas waktu ${sisaHariTarget} hari${sisaHariTarget === d.kategori.batasWaktuHari ? " (bawaan kategori)" : ""}`
                : "Pilih tanggal target penyelesaian."}
            </span>
          </div>
        </div>
        <label className="mt-4 block text-[13.5px] font-semibold text-fg">
          Catatan untuk OPD (opsional)
          <Textarea
            className="mt-1.5 font-normal"
            value={catatan}
            maxLength={500}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Tulis instruksi tambahan…"
          />
        </label>
        <div className="mt-5 flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-between">
          <Button
            variant="sekunder"
            disabled={sibuk}
            onClick={() => setDialogTolak(true)}
            className="text-status-bahaya-fg hover:border-status-bahaya-fg/40 hover:bg-status-bahaya-bg"
          >
            <XCircle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Tolak laporan
          </Button>
          <Button
            loading={sibuk}
            disabled={!opdId || !target}
            onClick={() => {
              const nama = opsiOpd.find((o) => o.value === opdId)?.label.replace(" (saran)", "") ?? "OPD";
              jalankan(
                () =>
                  disposisikan({
                    aduanId: d.id,
                    opdId,
                    targetSelesai: target,
                    catatan: catatan.trim() || undefined,
                  }),
                `${d.kode} didisposisikan ke ${nama}.`,
              );
            }}
          >
            <Send className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Disposisikan ke OPD
          </Button>
        </div>
      </section>

      <ResponsiveDialog
        terbuka={dialogTolak}
        onTutup={() => setDialogTolak(false)}
        judul={`Tolak ${d.kode}?`}
        deskripsi="Alasan penolakan dicatat di riwayat aduan dan dikirim ke pelapor."
        ukuran="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDialogTolak(false)}>
              Batal
            </Button>
            <Button
              variant="bahaya"
              loading={sibuk}
              disabled={alasan.trim().length < 5}
              onClick={() => {
                setDialogTolak(false);
                jalankan(() => tolak({ aduanId: d.id, alasan: alasan.trim() }), `${d.kode} ditolak.`);
              }}
            >
              Tolak laporan
            </Button>
          </div>
        }
      >
        <label className="block text-[13.5px] font-semibold text-fg">
          Alasan penolakan
          <Textarea
            className="mt-1.5 font-normal"
            value={alasan}
            maxLength={500}
            onChange={(e) => setAlasan(e.target.value)}
            placeholder="Mis. foto bukan fasilitas umum, lokasi di luar Kota Semarang…"
          />
          <span className="mt-1 block text-[12.5px] font-normal text-fg-muted">Minimal 5 karakter.</span>
        </label>
      </ResponsiveDialog>

      <ResponsiveDialog
        terbuka={!!gabungKe}
        onTutup={() => setGabungKe(null)}
        judul={`Gabungkan ${d.kode} ke ${gabungKe?.aduanMirip.kode ?? ""}?`}
        deskripsi="Semua laporan pada aduan ini dipindah sebagai laporan pendukung, dan aduan ini ditutup. Skor prioritas aduan tujuan dihitung ulang."
        ukuran="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setGabungKe(null)}>
              Batal
            </Button>
            <Button
              loading={sibuk}
              onClick={() => {
                const tujuan = gabungKe!;
                setGabungKe(null);
                jalankan(() => gabungkan({ sumberId: d.id, tujuanId: tujuan.aduanMirip.id }), `${d.kode} digabung ke ${tujuan.aduanMirip.kode}.`);
              }}
            >
              <GitMerge className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Gabungkan
            </Button>
          </div>
        }
      >
        <p className="text-[14px] text-fg-muted-strong">{gabungKe?.alasan}</p>
      </ResponsiveDialog>
    </article>
  );
}

/* ───────────────────────── Halaman ───────────────────────── */

export function LaporanMasuk({
  antrean,
  fotoAduan,
  detail,
  opdAktif,
  jenisPerKategori = {},
  tabAwal = "semua",
}: {
  tabAwal?: Tab;
  antrean: AduanMasuk[];
  fotoAduan: Record<string, string | null>;
  detail: DetailAduan | null;
  opdAktif: OpdRingkas[];
  jenisPerKategori?: Record<string, string[]>;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [cari, setCari] = React.useState("");
  const [tab, setTab] = React.useState<Tab>(tabAwal);
  const [urutTerbaru, setUrutTerbaru] = React.useState(false);
  const [dipilih, setDipilih] = React.useState(detail?.id ?? null);
  const [memuat, mulai] = React.useTransition();

  const jumlah = {
    semua: antrean.length,
    tinggi: antrean.filter((a) => a.skorPrioritas >= 60).length,
    serupa: antrean.filter((a) => a.kemungkinanDuplikat).length,
  };

  const q = cari.trim().toLowerCase();
  const daftar = antrean
    .filter((a) => (tab === "tinggi" ? a.skorPrioritas >= 60 : tab === "serupa" ? a.kemungkinanDuplikat : true))
    .filter((a) => !q || [a.kode, a.jenisKerusakan, a.kategoriNama, a.alamat, a.kecamatanNama].some((v) => v?.toLowerCase().includes(q)))
    .sort((x, y) =>
      urutTerbaru ? new Date(y.dibuatPada).getTime() - new Date(x.dibuatPada).getTime() : y.skorPrioritas - x.skorPrioritas,
    );

  function pilih(id: string) {
    setDipilih(id);
    mulai(() => router.push(`?id=${id}`, { scroll: false }));
  }

  /** Setelah disposisi/tolak/gabung: buka laporan berikutnya di antrean. */
  function selesai(pesan: string) {
    tampilkanToast({ jenis: "sukses", pesan });
    const sisa = daftar.filter((a) => a.id !== detail?.id);
    const berikut = sisa[0]?.id;
    setDipilih(berikut ?? null);
    mulai(() => {
      router.push(berikut ? `?id=${berikut}` : "?", { scroll: false });
      router.refresh();
    });
  }

  const tabItem: { id: Tab; label: string }[] = [
    { id: "semua", label: `Semua (${jumlah.semua})` },
    { id: "tinggi", label: `Prioritas tinggi (${jumlah.tinggi})` },
    { id: "serupa", label: `Ada laporan serupa (${jumlah.serupa})` },
  ];

  return (
    <div className={KELAS_HALAMAN_ADMIN}>
      <div>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-fg">Laporan Masuk</h1>
        <p className="mt-1.5 text-[15px] text-fg-muted-strong">
          Periksa laporan baru dari warga, gabungkan laporan ganda, lalu disposisikan ke OPD yang berwenang.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative min-w-[220px] flex-1 sm:max-w-[280px]">
          <span className="sr-only">Cari laporan</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" strokeWidth={2} aria-hidden="true" />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari kode, kategori, alamat…"
            className="h-10 w-full rounded-control border border-border bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-border-control focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </label>
        <div role="group" aria-label="Saring antrean" className="flex flex-wrap gap-2">
          {tabItem.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "h-10 cursor-pointer rounded-full border px-4 text-[13.5px] font-medium transition-[background-color,border-color,color,transform] duration-[var(--duration-cepat)] active:scale-[0.97]",
                tab === t.id ? "border-brand bg-brand text-fg-inverse" : "border-border bg-card text-fg hover:border-brand hover:text-brand",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <MenuUrutan
          ukuran="sedang"
          className="ml-auto"
          nilai={urutTerbaru ? "terbaru" : "skor"}
          onPilih={(v) => setUrutTerbaru(v === "terbaru")}
          opsi={[{ value: "skor", label: "Skor prioritas", panjang: "Skor prioritas tertinggi" }, { value: "terbaru", label: "Terbaru", panjang: "Laporan terbaru" }]}
        />
      </div>

      {antrean.length === 0 ? (
        <EmptyState
          ikon={<Inbox className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
          judul="Tidak ada laporan menunggu verifikasi"
          deskripsi="Laporan baru dari warga akan muncul di sini, diurutkan dari skor prioritas tertinggi."
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 [&>*]:min-w-0 lg:grid-cols-[minmax(320px,380px)_1fr]">
          <div className="rounded-large border border-border bg-card p-2 shadow-card lg:sticky lg:top-[88px] lg:max-h-[calc(100dvh-112px)] lg:overflow-y-auto">
            {daftar.length === 0 ? (
              <p className="px-3 py-8 text-center text-[14px] text-fg-muted">Tidak ada laporan yang cocok.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {daftar.map((a) => (
                  <KartuAntrean key={a.id} a={a} foto={fotoAduan[a.id] ?? null} terpilih={a.id === dipilih} onPilih={() => pilih(a.id)} />
                ))}
              </ul>
            )}
          </div>

          <div
            className={cn(
              "rounded-large border border-border bg-card p-5 shadow-card transition-opacity duration-[var(--duration-sedang)] sm:p-6",
              memuat && "opacity-60",
            )}
            aria-busy={memuat}
          >
            {detail ? (
              <DetailLaporan key={detail.id} d={detail} opdAktif={opdAktif} jenisPerKategori={jenisPerKategori} onSelesai={selesai} />
            ) : (
              <p className="py-16 text-center text-[14px] text-fg-muted">Pilih laporan di sebelah kiri.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
