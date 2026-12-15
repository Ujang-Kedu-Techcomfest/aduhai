"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, CheckCircle2, Loader2, RotateCcw, ShieldCheck, Star } from "lucide-react";
import { Skeleton, Textarea, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { ItemVerifikasiUi } from "@/components/warga/verifikasi-helper";
import { kirimTanggapanAksi, muatDetailVerifikasiAksi } from "@/app/warga/verifikasi/actions";

const LABEL_BINTANG: Record<number, string> = {
  1: "Tidak Puas",
  2: "Kurang Puas",
  3: "Cukup",
  4: "Puas",
  5: "Sangat Puas",
};

const ASPEK_BAGUS = [
  "Cepat ditangani",
  "Hasil rapi & kuat",
  "Lokasi bersih",
  "Info status jelas",
];

const ASPEK_KURANG = [
  "Terlalu lama",
  "Hasil kurang rapi",
  "Sisa material berserakan",
  "Tidak ada kabar",
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Penilaian hasil perbaikan oleh warga (dulu halaman Verifikasi Perbaikan), kini menempel di detail Laporanku.
 * Memuat data verifikasi aduan sendiri; logika kirim & tiket ulang tidak berubah.
 */
export function PanelPenilaianPerbaikan({
  aduanId,
  onTerkirim,
}: {
  aduanId: string;
  onTerkirim?: (status: ItemVerifikasiUi["status"]) => void;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [itemAktif, setItem] = React.useState<ItemVerifikasiUi | null>(null);
  const [gagal, setGagal] = React.useState(false);
  const [bintang, setBintang] = React.useState<number>(4);
  const [hoverBintang, setHoverBintang] = React.useState<number>(0);
  const [aspekTerpilih, setAspekTerpilih] = React.useState<string[]>(["Cepat ditangani", "Hasil rapi & kuat"]);
  const [komentar, setKomentar] = React.useState("");
  const [sedangKirim, setSedangKirim] = React.useState(false);
  const memuatDetailId: string | null = null;

  React.useEffect(() => {
    let batal = false;
    if (!UUID_REGEX.test(aduanId)) return;
    muatDetailVerifikasiAksi(aduanId)
      .then((d) => {
        if (batal) return;
        if (d) setItem(d);
        else setGagal(true);
      })
      .catch(() => !batal && setGagal(true));
    return () => {
      batal = true;
    };
  }, [aduanId]);

  // Pembaruan daftar lama (setDaftarItem) diterjemahkan ke satu item.
  const setDaftarItem = (f: (prev: ItemVerifikasiUi[]) => ItemVerifikasiUi[]) =>
    setItem((cur) => {
      if (!cur) return cur;
      const baru = f([cur])[0];
      if (baru.status !== cur.status || baru.tanggapanSaya !== cur.tanggapanSaya) onTerkirim?.(baru.status);
      return baru;
    });

  if (gagal) {
    return (
      <p className="rounded-card border border-border bg-card p-4 text-[13px] text-fg-muted-strong">
        Data penilaian perbaikan belum bisa dimuat. Coba muat ulang halaman.
      </p>
    );
  }
  if (!itemAktif) return <Skeleton className="h-64 w-full rounded-card" />;

  function handleUbahBintang(nilaiBaru: number) {
    const sebelumnyaPositif = bintang >= 4;
    const sekarangPositif = nilaiBaru >= 4;
    setBintang(nilaiBaru);
    if (sebelumnyaPositif !== sekarangPositif) {
      setAspekTerpilih([]);
    }
  }

  function toggleAspek(label: string) {
    setAspekTerpilih((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label],
    );
  }

  function handlePilihBelumBeres() {
    if (!itemAktif) return;
    router.push(`/warga/lapor?step=3&ulang=${encodeURIComponent(itemAktif.aduanId)}`);
  }

  async function handleKirimPenilaian() {
    if (!itemAktif) return;

    const catatanGabungan = [
      aspekTerpilih.length > 0 ? aspekTerpilih.join(", ") : "",
      komentar.trim(),
    ]
      .filter(Boolean)
      .join(" — ")
      .slice(0, 200);

    setSedangKirim(true);

    // Jika item berasal dari DB (UUID asli), kirim via server action
    if (!itemAktif.isContoh && UUID_REGEX.test(itemAktif.aduanId)) {
      try {
        const fd = new FormData();
        fd.set("aduanId", itemAktif.aduanId);
        fd.set("nilai", "beres");
        fd.set("bintang", String(bintang));
        if (catatanGabungan) fd.set("komentar", catatanGabungan);

        const res = await kirimTanggapanAksi(fd);
        if (!res.ok) {
          tampilkanToast({ jenis: "gagal", pesan: res.pesan });
          setSedangKirim(false);
          return;
        }

        setDaftarItem((prev) =>
          prev.map((it) =>
            it.aduanId === itemAktif.aduanId
              ? {
                  ...it,
                  status:
                    res.status === "selesai_terverifikasi"
                      ? "selesai_terverifikasi"
                      : it.status,
                  bolehMenilai: false,
                  tanggapanSaya: {
                    nilai: "beres",
                    bintang,
                    komentar: catatanGabungan || null,
                    dibuatPada: new Date(),
                  },
                }
              : it,
          ),
        );
        tampilkanToast({
          jenis: "sukses",
          pesan: "Penilaian perbaikan berhasil dikirim. Terima kasih!",
        });
      } catch {
        tampilkanToast({
          jenis: "gagal",
          pesan: "Terjadi gangguan jaringan saat mengirim penilaian.",
        });
      } finally {
        setSedangKirim(false);
      }
      return;
    }

    // Mode pratinjau UI/UX (data contoh)
    setDaftarItem((prev) =>
      prev.map((it) =>
        it.aduanId === itemAktif.aduanId
          ? {
              ...it,
              status: "selesai_terverifikasi",
              bolehMenilai: false,
              tanggapanSaya: {
                nilai: "beres",
                bintang,
                komentar: catatanGabungan || null,
                dibuatPada: new Date(),
              },
            }
          : it,
      ),
    );
    setSedangKirim(false);
    tampilkanToast({
      jenis: "sukses",
      pesan: "Penilaian kepuasan Anda berhasil dikirim!",
    });
  }

  const bintangTampil = hoverBintang > 0 ? hoverBintang : bintang;
  const opsiAspekAktif = bintang >= 4 ? ASPEK_BAGUS : ASPEK_KURANG;
  const hanyaBaca =
    itemAktif !== null &&
    (!itemAktif.bolehMenilai ||
      itemAktif.status === "selesai_terverifikasi" ||
      itemAktif.tanggapanSaya !== null);

  return (
    <div id="penilaian" className="scroll-mt-28 space-y-4">
                {/* 3 Kartu Ringkasan Verifikasi AI */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-card border border-border bg-card px-4 py-3.5 shadow-2xs">
                    <div className="text-xs font-medium text-fg-muted-strong">
                      Keaslian Foto
                    </div>
                    <div className="mt-1 text-sm font-bold text-status-sukses-fg tabular-nums">
                      {itemAktif.keaslianFoto}
                    </div>
                    <div className="mt-0.5 text-[11px] text-fg-muted">
                      Validasi GPS &amp; kamera lokasi
                    </div>
                  </div>
                  <div className="rounded-card border border-border bg-card px-4 py-3.5 shadow-2xs">
                    <div className="text-xs font-medium text-fg-muted-strong">
                      Deteksi Kondisi Akhir
                    </div>
                    <div className="mt-1 text-sm font-bold text-status-sukses-fg">
                      {itemAktif.deteksiAi}
                    </div>
                    <div className="mt-0.5 text-[11px] text-fg-muted">
                      Pemindaian visual Before–After
                    </div>
                  </div>
                  <div className="rounded-card border border-border bg-card px-4 py-3.5 shadow-2xs">
                    <div className="text-xs font-medium text-fg-muted-strong">
                      Status Verifikasi
                    </div>
                    <div className="mt-1 text-sm font-bold text-status-sukses-fg tabular-nums">
                      {itemAktif.status === "selesai_terverifikasi"
                        ? "Ditutup (Tuntas)"
                        : itemAktif.sisaHari > 0
                          ? `Sisa ${itemAktif.sisaHari} hari`
                          : "Siap diverifikasi"}
                    </div>
                    <div className="mt-0.5 text-[11px] text-fg-muted">
                      Masa tanggapan warga 14 hari
                    </div>
                  </div>
                </div>

                {/* Bagian Nilai Hasil Perbaikan (Read-only bila Selesai Terverifikasi atau sudah dinilai) */}
                <div className="rounded-card border border-border bg-card p-4 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-fg">
                          {hanyaBaca
                            ? "Status Verifikasi Perbaikan"
                            : "Nilai hasil perbaikan"}
                        </h3>
                        {itemAktif.status === "selesai_terverifikasi" ? (
                          <span className="rounded-full bg-status-sukses-bg px-3 py-1 text-xs font-semibold text-status-sukses-fg">
                            Selesai Terverifikasi
                          </span>
                        ) : itemAktif.tanggapanSaya ? (
                          <span className="rounded-full bg-status-sukses-bg px-3 py-1 text-xs font-semibold text-status-sukses-fg">
                            Sudah Dinilai
                          </span>
                        ) : itemAktif.sisaHari > 0 ? (
                          <span className="rounded-full bg-status-peringatan-bg px-3 py-1 text-xs font-semibold text-status-peringatan-fg tabular-nums">
                            Sisa {itemAktif.sisaHari} hari untuk menilai
                          </span>
                        ) : (
                          <span className="rounded-full bg-status-peringatan-bg px-3 py-1 text-xs font-semibold text-status-peringatan-fg">
                            Menunggu Verifikasi Warga
                          </span>
                        )}
                      </div>

                      {/* Tampilan Read-Only bila sudah selesai terverifikasi, sudah dinilai, atau tidak bisa menilai */}
                      {hanyaBaca ? (
                        <div className="space-y-3 rounded-control border border-border bg-page p-4">
                          {itemAktif.tanggapanSaya ? (
                            itemAktif.tanggapanSaya.nilai === "beres" ? (
                              <>
                                <div className="flex items-center gap-2 text-sm font-bold text-status-sukses-fg">
                                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                  <span>Perbaikan dinyatakan sudah beres</span>
                                </div>
                                {itemAktif.tanggapanSaya.bintang && (
                                  <div className="flex items-center gap-1.5">
                                    {[1, 2, 3, 4, 5].map((n) => (
                                      <Star
                                        key={n}
                                        className={cn(
                                          "h-4 w-4",
                                          n <=
                                            (itemAktif.tanggapanSaya?.bintang ??
                                              0)
                                            ? "fill-[#F59E0B] text-[#F59E0B]"
                                            : "text-slate-300",
                                        )}
                                        aria-hidden="true"
                                      />
                                    ))}
                                    <span className="ml-1 text-xs font-semibold text-fg-muted-strong">
                                      {itemAktif.tanggapanSaya.bintang} dari 5 ·{" "}
                                      {
                                        LABEL_BINTANG[
                                          itemAktif.tanggapanSaya.bintang
                                        ]
                                      }
                                    </span>
                                  </div>
                                )}
                                {itemAktif.tanggapanSaya.komentar && (
                                  <p className="text-xs sm:text-sm text-fg">
                                    &ldquo;{itemAktif.tanggapanSaya.komentar}&rdquo;
                                  </p>
                                )}
                                <p className="text-xs text-fg-muted-strong">
                                  Verifikasi untuk aduan ini sudah selesai dan
                                  tidak dapat diubah kembali.
                                </p>
                              </>
                            ) : (
                              <>
                                <div className="flex items-center gap-2 text-sm font-bold text-status-bahaya-fg">
                                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                                  <span>
                                    Tiket Laporan Ulang Dibuka
                                    {itemAktif.laporanUlang
                                      ? ` · #${itemAktif.laporanUlang.kode}`
                                      : ""}
                                  </span>
                                </div>
                                {itemAktif.tanggapanSaya.komentar && (
                                  <p className="text-xs sm:text-sm text-fg">
                                    Catatan: {itemAktif.tanggapanSaya.komentar}
                                  </p>
                                )}
                                <Link
                                  href="/warga/laporanku"
                                  className="inline-flex text-xs font-semibold text-brand hover:underline"
                                >
                                  Pantau tiket baru di Laporanku →
                                </Link>
                              </>
                            )
                          ) : (
                            <>
                              <div className="flex items-center gap-2 text-sm font-bold text-status-sukses-fg">
                                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span>
                                  {itemAktif.status === "selesai_terverifikasi"
                                    ? "Perbaikan telah selesai terverifikasi"
                                    : "Masa verifikasi perbaikan telah berakhir"}
                                </span>
                              </div>
                              <p className="text-xs sm:text-[13px] leading-relaxed text-fg-muted-strong">
                                {itemAktif.status === "selesai_terverifikasi"
                                  ? `Aduan #${itemAktif.kode} sudah berstatus Selesai Terverifikasi oleh ${itemAktif.opdSingkatan} dan warga, sehingga halaman ini bersifat hanya-baca dan penilaian atau laporan ulang tidak lagi tersedia.`
                                  : `Batas waktu verifikasi perbaikan untuk aduan #${itemAktif.kode} telah berakhir sehingga tidak dapat lagi dinilai atau diubah.`}
                              </p>
                            </>
                          )}
                        </div>
                      ) : (
                    <>
                      {/* 1. Apakah kerusakannya sudah beres? */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-semibold text-fg">
                            1. Apakah kerusakannya sudah beres?
                          </span>
                          {memuatDetailId === itemAktif.aduanId && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-fg-muted">
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                              Memuat foto bukti...
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="flex items-center gap-3 rounded-card border-2 border-brand bg-selection-bg p-3.5 text-left">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                              <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                            </span>
                            <div>
                              <div className="text-sm font-bold text-brand">
                                Sudah beres
                              </div>
                              <div className="text-xs text-fg-muted-strong">
                                Beri nilai hasil perbaikan
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handlePilihBelumBeres}
                            className="flex cursor-pointer items-center gap-3 rounded-card border border-border bg-card p-3.5 text-left transition-all hover:border-status-bahaya-fg hover:bg-status-bahaya-bg/25"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-status-bahaya-fg text-white">
                              <RotateCcw className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <div className="text-sm font-bold text-status-bahaya-fg">
                                Belum beres
                              </div>
                              <div className="text-xs text-fg-muted-strong">
                                Buka tiket laporan ulang (Step 3)
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>

                    <>

                      {/* 2. Seberapa puas dengan hasil perbaikannya? */}
                      <div className="space-y-2">
                        <div className="text-xs sm:text-sm font-semibold text-fg">
                          2. Seberapa puas dengan hasil perbaikannya?
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <div
                            className="flex items-center gap-1"
                            onMouseLeave={() => setHoverBintang(0)}
                          >
                            {[1, 2, 3, 4, 5].map((n) => {
                              const aktif = n <= bintangTampil;
                              return (
                                <button
                                  key={n}
                                  type="button"
                                  onMouseEnter={() => setHoverBintang(n)}
                                  onClick={() => handleUbahBintang(n)}
                                  aria-label={`Beri ${n} bintang`}
                                  className="cursor-pointer rounded p-0.5 transition-transform hover:scale-110"
                                >
                                  <Star
                                    className={cn(
                                      "h-7 w-7 transition-colors",
                                      aktif
                                        ? "fill-[#F59E0B] text-[#F59E0B]"
                                        : "text-slate-300",
                                    )}
                                    aria-hidden="true"
                                  />
                                </button>
                              );
                            })}
                          </div>
                          <span className="text-xs sm:text-sm font-semibold text-fg-muted-strong tabular-nums">
                            {bintang} dari 5 · {LABEL_BINTANG[bintang]}
                          </span>
                        </div>
                      </div>

                      {/* 3. Yang sudah bagus / perlu diperbaiki */}
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          <span className="text-xs sm:text-sm font-semibold text-fg">
                            {bintang >= 4
                              ? "3. Yang sudah bagus"
                              : "3. Yang perlu diperbaiki"}
                          </span>
                          <span className="text-xs text-fg-muted">
                            (opsional, boleh lebih dari satu)
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {opsiAspekAktif.map((label) => {
                            const dipilih = aspekTerpilih.includes(label);
                            return (
                              <button
                                key={label}
                                type="button"
                                onClick={() => toggleAspek(label)}
                                aria-pressed={dipilih}
                                className={cn(
                                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                                  dipilih
                                    ? "border-brand bg-brand text-white"
                                    : "border-border bg-card text-fg hover:bg-subtle",
                                )}
                              >
                                {dipilih && (
                                  <Check
                                    className="h-3.5 w-3.5"
                                    strokeWidth={2.5}
                                    aria-hidden="true"
                                  />
                                )}
                                <span>{label}</span>
                              </button>
                            );
                          })}
                        </div>

                        <p className="text-[11px] leading-relaxed text-fg-muted">
                          Jika memberi 1–3 bintang, pilihannya berganti: Terlalu
                          lama · Hasil kurang rapi · Sisa material berserakan ·
                          Tidak ada kabar.
                        </p>
                      </div>

                      {/* Komentar opsional */}
                      <div className="relative">
                        <Textarea
                          value={komentar}
                          maxLength={200}
                          onChange={(e) => setKomentar(e.target.value)}
                          placeholder="Tulis catatan untuk dinas (opsional)"
                          rows={3}
                          className="pb-6"
                        />
                        <span className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-fg-muted tabular-nums">
                          {komentar.length}/200
                        </span>
                      </div>

                      {/* Bar Kirim Penilaian */}
                      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-[11px] leading-relaxed text-fg-muted-strong sm:max-w-md">
                          Nilai Anda dihitung ke kinerja {itemAktif.opdNama} dan
                          petugas yang mengerjakan. Komentar hanya dilihat admin
                          dan dinas.
                        </p>
                        <button
                          type="button"
                          disabled={sedangKirim}
                          onClick={handleKirimPenilaian}
                          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-control bg-brand px-5 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover disabled:opacity-60"
                        >
                          {sedangKirim ? "Mengirim..." : "Kirim penilaian"}
                        </button>
                      </div>
                    </>
                  </>
                )}
              </div>
    </div>
  );
}
