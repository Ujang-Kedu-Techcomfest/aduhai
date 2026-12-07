"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import { cekAwalBuktiAksi, kirimBuktiAksi, mulaiKerjakanAksi } from "@/app/petugas/actions";
import { IlustrasiHpBukti, formatJenisKerusakan } from "@/components/opd/halaman-opd";
import { ResponsiveDialog } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { HasilBukti } from "@/server/ai/bandingkan-bukti";
import type { CekBukti } from "@/server/bukti/periksa";
import type { KonteksBuktiPetugas } from "@/server/dal/petugas-tampilan";
import {
  AppBarHp,
  KartuUnggahLewatHp,
  hitungJarakMeter,
  urlNavigasiGoogleMaps,
} from "./halaman-petugas";

type LangkahAlur =
  | "izin"
  | "kamera"
  | "pratinjau"
  | "memeriksa"
  | "lolos"
  | "perlu_tinjau"
  | "gagal";

type PosisiGps = {
  lat: number;
  lng: number;
  akurasiM: number;
};

function labelTingkatKeyakinan(nilai: number): string {
  if (nilai >= 0.75) return "Keyakinan Tinggi";
  if (nilai >= 0.5) return "Keyakinan Sedang";
  return "Keyakinan Rendah";
}

function formatJamSekarangWib(): { tanggal: string; jam: string } {
  const sekarang = new Date();
  const tanggal = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(sekarang);
  const jam = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(sekarang)
    .replace(":", ".");
  return { tanggal, jam };
}

