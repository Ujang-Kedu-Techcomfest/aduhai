"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useInView } from "motion/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";

const GERAK = [0.22, 1, 0.36, 1] as const;

/* ---------------------------------------------------------------- Donat status */

export type SegmenStatus = { label: string; jumlah: number; hex: string };

/**
 * Donat komposisi status. Warna = keluarga warna label status (kuning/navy/biru/hijau).
 * Segmen tergambar saat terlihat; sorot segmen atau baris legenda untuk melihat rinciannya di tengah.
 */
export function DonatStatus({ data, total }: { data: SegmenStatus[]; total: number }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const terlihat = useInView(ref, { once: true, amount: 0.4 });
  const [aktif, setAktif] = React.useState<number | null>(null);
  const r = 56;
  const keliling = 2 * Math.PI * r;
  const celah = data.filter((d) => d.jumlah > 0).length > 1 ? 2.5 : 0;

  const panjangSemua = data.map((d) => (total > 0 ? (d.jumlah / total) * keliling : 0));
  const segmen = data.map((d, i) => ({
    ...d,
    panjang: panjangSemua[i],
    mulai: panjangSemua.slice(0, i).reduce((n, x) => n + x, 0),
  }));
  const sorot = aktif !== null ? segmen[aktif] : null;

  return (
    <div ref={ref} className="flex flex-1 flex-col gap-5">
    <div className="grid flex-1 grid-cols-1 items-center gap-6 sm:grid-cols-[184px_1fr]">
      <div className="relative mx-auto h-[184px] w-[184px]">
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" role="img" aria-label="Diagram donat komposisi status aduan">
          <circle cx="80" cy="80" r={r} fill="none" stroke="#EEF2F7" strokeWidth="20" />
          {segmen.map((s, i) =>
            s.panjang <= 0 ? null : (
              <motion.circle
                key={s.label}
                cx="80"
                cy="80"
                r={r}
                fill="none"
                stroke={s.hex}
                strokeLinecap="butt"
                strokeDashoffset={-s.mulai}
                initial={{ strokeDasharray: `0 ${keliling}` }}
                animate={{
                  strokeDasharray: terlihat ? `${Math.max(0, s.panjang - celah)} ${keliling}` : `0 ${keliling}`,
                  strokeWidth: aktif === i ? 26 : 20,
                  opacity: aktif === null || aktif === i ? 1 : 0.28,
                }}
                transition={{
                  strokeDasharray: { duration: 0.9, delay: 0.15 + i * 0.12, ease: GERAK },
                  strokeWidth: { duration: 0.2 },
                  opacity: { duration: 0.2 },
                }}
                className="cursor-pointer"
                onMouseEnter={() => setAktif(i)}
                onMouseLeave={() => setAktif(null)}
              />
            ),
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          <motion.span
            key={sorot ? sorot.label : "total"}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="text-[26px] font-bold leading-none tabular-nums"
            style={{ color: sorot ? sorot.hex : "var(--color-fg)" }}
          >
            {sorot ? `${Math.round((sorot.jumlah / total) * 100)}%` : total}
          </motion.span>
          <span className="mt-1.5 text-[11px] font-medium leading-tight text-fg-muted">
            {sorot ? `${sorot.jumlah} aduan` : "Total titik"}
          </span>
        </div>
      </div>

      <ul className="space-y-1 text-sm">
        {segmen.map((s, i) => {
          const persen = total > 0 ? Math.round((s.jumlah / total) * 100) : 0;
          return (
            <li key={s.label}>
              <button
                type="button"
                onMouseEnter={() => setAktif(i)}
                onMouseLeave={() => setAktif(null)}
                onFocus={() => setAktif(i)}
                onBlur={() => setAktif(null)}
                className={cn(
                  "group w-full cursor-default rounded-control px-2.5 py-2 text-left transition-colors duration-200",
                  aktif === i ? "bg-subtle" : "hover:bg-subtle/60",
                  aktif !== null && aktif !== i && "opacity-55",
                )}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5 text-fg-muted-strong">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.hex }} aria-hidden="true" />
                    {s.label}
                  </span>
                  <span className="font-semibold tabular-nums text-fg">
                    {s.jumlah} <span className="font-normal text-fg-muted">({persen}%)</span>
                  </span>
                </span>
                <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
                  <motion.span
                    className="block h-full origin-left rounded-full"
                    style={{ background: s.hex, width: `${persen}%` }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: terlihat ? 1 : 0 }}
                    transition={{ duration: 0.8, delay: 0.3 + i * 0.1, ease: GERAK }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
      {/* Ringkasan: porsi yang masih berjalan vs selesai (data yang sama, dibaca sekilas) */}
      <RingkasanProses data={data} total={total} />
    </div>
  );
}

function RingkasanProses({ data, total }: { data: SegmenStatus[]; total: number }) {
  const selesai = data.at(-1)?.jumlah ?? 0;
  const proses = total - selesai;
  const pSelesai = total > 0 ? Math.round((selesai / total) * 100) : 0;
  return (
    <div className="border-t border-border pt-3.5">
      <div className="flex items-center justify-between text-xs text-fg-muted-strong">
        <span>
          <strong className="font-semibold text-fg tabular-nums">{proses}</strong> aduan masih berjalan
        </span>
        <span>
          <strong className="font-semibold text-[#15803D] tabular-nums">{pSelesai}%</strong> sudah selesai
        </span>
      </div>
      <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
        {data.map((d) =>
          d.jumlah > 0 ? (
            <span key={d.label} className="h-full border-r-2 border-card last:border-r-0" style={{ width: `${(d.jumlah / total) * 100}%`, background: d.hex }} />
          ) : null,
        )}
      </div>
      <p className="mt-2 text-[11.5px] text-fg-muted">Sorot segmen atau baris untuk melihat rinciannya.</p>
    </div>
  );
}

/* ---------------------------------------------------------------- Garis tren */

export type TitikTren = { kunci: string; label: string; jumlah: number };

/** Garis tren: tergambar dari kiri, titik muncul berurutan, sorot kolom untuk tooltip. Oranye = periode terbaru. */
export function TrenAduan({ seri }: { seri: TitikTren[] }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const terlihat = useInView(ref, { once: true, amount: 0.4 });
  const [aktif, setAktif] = React.useState<number | null>(null);

  const W = 420;
  const padX = 34;
  const atas = 30;
  const dasar = 152;
  const tinggi = dasar - atas;
  const maks = Math.max(1, ...seri.map((s) => s.jumlah));
  const titik = seri.map((s, i) => ({
    ...s,
    x: seri.length === 1 ? W / 2 : padX + (i / (seri.length - 1)) * (W - padX * 2),
    y: dasar - (s.jumlah / maks) * tinggi,
    terbaru: i === seri.length - 1,
  }));

  let garis = "";
  if (titik.length === 1) garis = `M ${padX} ${titik[0].y} L ${W - padX} ${titik[0].y}`;
  else if (titik.length > 1) {
    garis = `M ${titik[0].x} ${titik[0].y}`;
    for (let i = 1; i < titik.length; i++) {
      const a = titik[i - 1];
      const b = titik[i];
      const cx = (a.x + b.x) / 2;
      garis += ` C ${cx} ${a.y}, ${cx} ${b.y}, ${b.x} ${b.y}`;
    }
  }
  const x0 = titik.length === 1 ? padX : titik[0]?.x;
  const x1 = titik.length === 1 ? W - padX : titik.at(-1)?.x;
  const area = garis ? `${garis} L ${x1} ${dasar} L ${x0} ${dasar} Z` : "";
  const lebarKolom = titik.length > 1 ? (W - padX * 2) / (titik.length - 1) : W - padX * 2;
  const p = aktif !== null ? titik[aktif] : null;

  return (
    <div ref={ref} className="relative w-full">
      <svg viewBox={`0 0 ${W} 184`} className="h-auto w-full overflow-visible" role="img" aria-label="Grafik garis tren aduan masuk">
        <defs>
          <linearGradient id="gradienTren" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F2C59" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0F2C59" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((k) => (
          <g key={k}>
            <line
              x1={padX - 10}
              x2={W - padX + 10}
              y1={dasar - k * tinggi}
              y2={dasar - k * tinggi}
              stroke={k === 0 ? "#CBD5E1" : "#E2E8F0"}
              strokeDasharray={k === 0 ? undefined : "4 4"}
            />
            {/* Skala sumbu Y */}
            <text x={padX - 16} y={dasar - k * tinggi + 3.5} textAnchor="end" fontSize="10" fill="#94A3B8" style={{ fontVariantNumeric: "tabular-nums" }}>
              {Math.round(maks * k)}
            </text>
          </g>
        ))}
        {/* Sumbu Y */}
        <line x1={padX - 10} x2={padX - 10} y1={atas - 6} y2={dasar} stroke="#CBD5E1" />
        <motion.path
          d={area}
          fill="url(#gradienTren)"
          initial={{ opacity: 0 }}
          animate={{ opacity: terlihat ? 1 : 0 }}
          transition={{ duration: 0.8, delay: 0.6 }}
        />
        <motion.path
          d={garis}
          fill="none"
          stroke="#0F2C59"
          strokeWidth="2.75"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: terlihat ? 1 : 0 }}
          transition={{ duration: 1.1, ease: GERAK }}
        />
        {p && (
          <line x1={p.x} x2={p.x} y1={atas - 8} y2={dasar} stroke={p.terbaru ? "#D9480F" : "#0F2C59"} strokeOpacity="0.35" strokeDasharray="3 3" />
        )}
        {titik.map((t, i) => {
          const warna = t.terbaru ? "#D9480F" : "#0F2C59";
          const disorot = aktif === i;
          return (
            <g key={t.kunci}>
              {t.terbaru && (
                <motion.circle
                  cx={t.x}
                  cy={t.y}
                  fill="#D9480F"
                  initial={{ r: 6, opacity: 0 }}
                  animate={terlihat ? { r: [6, 13, 6], opacity: [0.3, 0, 0.3] } : {}}
                  transition={{ duration: 2.4, delay: 1.3, repeat: Infinity, ease: "easeOut" }}
                />
              )}
              <motion.circle
                cx={t.x}
                cy={t.y}
                fill={t.terbaru || disorot ? warna : "#FFFFFF"}
                stroke={t.terbaru ? "#FFFFFF" : warna}
                strokeWidth="2.2"
                initial={{ r: 0 }}
                animate={{ r: terlihat ? (disorot ? 6 : 4.5) : 0 }}
                transition={{ duration: 0.35, delay: disorot ? 0 : 0.35 + i * (0.8 / Math.max(1, titik.length)) }}
              />
              <motion.text
                x={t.x}
                y={t.y - 12}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill={warna}
                style={{ fontVariantNumeric: "tabular-nums" }}
                initial={{ opacity: 0 }}
                animate={{ opacity: terlihat ? (aktif === null || disorot ? 1 : 0.35) : 0 }}
                transition={{ duration: 0.3, delay: aktif === null ? 0.5 + i * 0.12 : 0 }}
              >
                {t.jumlah}
              </motion.text>
              <text x={t.x} y={174} textAnchor="middle" fontSize="11" fontWeight={t.terbaru || disorot ? 600 : 500} fill={t.terbaru ? "#D9480F" : disorot ? "#0F2C59" : "#64748B"}>
                {t.label}
              </text>
              <rect
                x={t.x - lebarKolom / 2}
                y={0}
                width={lebarKolom}
                height={184}
                fill="transparent"
                onMouseEnter={() => setAktif(i)}
                onMouseLeave={() => setAktif(null)}
              />
            </g>
          );
        })}
      </svg>
      {p && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-control bg-brand px-2.5 py-1.5 text-center text-[11.5px] leading-tight text-white shadow-lg"
          style={{ left: `${(p.x / W) * 100}%`, top: `${((p.y - 22) / 184) * 100}%` }}
        >
          <span className="block font-semibold tabular-nums">{p.jumlah} aduan</span>
          <span className="text-white/70">{p.label}</span>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Bar */

/** Bar yang tumbuh dari kiri saat terlihat dan menebal saat baris disorot (`group` di induk). */
export function BarTumbuh({ persen, warna, tunda = 0 }: { persen: number; warna: string; tunda?: number }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const terlihat = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  return (
    <div ref={ref} className="h-2 w-full overflow-hidden rounded-full bg-subtle transition-[height] duration-200 group-hover:h-2.5" aria-hidden="true">
      <motion.div
        className="h-full origin-left rounded-full"
        style={{ width: `${persen}%`, background: warna }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: terlihat ? 1 : 0 }}
        transition={{ duration: 0.85, delay: tunda, ease: GERAK }}
      />
    </div>
  );
}

/** Bar bertumpuk selesai (hijau) + masih ditangani (navy), sama dengan panel kecamatan di beranda. */
export function BarBertumpuk({ selesai, aktif, maks, tunda = 0 }: { selesai: number; aktif: number; maks: number; tunda?: number }) {
  const total = selesai + aktif;
  const lebar = maks > 0 ? Math.max(6, (total / maks) * 100) : 0;
  const ref = React.useRef<HTMLDivElement>(null);
  const terlihat = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  return (
    <div ref={ref} className="h-2 w-full overflow-hidden rounded-full bg-subtle transition-[height] duration-200 group-hover:h-2.5" aria-hidden="true">
      <motion.div
        className="flex h-full origin-left overflow-hidden rounded-full"
        style={{ width: `${lebar}%` }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: terlihat ? 1 : 0 }}
        transition={{ duration: 0.85, delay: tunda, ease: GERAK }}
      >
        <span className="h-full bg-[#16A34A]" style={{ width: total ? `${(selesai / total) * 100}%` : 0 }} />
        <span className="h-full flex-1 bg-brand" />
      </motion.div>
    </div>
  );
}

/* ---------------------------------------------------------------- Kartu header */

/** Pengganti tombol tunggal di header: ringkasan data asli (persen selesai + grafik mini tren) dengan tautan ke peta. */
export function KartuHeroStatistik({
  persenSelesai,
  selesai,
  total,
  seri,
  hrefPeta,
}: {
  persenSelesai: number;
  selesai: number;
  total: number;
  seri: TitikTren[];
  hrefPeta: string;
}) {
  const r = 26;
  const k = 2 * Math.PI * r;
  // Grafik mini: lengkung + area + titik per periode + label periode & angka terbaru, agar terbaca sebagai grafik.
  const W = 380;
  const H = 46;
  const nilai = seri.map((t) => t.jumlah);
  const maks = Math.max(1, ...nilai);
  const pts = nilai.map((v, i) => [nilai.length === 1 ? W / 2 : 6 + (i / (nilai.length - 1)) * (W - 12), H - 4 - (v / maks) * (H - 14)] as const);
  let garis = pts.length ? `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}` : "";
  for (let i = 1; i < pts.length; i++) {
    const cx = ((pts[i - 1][0] + pts[i][0]) / 2).toFixed(1);
    garis += ` C ${cx} ${pts[i - 1][1].toFixed(1)}, ${cx} ${pts[i][1].toFixed(1)}, ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
  }
  const area = pts.length > 1 ? `${garis} L ${pts.at(-1)![0]} ${H} L ${pts[0][0]} ${H} Z` : "";
  const akhir = nilai.at(-1) ?? 0;
  const sebelum = nilai.at(-2);
  const selisih = sebelum !== undefined ? akhir - sebelum : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.25, ease: GERAK }}
      className="hidden w-[420px] min-w-[340px] shrink rounded-[18px] bg-white/[0.08] p-5 ring-1 ring-white/15 lg:block"
    >
      <div className="flex items-center gap-4">
        <div className="relative h-[68px] w-[68px] shrink-0">
          <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="32" cy="32" r={r} fill="none" stroke="rgb(255 255 255 / 0.14)" strokeWidth="6" />
            <motion.circle
              cx="32"
              cy="32"
              r={r}
              fill="none"
              stroke="#4ADE80"
              strokeWidth="6"
              strokeLinecap="round"
              initial={{ strokeDasharray: `0 ${k}` }}
              animate={{ strokeDasharray: `${(persenSelesai / 100) * k} ${k}` }}
              transition={{ duration: 1.1, delay: 0.5, ease: GERAK }}
            />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-[14px] font-bold tabular-nums">{persenSelesai}%</span>
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold leading-snug">Tingkat penyelesaian</p>
          <p className="mt-0.5 text-[12px] leading-snug text-white/65 tabular-nums">
            {selesai.toLocaleString("id-ID")} dari {total.toLocaleString("id-ID")} aduan sudah selesai
          </p>
        </div>
      </div>
      {pts.length > 0 && (
        <div className="mt-3.5 border-t border-white/10 pt-3">
          <div>
            <div className="flex items-baseline justify-between gap-2 whitespace-nowrap">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/55">Aduan masuk</p>
              {selisih !== null && (
                <span className={cn("text-[11px] font-semibold tabular-nums", selisih >= 0 ? "text-[#FDBA74]" : "text-[#86EFAC]")}>
                  {selisih >= 0 ? "▲" : "▼"} {Math.abs(selisih)} vs bulan lalu
                </span>
              )}
            </div>
            <svg viewBox={`0 0 ${W} ${H + 14}`} className="mt-2 h-auto w-full overflow-visible" aria-hidden="true">
              <defs>
                <linearGradient id="gradienMini" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#BFDBFE" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#BFDBFE" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="0" x2={W} y1={H} y2={H} stroke="rgb(255 255 255 / 0.15)" />
              <motion.path d={area} fill="url(#gradienMini)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2, duration: 0.6 }} />
              <motion.path
                d={garis}
                fill="none"
                stroke="#BFDBFE"
                strokeWidth="2"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.1, delay: 0.7, ease: GERAK }}
              />
              {pts.map(([x, y], i) => {
                const terbaru = i === pts.length - 1;
                return (
                  <g key={seri[i].kunci}>
                    <motion.circle
                      cx={x}
                      cy={y}
                      r={terbaru ? 4 : 2.75}
                      fill={terbaru ? "#FB923C" : "#0F2C59"}
                      stroke={terbaru ? "#FFFFFF" : "#BFDBFE"}
                      strokeWidth="1.75"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.8 + i * 0.25, type: "spring", stiffness: 400, damping: 20 }}
                    />
                    {terbaru && (
                      <text x={x + 4} y={y - 8} textAnchor="end" fontSize="12" fontWeight="700" fill="#FFFFFF" style={{ fontVariantNumeric: "tabular-nums" }}>
                        {akhir}
                      </text>
                    )}
                    <text x={x} y={H + 12} textAnchor={i === 0 ? "start" : terbaru ? "end" : "middle"} fontSize="10" fill={terbaru ? "#FDBA74" : "rgb(255 255 255 / 0.55)"}>
                      {seri[i].label.split(" ")[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <Link
            href={hrefPeta}
            className="group ml-auto mt-3 flex h-9 w-fit items-center justify-center gap-1.5 whitespace-nowrap rounded-control bg-oranye px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-oranye-strong"
          >
            Buka peta sebaran
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </motion.div>
  );
}
