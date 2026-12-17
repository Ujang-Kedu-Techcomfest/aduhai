"use client";

import { penilaianBelumBeres } from "@/components/ui/ikon-notif";
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Camera,
  Check,
  CheckCheck,
  Clock,
  Inbox,
  Lock,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Star,
  TriangleAlert,
} from "lucide-react";
import {
  muatNotifikasiPetugasAksi,
  simpanPrefNotifPetugasAksi,
  tandaiDibacaPetugasAksi,
  tandaiSemuaDibacaPetugasAksi,
} from "@/app/petugas/actions";
import { EmptyState, Pagination, ResponsiveDialog, useToast } from "@/components/ui";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { cn } from "@/lib/cn";
import { useNotifikasiRealtime } from "@/lib/notifikasi-realtime";
import type { ItemNotifikasi } from "@/server/dal/notifikasi";
import type {
  DaftarNotifPetugas,
  KategoriNotifPetugas,
  PrefNotifPetugas,
} from "@/server/dal/notifikasi-petugas";
import { AppBarHp } from "./halaman-petugas";

type TabNotif = "semua" | "belum_dibaca" | KategoriNotifPetugas;

const UKURAN = 15;

function ikonJenisNotif(jenis: string, judul?: string | null): { ikon: React.ReactNode; kelas: string } {
  if (penilaianBelumBeres(jenis, judul)) {
    return {
      ikon: <TriangleAlert className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />,
      kelas: "bg-attention-bg text-attention-fg",
    };
  }
  if (jenis === "foto_ulang") {
    return {
      ikon: <Camera className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />,
      kelas: "bg-attention-bg text-attention-fg",
    };
  }
  if (jenis === "aduan_selesai") {
    return {
      ikon: <Check className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />,
      kelas: "bg-status-sukses-bg text-status-sukses-fg",
    };
  }
  if (jenis === "lewat_batas" || jenis === "pengingat_batas") {
    return {
      ikon: <Clock className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />,
      kelas: "bg-attention-bg text-attention-fg",
    };
  }
  if (jenis === "laporan_ulang") {
    return {
      ikon: <RotateCcw className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />,
      kelas: "bg-status-bahaya-bg text-status-bahaya-fg",
    };
  }
  if (jenis === "bukti_ditinjau") {
    return {
      ikon: <Scale className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />,
      kelas: "bg-status-info-bg text-status-info-fg",
    };
  }
  if (jenis === "tanggapan") {
    return {
      ikon: <Star className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />,
      kelas: "bg-status-sukses-bg text-status-sukses-fg",
    };
  }
  return {
    ikon: <Inbox className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />,
    kelas: "bg-status-info-bg text-status-info-fg",
  };
}

function kelompokHari(dibuatPada: Date | string, sekarang: Date): "HARI INI" | "KEMARIN" | "SEBELUMNYA" {
  const d = dibuatPada instanceof Date ? dibuatPada : new Date(dibuatPada);
  const tglItem = hariIniJakarta(d);
  const hariIni = hariIniJakarta(sekarang);
  if (tglItem === hariIni) return "HARI INI";
  if (tglItem === tambahHari(hariIni, -1)) return "KEMARIN";
  return "SEBELUMNYA";
}

function formatWaktuNotif(dibuatPada: Date | string, sekarang: Date): string {
  const d = dibuatPada instanceof Date ? dibuatPada : new Date(dibuatPada);
  const selisihMenit = Math.max(0, Math.floor((sekarang.getTime() - d.getTime()) / 60_000));
  if (selisihMenit < 1) return "Baru saja";
  if (selisihMenit < 60) return `${selisihMenit} menit lalu`;
  const jam = Math.floor(selisihMenit / 60);
  if (jam < 24 && kelompokHari(d, sekarang) === "HARI INI") return `${jam} jam lalu`;
  const pukul = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
  if (kelompokHari(d, sekarang) === "KEMARIN") return `Kemarin ${pukul}`;
  const tgl = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
  }).format(d);
  return `${tgl} ${pukul}`;
}

