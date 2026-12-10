"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";

/** Chip kode aduan yang bisa diklik untuk disalin; ikon salin berubah jadi ✓ selama 1,5 detik. */
export function SalinKode({ kode }: { kode: string }) {
  const [tersalin, setTersalin] = React.useState(false);
  const pewaktu = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => {
    if (pewaktu.current) clearTimeout(pewaktu.current);
  }, []);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(kode);
        } catch {
          return;
        }
        setTersalin(true);
        if (pewaktu.current) clearTimeout(pewaktu.current);
        pewaktu.current = setTimeout(() => setTersalin(false), 1500);
      }}
      aria-label={tersalin ? `Kode ${kode} tersalin` : `Salin kode ${kode}`}
      className="group inline-flex cursor-pointer items-center gap-1.5 rounded bg-subtle px-2 py-0.5 text-xs font-semibold tabular-nums text-brand transition-[background-color,transform] duration-200 hover:bg-brand/10 active:scale-95"
    >
      #{kode}
      <span className="relative h-3.5 w-3.5" aria-hidden="true">
        <Copy
          className={`absolute inset-0 h-3.5 w-3.5 transition-[transform,opacity] duration-200 ${tersalin ? "scale-50 opacity-0" : "scale-100 opacity-60 group-hover:opacity-100"}`}
        />
        <Check
          className={`absolute inset-0 h-3.5 w-3.5 text-status-sukses-fg transition-[transform,opacity] duration-200 ${tersalin ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
          strokeWidth={3}
        />
      </span>
      <span role="status" className="sr-only">
        {tersalin ? "Tersalin" : ""}
      </span>
    </button>
  );
}
