"use client";

import * as React from "react";
import type { Map as PetaMapLibre } from "maplibre-gl";
import type { KantorOpdPeta } from "@/server/dal/admin-kelola";
import { buatElemenKantor } from "./marker-kantor";

type DataKantor = { daftar: KantorOpdPeta[]; opdSendiriId: string | null };

const KonteksKantor = React.createContext<DataKantor>({ daftar: [], opdSendiriId: null });

/** Dipasang di layout admin/OPD/petugas: daftar kantor OPD aktif + OPD milik pengguna (bila operator/petugas). */
export function PenyediaKantorOpd({ daftar, opdSendiriId, children }: DataKantor & { children: React.ReactNode }) {
  const nilai = React.useMemo(() => ({ daftar, opdSendiriId }), [daftar, opdSendiriId]);
  return <KonteksKantor.Provider value={nilai}>{children}</KonteksKantor.Provider>;
}

export function useKantorOpd() {
  const { daftar, opdSendiriId } = React.useContext(KonteksKantor);
  const sendiri = opdSendiriId ? (daftar.find((k) => k.id === opdSendiriId) ?? null) : null;
  return { daftar, sendiri };
}

/**
 * Pasang ikon kantor OPD di peta. Kantor sendiri = ikon navy; OPD lain = ikon abu kecil (opsional).
 * Mengembalikan fungsi pelepas marker.
 */
export function pasangKantorOpd(
  p: PetaMapLibre,
  maplibregl: typeof import("maplibre-gl"),
  daftar: KantorOpdPeta[],
  opsi: { sendiriId?: string | null; tampilkanLain?: boolean } = {},
): () => void {
  const { sendiriId = null, tampilkanLain = true } = opsi;
  const markers = daftar
    .filter((k) => k.id === sendiriId || tampilkanLain)
    .map((k) => {
      const utama = sendiriId === null || k.id === sendiriId;
      const el = buatElemenKantor(`Kantor ${k.singkatan}`, utama ? "utama" : "lain", k.alamat ?? k.nama);
      // Kantor sendiri di atas ikon OPD lain.
      el.style.zIndex = utama ? "3" : "2";
      return new maplibregl.Marker({ element: el }).setLngLat([k.lng, k.lat]).addTo(p);
    });
  return () => markers.forEach((m) => m.remove());
}