export function NotifikasiPetugasClient({
  userId,
  awal,
  prefAwal,
}: {
  userId: string;
  awal: DaftarNotifPetugas;
  prefAwal: PrefNotifPetugas;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [data, setData] = React.useState<DaftarNotifPetugas>(awal);
  const [tab, setTab] = React.useState<TabNotif>("semua");
  const [halaman, setHalaman] = React.useState(1);
  const [sedangMuat, startMuat] = React.useTransition();
  const [bukaPref, setBukaPref] = React.useState(false);
  const [pref, setPref] = React.useState<PrefNotifPetugas>(prefAwal);
  const [sekarang] = React.useState(() => new Date());

  const muatUlang = React.useCallback((tabTarget: TabNotif, halTarget: number) => {
    const opsi =
      tabTarget === "semua"
        ? { tab: "semua" as const, halaman: halTarget, ukuran: UKURAN }
        : tabTarget === "belum_dibaca"
          ? { tab: "belum_dibaca" as const, halaman: halTarget, ukuran: UKURAN }
          : { tab: "semua" as const, kategori: tabTarget, halaman: halTarget, ukuran: UKURAN };

    startMuat(async () => {
      const h = await muatNotifikasiPetugasAksi(opsi);
      if (h.ok) setData(h.data);
    });
  }, []);

  const segarkanSaatRealtime = React.useCallback(() => {
    muatUlang(tab, halaman);
  }, [muatUlang, tab, halaman]);

  useNotifikasiRealtime({
    userId,
    onBaru: segarkanSaatRealtime,
    onBerubah: segarkanSaatRealtime,
  });

  function pilihTab(baru: TabNotif) {
    setTab(baru);
    setHalaman(1);
    muatUlang(baru, 1);
  }

  function ubahHalaman(halBaru: number) {
    setHalaman(halBaru);
    muatUlang(tab, halBaru);
  }

  async function klikItem(item: ItemNotifikasi) {
    if (!item.dibaca) {
      setData((lama) => ({
        ...lama,
        belumDibaca: Math.max(0, lama.belumDibaca - 1),
        item: lama.item.map((x) => (x.id === item.id ? { ...x, dibaca: true } : x)),
      }));
      void tandaiDibacaPetugasAksi({ id: item.id });
    }
    if (item.tautan) {
      router.push(item.tautan);
    }
  }

  function tandaiSemua() {
    const kategoriAktif: KategoriNotifPetugas | undefined =
      tab === "tugas" || tab === "hasil_cek" || tab === "keputusan_admin" ? tab : undefined;
    startMuat(async () => {
      const h = await tandaiSemuaDibacaPetugasAksi({ kategori: kategoriAktif });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: "Notifikasi telah ditandai dibaca." });
      muatUlang(tab, halaman);
      router.refresh();
    });
  }

  const grupTampil = React.useMemo(() => {
    const map = new Map<string, ItemNotifikasi[]>();
    for (const item of data.item) {
      const k = kelompokHari(item.dibuatPada, sekarang);
      const arr = map.get(k) ?? [];
      arr.push(item);
      map.set(k, arr);
    }
    return ["HARI INI", "KEMARIN", "SEBELUMNYA"]
      .filter((k) => (map.get(k)?.length ?? 0) > 0)
      .map((k) => ({ label: k, items: map.get(k)! }));
  }, [data.item, sekarang]);

  const totalHalaman = Math.max(1, Math.ceil(data.total / UKURAN));

  const daftarTab: Array<{ id: TabNotif; label: string }> = [
    { id: "semua", label: "Semua" },
    { id: "belum_dibaca", label: `Belum dibaca (${data.belumDibaca})` },
    { id: "tugas", label: "Tugas" },
    { id: "hasil_cek", label: "Hasil cek" },
    { id: "keputusan_admin", label: "Keputusan admin" },
  ];

  return (
    <div className="pb-10 lg:pb-0">
      {/* App Bar HP sesuai M11 */}
      <AppBarHp
        judul="Notifikasi"
        kembaliHref="/petugas"
        kanan={
          data.belumDibaca > 0 ? (
            <button
              type="button"
              disabled={sedangMuat}
              onClick={tandaiSemua}
              className="cursor-pointer rounded-control px-2 py-1.5 text-[13px] font-semibold text-brand hover:bg-subtle disabled:opacity-50"
            >
              Tandai dibaca
            </button>
          ) : undefined
        }
      />

      <div className="space-y-4 px-4 pt-4 lg:space-y-5 lg:px-0 lg:pt-0">
        {/* Header Desktop (D07) */}
        <div className="hidden items-start justify-between gap-4 lg:flex">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-fg">Notifikasi</h1>
            <p className="mt-1 text-[14px] text-fg-muted">
              Pemberitahuan tugas, hasil pemeriksaan bukti, dan keputusan admin.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              disabled={data.belumDibaca === 0 || sedangMuat}
              onClick={tandaiSemua}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-control border border-border bg-card px-3.5 text-[13.5px] font-semibold text-fg transition-colors hover:border-border-control hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4 text-fg-muted" strokeWidth={2} aria-hidden="true" />
              Tandai Semua Dibaca
            </button>
            <button
              type="button"
              onClick={() => setBukaPref(true)}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-control border border-border bg-card px-3.5 text-[13.5px] font-semibold text-fg transition-colors hover:border-border-control hover:bg-subtle"
            >
              <SlidersHorizontal className="h-4 w-4 text-fg-muted" strokeWidth={2} aria-hidden="true" />
              Pengaturan Notifikasi
            </button>
          </div>
        </div>

        {/* Pil kategori sesuai M11 & D07 */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Kategori notifikasi"
        >
          {daftarTab.map((t) => {
            const aktif = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={aktif}
                onClick={() => pilihTab(t.id)}
                className={cn(
                  "inline-flex h-10 shrink-0 cursor-pointer items-center rounded-full px-4 text-[13px] font-semibold transition-colors",
                  aktif
                    ? "bg-brand text-fg-inverse"
                    : "border border-border bg-card text-fg-muted-strong hover:border-border-control hover:bg-subtle",
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Daftar Notifikasi terkelompok HARI INI / KEMARIN / SEBELUMNYA */}
        <div className="overflow-hidden rounded-card border border-border bg-card shadow-card">
          {grupTampil.length === 0 ? (
            <div>
              <EmptyState
                className="rounded-none border-0"
                ikon={<Bell className="h-6 w-6" strokeWidth={1.8} />}
                judul="Belum ada notifikasi"
                deskripsi={
                  tab === "belum_dibaca"
                    ? "Semua pemberitahuan Anda sudah dibaca."
                    : "Pemberitahuan tugas baru, hasil cek bukti, dan batas waktu akan tampil di sini."
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {grupTampil.map((grup) => (
                <section key={grup.label}>
                  <div className="bg-subtle/55 px-4 py-2 text-[11px] font-bold tracking-wider text-fg-muted uppercase lg:px-5">
                    {grup.label}
                  </div>
                  <ul className="divide-y divide-border">
                    {grup.items.map((n) => {
                      const g = ikonJenisNotif(n.jenis, n.judul);
                      return (
                        <li key={n.id}>
                          <button
                            type="button"
                            onClick={() => void klikItem(n)}
                            className={cn(
                              "flex w-full cursor-pointer items-start gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-subtle/70 lg:px-5",
                              !n.dibaca && "bg-selection-bg/35",
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]",
                                g.kelas,
                              )}
                            >
                              {g.ikon}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p
                                className={cn(
                                  "text-[13.5px] leading-snug text-fg",
                                  !n.dibaca ? "font-bold" : "font-medium",
                                )}
                              >
                                {n.judul}
                              </p>
                              {n.isi && (
                                <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-relaxed text-fg-muted">
                                  {n.isi}
                                </p>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-2 pl-2">
                              <span className="whitespace-nowrap text-[11.5px] text-fg-muted tabular-nums">
                                {formatWaktuNotif(n.dibuatPada, sekarang)}
                              </span>
                              {!n.dibaca && (
                                <span
                                  aria-label="Belum dibaca"
                                  className="h-2 w-2 shrink-0 rounded-full bg-status-bahaya-fg"
                                />
                              )}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {data.total > UKURAN && (
            <div className="border-t border-border px-4 py-3.5 lg:px-5">
              <Pagination
                halaman={halaman}
                totalHalaman={totalHalaman}
                mulai={data.total === 0 ? 0 : (halaman - 1) * UKURAN + 1}
                selesai={Math.min(halaman * UKURAN, data.total)}
                totalItem={data.total}
                onPindah={ubahHalaman}
              />
            </div>
          )}
        </div>

        <div className="rounded-card bg-subtle px-4 py-3 text-[12.5px] text-fg-muted-strong lg:px-5">
          Notifikasi penting juga dikirim lewat WhatsApp atau email dinas sesuai Pengaturan Notifikasi.
        </div>
      </div>

      {/* Modal Pengaturan Notifikasi (Desktop D07) */}
      <ResponsiveDialog
        terbuka={bukaPref}
        onTutup={() => setBukaPref(false)}
        judul="Pengaturan Notifikasi"
        deskripsi="Atur pemberitahuan yang dikirim ke akun petugas lapangan Anda."
      >
        <FormPreferensiNotifPetugas
          nilaiAwal={pref}
          onBatal={() => setBukaPref(false)}
          onTersimpan={(baru) => {
            setPref(baru);
            setBukaPref(false);
            tampilkanToast({ jenis: "sukses", pesan: "Pengaturan notifikasi disimpan." });
          }}
        />
      </ResponsiveDialog>
    </div>
  );
}

function FormPreferensiNotifPetugas({
  nilaiAwal,
  onBatal,
  onTersimpan,
}: {
  nilaiAwal: PrefNotifPetugas;
  onBatal: () => void;
  onTersimpan: (v: PrefNotifPetugas) => void;
}) {
  const [nilai, setNilai] = React.useState<PrefNotifPetugas>(nilaiAwal);
  const [sedangSimpan, startSimpan] = React.useTransition();
  const [galat, setGalat] = React.useState<string | null>(null);

  function simpan(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    startSimpan(async () => {
      const h = await simpanPrefNotifPetugasAksi(nilai);
      if (!h.ok) {
        setGalat(h.pesan);
        return;
      }
      onTersimpan(nilai);
    });
  }

  return (
    <form onSubmit={simpan} className="space-y-3">
      <div className="divide-y divide-border rounded-card border border-border px-4">
        <BarisTogglePref
          judul="Tugas baru ditugaskan"
          subjudul="Pemberitahuan wajib saat operator menugaskan aduan baru"
          aktif
          terkunci
        />
        <BarisTogglePref
          judul="Permintaan foto ulang dari admin"
          subjudul="Pemberitahuan wajib bila bukti perlu dipotret ulang"
          aktif
          terkunci
        />
        <BarisTogglePref
          judul="Hasil pemeriksaan bukti"
          subjudul="Saat bukti lolos cek otomatis atau disahkan admin"
          aktif={nilai.hasilCek}
          onUbah={(v) => setNilai((s) => ({ ...s, hasilCek: v }))}
        />
        <BarisTogglePref
          judul="Pengingat batas waktu"
          subjudul="Pengingat 1 hari sebelum target selesai dan saat lewat batas"
          aktif={nilai.batasWaktu}
          onUbah={(v) => setNilai((s) => ({ ...s, batasWaktu: v }))}
        />
      </div>

      {galat && (
        <p role="alert" className="rounded-control bg-status-bahaya-bg px-3 py-2 text-[13px] text-status-bahaya-fg">
          {galat}
        </p>
      )}

      <div className="flex justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onBatal}
          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-control border border-border bg-card px-4 text-[13.5px] font-semibold text-fg hover:bg-subtle"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={sedangSimpan}
          className="inline-flex h-10 cursor-pointer items-center justify-center rounded-control bg-brand px-4 text-[13.5px] font-semibold text-fg-inverse hover:bg-brand/92 disabled:opacity-60"
        >
          {sedangSimpan ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
    </form>
  );
}

export function BarisTogglePref({
  judul,
  subjudul,
  aktif,
  terkunci = false,
  onUbah,
}: {
  judul: string;
  subjudul?: string;
  aktif: boolean;
  terkunci?: boolean;
  onUbah?: (baru: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3.5">
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-[14px] font-semibold text-fg">{judul}</p>
          {terkunci && (
            <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2 py-0.5 text-[10.5px] font-semibold text-fg-muted">
              <Lock className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
              Wajib
            </span>
          )}
        </div>
        {subjudul && <p className="mt-0.5 text-[12px] text-fg-muted">{subjudul}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={aktif}
        aria-label={judul}
        disabled={terkunci}
        onClick={() => !terkunci && onUbah?.(!aktif)}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors",
          terkunci ? "cursor-not-allowed bg-brand/75 opacity-80" : "cursor-pointer",
          !terkunci && (aktif ? "bg-brand" : "bg-border-control"),
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "h-6 w-6 rounded-full bg-white shadow-xs transition-transform",
            aktif ? "translate-x-5" : "translate-x-0",
          )}
        />
      </button>
    </div>
  );
}
