"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Building2, Check, GraduationCap, MapPin, Wrench } from "lucide-react";

/** Titik aduan di bidang peta (persen dari sisi kiri/atas bidang) dengan warna prioritas ADUHAI. */
const TITIK = [
  { x: 24, y: 30, warna: "#DC2626", tunda: 0.2 },
  { x: 58, y: 22, warna: "#EA580C", tunda: 0.6 },
  { x: 70, y: 56, warna: "#CA8A04", tunda: 1.0 },
  { x: 38, y: 64, warna: "#2563EB", tunda: 1.4 },
  { x: 82, y: 32, warna: "#CA8A04", tunda: 1.8 },
];

const TAHAP = [
  { label: "Dilaporkan", kelas: "bg-[#FEF3C7] text-[#92400E]", ikon: MapPin, progres: 0.33 },
  { label: "Dikerjakan", kelas: "bg-[#DBEAFE] text-[#1E40AF]", ikon: Wrench, progres: 0.66 },
  { label: "Selesai", kelas: "bg-[#DCFCE7] text-[#166534]", ikon: Check, progres: 1 },
];

/**
 * Ilustrasi peta 3D untuk panel masuk: bidang peta miring dengan jalan, sungai, titik aduan berdenyut,
 * lokasi penting & kantor OPD, plus kartu status yang berganti (Dilaporkan → Dikerjakan → Selesai).
 * Dekoratif (aria-hidden); diam bila pengguna memilih kurangi gerak.
 */
