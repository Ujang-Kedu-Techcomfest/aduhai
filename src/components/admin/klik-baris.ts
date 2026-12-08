"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

/**
 * Seluruh baris tabel bisa diklik untuk membuka detail. Tautan di dalam baris tetap ada (klik tengah & keyboard).
 * Diabaikan bila pengguna sedang memblok teks atau mengklik tombol/tautan/isian di dalam baris.
 * Ctrl/Cmd + klik membuka tab baru.
 */
export function useKlikBaris() {
  const router = useRouter();
  return React.useCallback(
    (href: string) => ({
      onClick: (e: React.MouseEvent<HTMLTableRowElement>) => {
        if ((e.target as HTMLElement).closest("a, button, input, select, textarea, label, [role='button']")) return;
        if (window.getSelection()?.toString()) return;
        if (e.ctrlKey || e.metaKey) window.open(href, "_blank", "noopener");
        else router.push(href);
      },
      className: "cursor-pointer",
    }),
    [router],
  );
}
