"use client";

import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

/** Baris `notifikasi` mentah dari Realtime (nama kolom database). Jangan dipakai sebagai sumber angka badge. */
export type BarisNotifikasiRealtime = {
  id: string;
  penerima_id: string;
  jenis: string;
  judul: string;
  isi: string | null;
  tautan: string | null;
  dibaca: boolean;
  dibuat_pada: string;
  kategori: string | null;
  kunci: string | null;
};

export type PendengarNotifikasi = {
  /** Baris baru untuk pengguna ini. Muat ulang badge dari server; jangan hitung dari payload. */
  onBaru?: (baris: BarisNotifikasiRealtime) => void;
  /** Baris berubah (mis. ditandai dibaca di tab lain). */
  onBerubah?: (baris: BarisNotifikasiRealtime) => void;
  /**
   * Dipanggil saat kanal SUBSCRIBED lagi setelah terputus (bukan sambungan pertama). Event selama
   * putus hilang, jadi muat ulang badge/daftar dari server di sini.
   */
  onTersambung?: () => void;
};

type KlienRealtime = Pick<SupabaseClient, "channel" | "removeChannel">;

export const namaKanalNotifikasi = (userId: string) => `notifikasi:${userId}`;

// Topik unik per langganan: realtime-js `channel()` mengembalikan kanal lama bila topiknya sama
// selama leave belum selesai, sehingga mount ulang (StrictMode) bisa tanpa langganan hidup.
let urutan = 0;

/**
 * Berlangganan INSERT/UPDATE `notifikasi` milik `userId` lewat satu kanal. RLS (`notifikasi_milik_sendiri`)
 * adalah pagar utama di server; filter `penerima_id` menghemat lalu lintas; pengecekan `penerima_id` di klien
 * hanya lapis tambahan. Mengembalikan fungsi berhenti (aman dipanggil berulang).
 */
export function berlanggananNotifikasi(
  klien: KlienRealtime,
  userId: string,
  pendengar: PendengarNotifikasi,
  onStatus?: (status: string) => void,
): () => void {
  if (!userId) return () => {};
  const filter = `penerima_id=eq.${userId}`;
  const teruskan =
    (kunci: "onBaru" | "onBerubah") => (payload: { new: unknown }) => {
      const baris = payload.new as Partial<BarisNotifikasiRealtime> | null;
      if (!baris || baris.penerima_id !== userId) return;
      try {
        pendengar[kunci]?.(baris as BarisNotifikasiRealtime);
      } catch {
        // galat di callback UI tidak boleh mematikan langganan
      }
    };
  let pernahTersambung = false;
  const safe = (fn?: () => void) => {
    try {
      fn?.();
    } catch {
      // galat callback UI tidak boleh mematikan langganan
    }
  };
  const kanal: RealtimeChannel = klien
    .channel(`${namaKanalNotifikasi(userId)}:${++urutan}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifikasi", filter }, teruskan("onBaru"))
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifikasi", filter }, teruskan("onBerubah"))
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        if (pernahTersambung) safe(pendengar.onTersambung);
        pernahTersambung = true;
      }
      onStatus?.(status);
    });
  let aktif = true;
  return () => {
    if (!aktif) return;
    aktif = false;
    void klien.removeChannel(kanal);
  };
}

/**
 * Hook klien: satu kanal per mount/`userId`, dilepas saat unmount atau `userId` berubah.
 * Callback boleh berganti tiap render tanpa berlangganan ulang.
 */
export function useNotifikasiRealtime({
  userId,
  onBaru,
  onBerubah,
  onTersambung,
}: { userId: string | null | undefined } & PendengarNotifikasi): void {
  const ref = useRef<PendengarNotifikasi>({});
  useEffect(() => {
    ref.current = { onBaru, onBerubah, onTersambung };
  });
  useEffect(() => {
    if (!userId) return;
    return berlanggananNotifikasi(createClient(), userId, {
      onBaru: (b) => ref.current.onBaru?.(b),
      onBerubah: (b) => ref.current.onBerubah?.(b),
      onTersambung: () => ref.current.onTersambung?.(),
    });
  }, [userId]);
}