export function AlurBuktiPetugasClient({
  konteks,
  perangkatMobile,
}: {
  konteks: KonteksBuktiPetugas;
  perangkatMobile: boolean;
}) {
  const judulJenis = formatJenisKerusakan(konteks.jenisKerusakan, konteks.kategoriNama);
  const statusBisaBukti = ["dikerjakan", "foto_ulang", "dibuka_kembali"].includes(konteks.status);

  const [langkah, setLangkah] = React.useState<LangkahAlur>("izin");
  const [arahKamera, setArahKamera] = React.useState<"environment" | "user">("environment");
  const [galatIzin, setGalatIzin] = React.useState<string | null>(null);
  const [sedangMemintaIzin, setSedangMemintaIzin] = React.useState(false);

  const [gps, setGps] = React.useState<PosisiGps | null>(null);
  const [galatGps, setGalatGps] = React.useState<string | null>(null);

  const [berkasFoto, setBerkasFoto] = React.useState<File | null>(null);
  const [pratinjauUrl, setPratinjauUrl] = React.useState<string | null>(null);
  const [gpsSaatFoto, setGpsSaatFoto] = React.useState<PosisiGps | null>(null);
  const [waktuFoto, setWaktuFoto] = React.useState<{ tanggal: string; jam: string }>(() => formatJamSekarangWib());

  const [cekAwal, setCekAwal] = React.useState<CekBukti[] | null>(null);
  const [sedangCekAwal, setSedangCekAwal] = React.useState(false);
  const [catatan, setCatatan] = React.useState("");

  const [hasilCekAkhir, setHasilCekAkhir] = React.useState<CekBukti[]>([]);
  const [hasilAiAkhir, setHasilAiAkhir] = React.useState<HasilBukti | null>(null);
  const [pesanGagalAkhir, setPesanGagalAkhir] = React.useState<string | null>(null);

  const [lihatFotoSebelum, setLihatFotoSebelum] = React.useState(false);
  const [tampilkanOverlaySudut, setTampilkanOverlaySudut] = React.useState(true);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const watchIdRef = React.useRef<number | null>(null);

  const matikanKamera = React.useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const matikanGps = React.useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  // Bersihkan kamera, GPS, & blob URL saat keluar halaman
  React.useEffect(() => {
    return () => {
      matikanKamera();
      matikanGps();
    };
  }, [matikanKamera, matikanGps]);

  React.useEffect(() => {
    return () => {
      if (pratinjauUrl) URL.revokeObjectURL(pratinjauUrl);
    };
  }, [pratinjauUrl]);

  // Pasang stream ke elemen <video> saat langkah === "kamera"
  React.useEffect(() => {
    if (langkah === "kamera" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [langkah]);

  const mulaiPantauGps = React.useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGalatGps("Browser ini tidak mendukung layanan lokasi GPS.");
      return;
    }
    matikanGps();
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGalatGps(null);
        setGps({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          akurasiM: pos.coords.accuracy,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGalatGps("Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser HP Anda.");
        } else {
          setGalatGps("Menunggu sinyal GPS yang lebih stabil…");
        }
      },
      { enableHighAccuracy: true, maximumAge: 4000, timeout: 15000 },
    );
  }, [matikanGps]);

  const bukaAliranKamera = React.useCallback(
    async (mode: "environment" | "user") => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        throw new Error("Kamera langsung memerlukan koneksi aman (HTTPS) dan browser HP modern.");
      }
      matikanKamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1600 },
          height: { ideal: 1200 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    },
    [matikanKamera],
  );

  async function lanjutkanDariIzin() {
    setGalatIzin(null);
    setSedangMemintaIzin(true);
    try {
      await bukaAliranKamera(arahKamera);
      mulaiPantauGps();
      setWaktuFoto(formatJamSekarangWib());
      setLangkah("kamera");
    } catch (e) {
      const pesan =
        e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "PermissionDeniedError")
          ? "Akses kamera diblokir. Izinkan penggunaan kamera pada pengaturan browser HP Anda lalu tekan Lanjutkan."
          : e instanceof Error
            ? e.message
            : "Gagal membuka kamera HP. Pastikan tidak sedang dipakai aplikasi lain.";
      setGalatIzin(pesan);
    } finally {
      setSedangMemintaIzin(false);
    }
  }

  async function balikKamera() {
    const baru = arahKamera === "environment" ? "user" : "environment";
    setArahKamera(baru);
    try {
      await bukaAliranKamera(baru);
    } catch {
      // Bila hanya ada satu kamera di perangkat, pertahankan kamera semula.
      await bukaAliranKamera(arahKamera).catch(() => {});
    }
  }

  async function jepretFoto() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const posisiAktif = gps;
    if (!posisiAktif) {
      setGalatGps("Tunggu sinyal GPS terkunci terlebih dahulu sebelum mengambil foto.");
      return;
    }

    const maksSisi = 1600;
    const rasio = Math.min(1, maksSisi / Math.max(video.videoWidth, video.videoHeight));
    const lebar = Math.round(video.videoWidth * rasio);
    const tinggi = Math.round(video.videoHeight * rasio);

    const kanvas = document.createElement("canvas");
    kanvas.width = lebar;
    kanvas.height = tinggi;
    const ctx = kanvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, lebar, tinggi);

    const blob = await new Promise<Blob | null>((resolve) => kanvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob) return;

    const file = new File([blob], `bukti-${konteks.kode}-${Date.now()}.jpg`, { type: "image/jpeg" });
    const urlBaru = URL.createObjectURL(blob);

    matikanKamera();
    if (pratinjauUrl) URL.revokeObjectURL(pratinjauUrl);

    setBerkasFoto(file);
    setPratinjauUrl(urlBaru);
    setGpsSaatFoto(posisiAktif);
    setWaktuFoto(formatJamSekarangWib());
    setCekAwal(null);
    setLangkah("pratinjau");

    // Jalankan pemeriksaan awal [Sistem] di server tanpa menyimpan
    setSedangCekAwal(true);
    try {
      const fd = new FormData();
      fd.set("aduanId", konteks.id);
      fd.set("lat", String(posisiAktif.lat));
      fd.set("lng", String(posisiAktif.lng));
      fd.set("akurasiM", String(posisiAktif.akurasiM));
      fd.set("foto", file);
      const hasil = await cekAwalBuktiAksi(fd);
      if (hasil.ok) {
        setCekAwal(hasil.cek);
      } else {
        setCekAwal([
          { kode: "lokasi", lolos: false, pesan: hasil.pesan },
        ]);
      }
    } finally {
      setSedangCekAwal(false);
    }
  }

  async function ulangiFoto() {
    setPesanGagalAkhir(null);
    setSedangMemintaIzin(true);
    try {
      await bukaAliranKamera(arahKamera);
      mulaiPantauGps();
      setWaktuFoto(formatJamSekarangWib());
      setLangkah("kamera");
    } catch {
      setLangkah("izin");
    } finally {
      setSedangMemintaIzin(false);
    }
  }

  async function kirimUntukDiperiksa() {
    if (!berkasFoto || !gpsSaatFoto) return;
    setLangkah("memeriksa");
    matikanGps();

    // Pastikan mulai_dikerjakan_pada tercatat (idempoten)
    void mulaiKerjakanAksi({ aduanId: konteks.id }).catch(() => {});

    const fd = new FormData();
    fd.set("aduanId", konteks.id);
    fd.set("foto", berkasFoto);
    fd.set("lat", String(gpsSaatFoto.lat));
    fd.set("lng", String(gpsSaatFoto.lng));
    fd.set("akurasiM", String(gpsSaatFoto.akurasiM));
    if (catatan.trim()) fd.set("catatan", catatan.trim());

    const hasil = await kirimBuktiAksi(fd);
    if (!hasil.ok) {
      setHasilCekAkhir(hasil.cek ?? cekAwal ?? []);
      setHasilAiAkhir(null);
      setPesanGagalAkhir(hasil.pesan);
      setLangkah("gagal");
      return;
    }

    setHasilCekAkhir(hasil.cek);
    setHasilAiAkhir(hasil.ai);
    if (hasil.keputusan === "lolos") {
      setLangkah("lolos");
    } else {
      setLangkah("perlu_tinjau");
    }
  }

  // ── Bila status aduan sudah tidak bisa dikirim bukti ──
  if (!statusBisaBukti) {
    return (
      <div className="mx-auto max-w-lg px-4 py-6 lg:py-2">
        <AppBarHp judul="Foto bukti perbaikan" subjudul={konteks.kode} kembaliHref={`/petugas/aduan/${konteks.id}`} />
        <div className="mt-4 rounded-card border border-border bg-card p-6 text-center shadow-card">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-status-info-bg text-brand">
            <Clock className="h-7 w-7" strokeWidth={2} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[18px] font-bold text-fg">Bukti tidak dapat dikirim saat ini</h2>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-fg-muted">
            Tugas <strong>{konteks.kode}</strong> sedang menunggu hasil pemeriksaan atau sudah selesai.
          </p>
          <Link
            href={`/petugas/aduan/${konteks.id}`}
            className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-[10px] bg-brand px-4 text-[14px] font-semibold text-fg-inverse"
          >
            Kembali ke Detail Tugas
          </Link>
        </div>
      </div>
    );
  }

  // ── Bila dibuka dari laptop/desktop (atau layar >= lg): arahkan ke HP sesuai aturan inti ──
  if (!perangkatMobile) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-5 lg:px-0 lg:py-0">
        <Link
          href={`/petugas/aduan/${konteks.id}`}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-fg-muted hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          Kembali ke Detail Tugas
        </Link>
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-fg">
            Foto bukti perbaikan · {konteks.kode}
          </h1>
          <p className="mt-1 text-[14px] text-fg-muted">
            {judulJenis}
            {konteks.alamat ? ` · ${konteks.alamat}` : ""}
          </p>
        </div>
        <KartuUnggahLewatHp varian="detail" />
        <div>
          <Link
            href={`/petugas/aduan/${konteks.id}`}
            className="inline-flex h-10 items-center justify-center rounded-control bg-brand px-4 text-[13.5px] font-semibold text-fg-inverse"
          >
            Kembali ke Detail Tugas
          </Link>
        </div>
      </div>
    );
  }

  const jarakLangsungM = gps ? Math.round(hitungJarakMeter(gps, konteks.titik)) : null;
  const gpsCocok =
    gps !== null &&
    jarakLangsungM !== null &&
    jarakLangsungM <= konteks.radiusBuktiM &&
    Math.round(gps.akurasiM) <= konteks.akurasiGpsMaksM;

  /* ═══════════════════ M04: IZIN KAMERA & LOKASI ═══════════════════ */
  if (langkah === "izin") {
    return (
      <div className="flex min-h-dvh flex-col bg-[#F4F6FA]">
        <AppBarHp judul="Foto bukti perbaikan" kembaliHref={`/petugas/aduan/${konteks.id}`} />

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center px-4 pb-28 pt-6">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-status-info-bg text-brand">
              <Camera className="h-7 w-7" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-status-info-bg text-brand">
              <MapPin className="h-7 w-7" strokeWidth={2} aria-hidden="true" />
            </span>
          </div>

          <h2 className="mt-4 text-center text-[20px] font-bold leading-snug text-fg">
            ADUHAI perlu akses kamera &amp; lokasi
          </h2>

          <div className="mt-4 w-full divide-y divide-border rounded-card border border-border bg-card p-4 shadow-card">
            <div className="flex items-start gap-3 pb-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
                <Camera className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[14px] font-semibold text-fg">Kamera</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">
                  Foto bukti diambil langsung di lokasi. Unggah dari galeri tidak tersedia.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 py-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
                <MapPin className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[14px] font-semibold text-fg">Lokasi</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">
                  Memastikan foto diambil ≤ {konteks.radiusBuktiM} m dari titik aduan.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
                <Clock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[14px] font-semibold text-fg">Waktu</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">
                  Dicatat oleh server, bukan jam HP.
                </p>
              </div>
            </div>
          </div>

          {/* Contoh pop-up browser sesuai Figma M04 */}
          <div className="mt-4 w-full rounded-card border border-border bg-page p-3.5">
            <p className="text-[11px] font-bold text-fg-muted">Contoh pop-up browser</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-fg">
              aduhai.semarangkota.go.id ingin: • Menggunakan kamera • Mengetahui lokasi Anda
            </p>
            <div className="mt-2.5 flex items-center justify-end gap-2" aria-hidden="true">
              <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[12px] font-semibold text-fg">
                Blokir
              </span>
              <span className="rounded-full bg-brand px-2.5 py-0.5 text-[12px] font-semibold text-fg-inverse">
                Izinkan
              </span>
            </div>
          </div>

          {galatIzin && (
            <div role="alert" className="mt-4 w-full rounded-card bg-status-bahaya-bg px-3.5 py-3 text-[13px] font-medium text-status-bahaya-fg">
              {galatIzin}
            </div>
          )}
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto max-w-md">
            <button
              type="button"
              disabled={sedangMemintaIzin}
              onClick={lanjutkanDariIzin}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-[10px] bg-brand px-4 text-[15px] font-semibold text-fg-inverse hover:bg-brand/92 disabled:opacity-60"
            >
              {sedangMemintaIzin ? "Membuka kamera…" : "Lanjutkan"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ═══════════════════ M05: KAMERA BUKTI LANGSUNG ═══════════════════ */
  if (langkah === "kamera") {
    return (
      <div className="flex min-h-dvh flex-col bg-[#0B1220] text-fg-inverse">
        <AppBarHp
          gelap
          sticky={false}
          judul="Foto bukti perbaikan"
          onKembali={() => {
            matikanKamera();
            matikanGps();
            setLangkah("izin");
          }}
        />

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 py-2">
          {/* Pil status GPS & Kamera langsung */}
          <div className="flex flex-col items-start gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-[12px] font-semibold text-white ring-1 ring-white/10">
              <span
                aria-hidden="true"
                className={cn(
                  "h-2.5 w-2.5 rounded-full",
                  gps === null
                    ? "animate-pulse bg-badge-champagne-bg"
                    : gpsCocok
                      ? "bg-[#22C55E]"
                      : "bg-[#F59E0B]",
                )}
              />
              {gps === null
                ? galatGps || "Mencari sinyal GPS…"
                : gpsCocok
                  ? `GPS akurat · ${jarakLangsungM} m dari titik aduan`
                  : `${jarakLangsungM} m dari titik aduan (maks. ${konteks.radiusBuktiM} m · akurasi ±${Math.round(gps.akurasiM)} m)`}
            </span>

            <span className="inline-flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-[12px] font-semibold text-white ring-1 ring-white/10">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#22C55E]" />
              Kamera langsung · unggah galeri tidak tersedia
            </span>
          </div>

          {/* Jendela Viewfinder Kamera */}
          <div className="relative flex min-h-[360px] flex-1 items-center justify-center overflow-hidden rounded-[14px] bg-black ring-1 ring-white/15">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="absolute inset-0 h-full w-full object-cover"
            />

            {/* Panduan sudut dari foto sebelum (sesuai M05) */}
            {konteks.fotoSebelumUrl && tampilkanOverlaySudut && (
              <button
                type="button"
                onClick={() => setTampilkanOverlaySudut(false)}
                className="relative z-10 flex flex-col items-center gap-2 rounded-xl bg-black/30 p-2 backdrop-blur-[1px]"
              >
                <div className="h-[90px] w-[120px] overflow-hidden rounded-[8px] border-2 border-dashed border-white/85 opacity-75">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={konteks.fotoSebelumUrl}
                    alt="Panduan foto sebelum"
                    className="h-full w-full object-cover"
                  />
                </div>
                <span className="text-[12.5px] font-semibold text-white drop-shadow">
                  Samakan sudut dengan foto sebelum
                </span>
              </button>
            )}
          </div>

          <p className="text-[12px] text-white/65 tabular-nums">
            {waktuFoto.tanggal} · {waktuFoto.jam} WIB · dicatat server
          </p>
        </div>

        {/* Kontrol shutter bawah sesuai M05 */}
        <div className="mx-auto flex w-full max-w-md items-center justify-between px-8 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3">
          {konteks.fotoSebelumUrl ? (
            <button
              type="button"
              onClick={() => setLihatFotoSebelum(true)}
              aria-label="Lihat foto sebelum kerusakan"
              className="h-12 w-12 cursor-pointer overflow-hidden rounded-[10px] ring-2 ring-white/40"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={konteks.fotoSebelumUrl} alt="Foto sebelum" className="h-full w-full object-cover" />
            </button>
          ) : (
            <span className="h-12 w-12" />
          )}

          <button
            type="button"
            disabled={!gps}
            onClick={jepretFoto}
            aria-label="Ambil foto bukti"
            className="h-[72px] w-[72px] cursor-pointer rounded-full border-[5px] border-white/45 bg-white transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
          />

          <button
            type="button"
            onClick={balikKamera}
            aria-label="Ganti arah kamera"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <RefreshCw className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Modal lihat foto sebelum ukuran penuh */}
        <ResponsiveDialog
          terbuka={lihatFotoSebelum}
          onTutup={() => setLihatFotoSebelum(false)}
          judul="Foto sebelum perbaikan"
          deskripsi={`Samakan arah dan jarak pengambilan foto untuk tugas ${konteks.kode}.`}
        >
          {konteks.fotoSebelumUrl && (
            <div className="space-y-3">
              <div className="overflow-hidden rounded-[12px] border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={konteks.fotoSebelumUrl} alt="Foto sebelum" className="w-full object-cover" />
              </div>
              <button
                type="button"
                onClick={() => {
                  setTampilkanOverlaySudut(true);
                  setLihatFotoSebelum(false);
                }}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[10px] bg-brand text-[14px] font-semibold text-fg-inverse"
              >
                Tutup &amp; Kembali ke Kamera
              </button>
            </div>
          )}
        </ResponsiveDialog>
      </div>
    );
  }

  /* ═══════════════════ M06: PRATINJAU BUKTI & CEK AWAL [SISTEM] ═══════════════════ */
  if (langkah === "pratinjau") {
    const itemLokasi = cekAwal?.find((c) => c.kode === "lokasi");
    const itemAkurasi = cekAwal?.find((c) => c.kode === "akurasi");
    const itemPerangkat = cekAwal?.find((c) => c.kode === "perangkat");
    const itemWaktu = cekAwal?.find((c) => c.kode === "waktu");

    return (
      <div className="flex min-h-dvh flex-col bg-page">
        <AppBarHp judul="Periksa bukti" onKembali={ulangiFoto} />

        <div className="mx-auto w-full max-w-md flex-1 space-y-4 px-4 pb-40 pt-4">
          {/* Foto Sebelum & Sesudah berdampingan sesuai M06 */}
          <div className="grid grid-cols-2 gap-3">
            <div className="aspect-square overflow-hidden rounded-[12px] border border-border bg-subtle">
              {konteks.fotoSebelumUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={konteks.fotoSebelumUrl} alt="Foto sebelum" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center p-2 text-center text-[12px] text-fg-muted">
                  Foto sebelum
                </div>
              )}
            </div>
            <div className="aspect-square overflow-hidden rounded-[12px] border border-border bg-subtle">
              {pratinjauUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pratinjauUrl} alt="Pratinjau foto bukti" className="h-full w-full object-cover" />
              )}
            </div>
          </div>

          {/* Kartu Pemeriksaan awal [Sistem] */}
          <div className="rounded-card border border-border bg-card p-4 shadow-card">
            <p className="text-[12.5px] font-bold text-fg-muted">Pemeriksaan awal [Sistem]</p>

            {sedangCekAwal ? (
              <div className="flex items-center gap-2.5 py-5 text-[13.5px] text-fg-muted">
                <Loader2 className="h-4 w-4 animate-spin text-brand" strokeWidth={2} aria-hidden="true" />
                Memeriksa jarak GPS dan perangkat…
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                <BarisCekSistem
                  lolos={itemLokasi ? itemLokasi.lolos : true}
                  judul={itemLokasi && !itemLokasi.lolos ? "Lokasi belum cocok" : "Lokasi cocok"}
                  subjudul={
                    itemLokasi?.pesan ??
                    `${gpsSaatFoto ? Math.round(hitungJarakMeter(gpsSaatFoto, konteks.titik)) : 0} m dari titik aduan (maks. ${konteks.radiusBuktiM} m)`
                  }
                />
                {itemAkurasi && !itemAkurasi.lolos && (
                  <BarisCekSistem lolos={false} judul="Akurasi GPS rendah" subjudul={itemAkurasi.pesan} />
                )}
                <BarisCekSistem
                  lolos={itemPerangkat ? itemPerangkat.lolos : true}
                  judul="Kamera langsung"
                  subjudul={
                    itemPerangkat && !itemPerangkat.lolos
                      ? itemPerangkat.pesan
                      : "Bukan dari galeri atau tangkapan layar"
                  }
                />
                <BarisCekSistem
                  lolos
                  judul="Waktu dicatat server"
                  subjudul={itemWaktu?.pesan ?? `${waktuFoto.jam} WIB hari ini`}
                />
              </ul>
            )}
          </div>

          <p className="text-[12.5px] text-fg-muted">
            Setelah dikirim, AI membandingkan foto sebelum &amp; sesudah.
          </p>

          <div>
            <label htmlFor="catatan-bukti-petugas" className="block text-[13.5px] font-semibold text-fg">
              Catatan pekerjaan (opsional)
            </label>
            <textarea
              id="catatan-bukti-petugas"
              rows={3}
              maxLength={500}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: ditambal aspal hotmix ± 1 m²"
              className="mt-1.5 w-full rounded-[10px] border border-border-control bg-card p-3 text-[16px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto max-w-md space-y-2.5">
            <button
              type="button"
              disabled={sedangCekAwal}
              onClick={kirimUntukDiperiksa}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-brand px-4 text-[15px] font-semibold text-fg-inverse hover:bg-brand/92 disabled:opacity-60"
            >
              <Send className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Kirim untuk Diperiksa
            </button>
            <button
              type="button"
              onClick={ulangiFoto}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-[10px] border border-border-control bg-card px-4 text-[14.5px] font-semibold text-fg hover:bg-subtle"
            >
              Foto Ulang
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ═══════════════════ M07: SEDANG DIPERIKSA ═══════════════════ */
  if (langkah === "memeriksa") {
    const jarakTeks = gpsSaatFoto ? `${Math.round(hitungJarakMeter(gpsSaatFoto, konteks.titik))} m dari titik aduan` : "Terverifikasi";
    return (
      <div className="flex min-h-dvh flex-col bg-page">
        <AppBarHp judul="Memeriksa bukti" kembaliHref={`/petugas/aduan/${konteks.id}`} />

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center px-4 py-8">
          <IlustrasiHpBukti />
          <h2 className="mt-4 text-center text-[21px] font-bold text-fg">Bukti sedang diperiksa</h2>
          <p className="mt-1.5 text-center text-[13.5px] leading-relaxed text-fg-muted">
            Biasanya kurang dari 1 menit. Anda boleh menutup halaman ini.
          </p>

          <div className="mt-6 w-full rounded-card border border-border bg-card px-4 py-2 shadow-card">
            <ul className="divide-y divide-border">
              <BarisCekSistem lolos judul="[Sistem] Lokasi cocok" subjudul={jarakTeks} />
              <BarisCekSistem lolos judul="[Sistem] Kamera langsung" subjudul="Terverifikasi" />
              <BarisCekSistem lolos judul="[Sistem] Waktu dicatat server" subjudul={`${waktuFoto.jam} WIB`} />
              <li className="flex items-start gap-3 py-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-selection-bg text-brand">
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.2} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-fg">[AI] Membandingkan foto sebelum &amp; sesudah</p>
                  <p className="mt-0.5 text-[12.5px] text-fg-muted">Sedang berjalan…</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="mt-4 w-full rounded-card bg-selection-bg p-4 text-[13px] leading-relaxed text-brand">
            <p className="font-bold">Apa selanjutnya?</p>
            <p className="mt-0.5">
              Jika lolos, aduan otomatis berstatus Selesai. Jika AI ragu, bukti ditinjau admin.
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ═══════════════════ M08: HASIL LOLOS — SELESAI ═══════════════════ */
  if (langkah === "lolos") {
    const itemLokasi = hasilCekAkhir.find((c) => c.kode === "lokasi");
    return (
      <div className="flex min-h-dvh flex-col bg-page">
        <AppBarHp judul="Hasil pemeriksaan" kembaliHref="/petugas/tugas" />

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center px-4 pb-28 pt-7">
          <span className="flex h-16 w-16 items-center justify-center rounded-[20px] bg-status-sukses-bg text-status-sukses-fg">
            <Check className="h-8 w-8" strokeWidth={2.5} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-center text-[21px] font-bold text-fg">Bukti lolos — aduan Selesai</h2>
          <p className="mt-1 text-center text-[13.5px] text-fg-muted">3 cek sistem + 1 cek AI lolos</p>

          <div className="mt-5 w-full rounded-card border border-border bg-card px-4 py-2 shadow-card">
            <ul className="divide-y divide-border">
              <BarisCekSistem lolos judul="[Sistem] Lokasi cocok" subjudul={itemLokasi?.pesan} />
              <BarisCekSistem lolos judul="[Sistem] Kamera langsung" />
              <BarisCekSistem lolos judul="[Sistem] Waktu server" />
              <BarisCekSistem
                lolos
                judul="[AI] Perbaikan terlihat"
                subjudul={
                  hasilAiAkhir
                    ? `${labelTingkatKeyakinan(hasilAiAkhir.keyakinan)} — ${hasilAiAkhir.catatan}`
                    : "Keyakinan Tinggi"
                }
              />
            </ul>
          </div>

          <div className="mt-4 w-full rounded-card bg-selection-bg p-4 text-[13px] leading-relaxed text-brand">
            <p className="font-bold">Tanggapan warga</p>
            <p className="mt-1">
              Pelapor diberi notifikasi dan dapat menilai hasil perbaikan selama 14 hari. Jika dinilai belum beres,
              warga dapat membuat laporan ulang yang tertaut.
            </p>
          </div>

          <p className="mt-3 text-center text-[11.5px] text-fg-muted">
            AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto.
          </p>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto max-w-md">
            <Link
              href="/petugas/tugas"
              className="inline-flex h-12 w-full items-center justify-center rounded-[10px] bg-brand px-4 text-[15px] font-semibold text-fg-inverse"
            >
              Kembali ke Tugas
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ═══════════════════ M09: HASIL PERLU DITINJAU ADMIN ═══════════════════ */
  if (langkah === "perlu_tinjau") {
    const itemLokasi = hasilCekAkhir.find((c) => c.kode === "lokasi");
    return (
      <div className="flex min-h-dvh flex-col bg-page">
        <AppBarHp judul="Hasil pemeriksaan" kembaliHref="/petugas/tugas" />

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center px-4 pb-36 pt-7">
          <span className="flex h-16 w-16 items-center justify-center rounded-[20px] bg-attention-bg text-attention-fg">
            <AlertTriangle className="h-8 w-8" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-center text-[21px] font-bold text-fg">Bukti perlu ditinjau admin</h2>
          <p className="mt-1 text-center text-[13.5px] text-fg-muted">
            {hasilAiAkhir ? "AI belum yakin perbaikan terlihat" : "Menunggu pemeriksaan lanjutan"}
          </p>

          <div className="mt-5 w-full rounded-card border border-border bg-card px-4 py-2 shadow-card">
            <ul className="divide-y divide-border">
              <BarisCekSistem lolos judul="[Sistem] Lokasi cocok" subjudul={itemLokasi?.pesan} />
              <BarisCekSistem lolos judul="[Sistem] Kamera langsung" />
              <BarisCekSistem lolos judul="[Sistem] Waktu server" />
              <BarisCekSistem
                lolos="peringatan"
                judul="[AI] Perbaikan terlihat"
                subjudul={
                  hasilAiAkhir
                    ? `${labelTingkatKeyakinan(hasilAiAkhir.keyakinan)} — ${hasilAiAkhir.catatan}`
                    : "Dijadwalkan untuk ditinjau otomatis / oleh admin"
                }
              />
            </ul>
          </div>

          <div className="mt-4 w-full rounded-card bg-selection-bg p-4 text-[13px] leading-relaxed text-brand">
            <p className="font-bold">Tidak perlu tindakan sekarang</p>
            <p className="mt-1">
              Admin akan memutuskan: sahkan Selesai atau minta foto ulang. Anda akan diberi notifikasi.
            </p>
          </div>

          <p className="mt-3 text-center text-[11.5px] text-fg-muted">
            AI menilai apakah perbaikan terlihat, bukan menjamin keaslian foto.
          </p>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto max-w-md space-y-2.5">
            <Link
              href={`/petugas/aduan/${konteks.id}`}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-border-control bg-card px-4 text-[14.5px] font-semibold text-fg hover:bg-subtle"
            >
              Lihat Detail Tugas
            </Link>
            <Link
              href="/petugas/tugas"
              className="inline-flex h-12 w-full items-center justify-center rounded-[10px] bg-brand px-4 text-[15px] font-semibold text-fg-inverse"
            >
              Kembali ke Tugas
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ═══════════════════ M10: HASIL GAGAL — FOTO ULANG ═══════════════════ */
  const jumlahGagal = hasilCekAkhir.filter((c) => !c.lolos).length || 1;
  const itemLokasiGagal = hasilCekAkhir.find((c) => c.kode === "lokasi");
  const itemPerangkatGagal = hasilCekAkhir.find((c) => c.kode === "perangkat");
  const itemAkurasiGagal = hasilCekAkhir.find((c) => c.kode === "akurasi");

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <AppBarHp judul="Hasil pemeriksaan" onKembali={ulangiFoto} />

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center px-4 pb-36 pt-7">
        <span className="flex h-16 w-16 items-center justify-center rounded-[20px] bg-status-bahaya-bg text-status-bahaya-fg">
          <X className="h-8 w-8" strokeWidth={2.5} aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-center text-[21px] font-bold text-fg">Bukti belum dapat diterima</h2>
        <p className="mt-1 text-center text-[13.5px] text-fg-muted">
          {jumlahGagal} pemeriksaan sistem gagal
        </p>

        <div className="mt-4 w-full rounded-card bg-status-bahaya-bg p-4 text-[13px] leading-relaxed text-status-bahaya-fg">
          <p className="font-bold">Alasan</p>
          <p className="mt-0.5">
            {pesanGagalAkhir ||
              "Pastikan Anda berada di titik kerusakan dengan sinyal GPS stabil, lalu ambil ulang foto bukti."}
          </p>
        </div>

        <div className="mt-4 w-full rounded-card border border-border bg-card px-4 py-2 shadow-card">
          <ul className="divide-y divide-border">
            <BarisCekSistem
              lolos={itemLokasiGagal ? itemLokasiGagal.lolos : false}
              judul="[Sistem] Lokasi cocok"
              subjudul={itemLokasiGagal?.pesan}
            />
            {itemAkurasiGagal && !itemAkurasiGagal.lolos && (
              <BarisCekSistem lolos={false} judul="[Sistem] Akurasi GPS" subjudul={itemAkurasiGagal.pesan} />
            )}
            <BarisCekSistem
              lolos={itemPerangkatGagal ? itemPerangkatGagal.lolos : true}
              judul="[Sistem] Kamera langsung"
              subjudul={itemPerangkatGagal && !itemPerangkatGagal.lolos ? itemPerangkatGagal.pesan : undefined}
            />
            <BarisCekSistem lolos judul="[Sistem] Waktu server" />
            <BarisCekSistem
              lolos="peringatan"
              judul="[AI] Perbaikan terlihat"
              subjudul="Tidak dinilai karena pemeriksaan sistem belum lolos"
            />
          </ul>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-md space-y-2.5">
          <a
            href={urlNavigasiGoogleMaps(konteks.titik.lat, konteks.titik.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-border-control bg-card px-4 text-[14.5px] font-semibold text-fg hover:bg-subtle"
          >
            <Navigation className="h-4 w-4 text-brand" strokeWidth={2} aria-hidden="true" />
            Buka Navigasi ke Lokasi
          </a>
          <button
            type="button"
            onClick={ulangiFoto}
            className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-brand px-4 text-[15px] font-semibold text-fg-inverse hover:bg-brand/92"
          >
            <Camera className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            Foto Ulang
          </button>
        </div>
      </div>
    </div>
  );
}

function BarisCekSistem({
  lolos,
  judul,
  subjudul,
}: {
  lolos: boolean | "peringatan";
  judul: string;
  subjudul?: string;
}) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span
        className={cn(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
          lolos === "peringatan"
            ? "bg-attention-bg text-attention-fg"
            : lolos
              ? "bg-status-sukses-bg text-status-sukses-fg"
              : "bg-status-bahaya-bg text-status-bahaya-fg",
        )}
      >
        {lolos === "peringatan" ? (
          <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
        ) : lolos ? (
          <Check className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />
        ) : (
          <X className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-fg">{judul}</p>
        {subjudul && <p className="mt-0.5 text-[12.5px] leading-snug text-fg-muted">{subjudul}</p>}
      </div>
    </li>
  );
}