export function Peta3dAuth() {
  const diam = useReducedMotion();
  const [tahap, setTahap] = React.useState(0);

  React.useEffect(() => {
    if (diam) return;
    const t = window.setInterval(() => setTahap((v) => (v + 1) % TAHAP.length), 2600);
    return () => window.clearInterval(t);
  }, [diam]);

  const st = TAHAP[tahap];
  const IkonTahap = st.ikon;

  return (
    <div aria-hidden="true" className="relative h-full min-h-[200px] w-full select-none [perspective:1100px]">
      {/* Bidang peta miring; diperkecil di layar pendek agar tidak menabrak daftar fitur */}
      <div className="absolute inset-0 [transform-style:preserve-3d] [@media(max-height:820px)]:scale-[0.78] [@media(max-height:700px)]:scale-[0.62]">
      <motion.div
        className="absolute left-1/2 top-1/2 h-[300px] w-[420px] [transform-style:preserve-3d]"
        style={{ x: "-50%", y: "-50%", rotateX: 56, rotateZ: -32 }}
        animate={diam ? undefined : { rotateZ: [-32, -27, -32], y: ["-50%", "-53%", "-50%"] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
      >
        <div className="absolute inset-0 overflow-hidden rounded-[28px] border border-white/15 bg-gradient-to-br from-[#24508F] to-[#0E2650] shadow-[0_40px_80px_-20px_rgb(0_0_0/0.6)]">
          {/* Kisi blok kota */}
          <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(rgb(255_255_255/0.08)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.08)_1px,transparent_1px)] [background-size:28px_28px]" />
          <svg viewBox="0 0 420 300" className="absolute inset-0 h-full w-full" fill="none">
            {/* Sungai */}
            <path d="M-10 230 C 80 200, 140 260, 230 225 S 360 170, 430 190" stroke="#60A5FA" strokeOpacity="0.45" strokeWidth="14" strokeLinecap="round" />
            {/* Jalan utama */}
            <path d="M20 -10 C 60 90, 120 140, 140 310" stroke="white" strokeOpacity="0.35" strokeWidth="7" strokeLinecap="round" />
            <path d="M-10 110 C 120 100, 260 130, 430 90" stroke="white" strokeOpacity="0.35" strokeWidth="7" strokeLinecap="round" />
            {/* Jalan lingkungan */}
            <path d="M250 -10 L 300 310" stroke="white" strokeOpacity="0.18" strokeWidth="3.5" />
            <path d="M-10 180 L 430 160" stroke="white" strokeOpacity="0.18" strokeWidth="3.5" />
            <path d="M330 -10 C 350 80, 390 120, 430 140" stroke="white" strokeOpacity="0.18" strokeWidth="3.5" />
            {/* Rute petugas putus-putus */}
            <motion.path
              d="M175 150 C 220 120, 260 80, 244 66 M175 150 C 230 170, 280 170, 294 168"
              stroke="#FDE68A"
              strokeWidth="2.5"
              strokeDasharray="6 6"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.9 }}
              transition={{ duration: 2.2, delay: 0.8, ease: "easeOut" }}
            />
          </svg>
          {/* Radius lokasi penting */}
          <span className="absolute left-[12%] top-[52%] h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#C084FC]/50 bg-[#C084FC]/15" />
        </div>

        {/* Penanda berdiri tegak di atas bidang (diputar balik) */}
        {TITIK.map((t, i) => (
          <Penanda key={i} x={t.x} y={t.y}>
            <motion.span
              className="relative flex h-5 w-5 items-center justify-center"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: t.tunda, type: "spring", stiffness: 260, damping: 16 }}
            >
              {!diam && (
                <motion.span
                  className="absolute inset-0 rounded-full"
                  style={{ backgroundColor: t.warna }}
                  animate={{ scale: [1, 2.6], opacity: [0.55, 0] }}
                  transition={{ duration: 2, repeat: Infinity, delay: t.tunda, ease: "easeOut" }}
                />
              )}
              <span className="relative h-4 w-4 rounded-full border-[2.5px] border-white shadow-md" style={{ backgroundColor: t.warna }} />
            </motion.span>
          </Penanda>
        ))}
        <Penanda x={12} y={52}>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#7C3AED] text-white shadow-lg ring-2 ring-white">
            <GraduationCap className="h-4 w-4" strokeWidth={2.2} />
          </span>
        </Penanda>
        <Penanda x={42} y={50}>
          <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-white text-[#0F2C59] shadow-lg">
            <Building2 className="h-4 w-4" strokeWidth={2.2} />
          </span>
        </Penanda>
      </motion.div>
      </div>

      {/* Kartu status mengambang */}
      <motion.div
        className="absolute right-[4%] top-[8%] w-[220px] rounded-[16px] border border-white/15 bg-white/95 p-3 text-[#0F172A] shadow-[0_20px_40px_-12px_rgb(0_0_0/0.45)] backdrop-blur"
        animate={diam ? undefined : { y: [0, -8, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      >
        <p className="text-[10.5px] font-semibold tracking-wide text-[#64748B]">ADH-000041</p>
        <p className="mt-0.5 text-[13px] font-bold leading-snug">Lubang di badan jalan</p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={st.label}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.kelas}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
            >
              <IkonTahap className="h-3 w-3" strokeWidth={2.5} />
              {st.label}
            </motion.span>
          </AnimatePresence>
          <span className="text-[10.5px] text-[#64748B]">Semarang</span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#E2E8F0]">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[#0F2C59] to-[#2F57C2]"
            animate={{ width: `${st.progres * 100}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        </div>
      </motion.div>

      {/* Chip skor lokasi penting */}
      <motion.div
        className="absolute bottom-[6%] left-[4%] flex [@media(max-height:760px)]:hidden items-center gap-2 rounded-full border border-white/15 bg-white/10 py-1.5 pl-1.5 pr-3 text-[12px] font-medium text-white backdrop-blur"
        animate={diam ? undefined : { y: [0, 6, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 1 }}
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#7C3AED]">
          <GraduationCap className="h-3.5 w-3.5" strokeWidth={2.2} />
        </span>
        Dekat sekolah · <span className="font-bold text-[#FDE68A]">+10 skor</span>
      </motion.div>
    </div>
  );
}

/** Menempatkan elemen di titik (x%, y%) bidang peta lalu memutar balik agar tampak berdiri menghadap pengguna. */
function Penanda({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  return (
    <div
      className="absolute"
      style={{ left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -50%) translateZ(16px) rotateZ(32deg) rotateX(-56deg) translateY(-8px)" }}
    >
      {children}
    </div>
  );
}
