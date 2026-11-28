import * as React from "react";
import { cn } from "@/lib/cn";

export interface SiluetKotaProps {
  className?: string;
}

/**
 * Komponen Siluet Arsitektur & Landmark Kota Semarang:
 * - Siluet Tugu Muda (landmark ikonik Semarang di tengah), Kubah Lawang Sewu, Jembatan Banjir Kanal
 * - Warna disesuaikan agar terlihat jelas di atas background abu-abu muda (#F1F5F9)
 */
export function SiluetKota({ className }: SiluetKotaProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden select-none",
        className,
      )}
    >
      <svg
        className="w-full h-36 sm:h-52 text-slate-300"
        viewBox="0 0 1440 240"
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
      >
        {/* Layer 1: Gedung-gedung Perkotaan Jauh (Faint) */}
        <path
          opacity="0.35"
          d="M0,180 L50,180 L50,140 L90,140 L90,180 L140,180 L140,100 L190,100 L190,180 L240,180 L240,120 L280,120 L280,180 L350,180 L350,90 L400,90 L400,180 L480,180 L480,130 L530,130 L530,180 L620,180 L620,110 L670,110 L670,180 L760,180 L760,80 L810,80 L810,180 L890,180 L890,125 L940,125 L940,180 L1020,180 L1020,95 L1070,95 L1070,180 L1150,180 L1150,135 L1200,135 L1200,180 L1280,180 L1280,105 L1330,105 L1330,180 L1380,180 L1380,140 L1440,140 L1440,240 L0,240 Z"
        />

        {/* Layer 2: Landmark Semarang (Tugu Muda di Tengah, Kubah Lawang Sewu, Jembatan Banjir Kanal) */}
        <path
          opacity="0.55"
          d="M0,195 
             L60,195 L60,160 L110,160 L110,195 
             L170,195 L170,140 L210,125 L250,140 L250,195
             L320,195 L320,150 L360,150 L360,195
             L420,195 L420,165 L460,165 L460,195
             L510,195 L510,135 Q545,110 580,135 L580,195
             L630,195 
             L695,195 L702,90 L712,45 L720,20 L728,45 L738,90 L745,195
             L795,195
             L840,195 L840,135 Q875,110 910,135 L910,195
             L960,195 L960,155 L1000,155 L1000,195
             L1060,195 L1060,130 L1100,130 L1100,195
             L1170,195 L1190,150 L1200,195 L1220,150 L1230,195
             L1300,195 L1300,155 L1360,155 L1360,195
             L1440,195 L1440,240 L0,240 Z"
        />

        {/* Garis Dasar Tanah */}
        <rect x="0" y="232" width="1440" height="8" opacity="0.7" />
      </svg>
    </div>
  );
}
