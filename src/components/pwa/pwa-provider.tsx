"use client";

import * as React from "react";

export interface EventInstallPwa extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type KonteksPwaNilai = {
  /** True bila browser telah memicu prompt install asli (`beforeinstallprompt`). */
  bisaInstallLangsung: boolean;
  /** True bila aplikasi sedang dijalankan dari ikon terpasang (`standalone`) atau baru saja dipasang. */
  sudahTerpasang: boolean;
  /** Memicu prompt install browser asli; mengembalikan `"unsupported"` bila browser tidak menyediakannya (mis. Safari iOS). */
  pasangLangsung: () => Promise<"accepted" | "dismissed" | "unsupported">;
};

const KonteksPwa = React.createContext<KonteksPwaNilai>({
  bisaInstallLangsung: false,
  sudahTerpasang: false,
  pasangLangsung: async () => "unsupported",
});

function langgananStandalone(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", onStoreChange);
  window.addEventListener("appinstalled", onStoreChange);
  return () => {
    mq.removeEventListener("change", onStoreChange);
    window.removeEventListener("appinstalled", onStoreChange);
  };
}

function bacaStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

/**
 * Provider global PWA di RootLayout:
 * - Mendaftarkan Service Worker (`/sw.js`)
 * - Menangkap event `beforeinstallprompt` di halaman mana pun agar tetap tersedia saat berpindah peran
 */
export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [eventInstall, setEventInstall] = React.useState<EventInstallPwa | null>(null);
  const [sudahInstallSesi, setSudahInstallSesi] = React.useState(false);

  const standalone = React.useSyncExternalStore(
    langgananStandalone,
    bacaStandalone,
    () => false,
  );

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }

    function tangkapPrompt(e: Event) {
      e.preventDefault();
      setEventInstall(e as EventInstallPwa);
    }

    function saatTerpasang() {
      setEventInstall(null);
      setSudahInstallSesi(true);
    }

    window.addEventListener("beforeinstallprompt", tangkapPrompt);
    window.addEventListener("appinstalled", saatTerpasang);
    return () => {
      window.removeEventListener("beforeinstallprompt", tangkapPrompt);
      window.removeEventListener("appinstalled", saatTerpasang);
    };
  }, []);

  const pasangLangsung = React.useCallback(async () => {
    if (!eventInstall) return "unsupported" as const;
    try {
      await eventInstall.prompt();
      const pilihan = await eventInstall.userChoice;
      setEventInstall(null);
      if (pilihan.outcome === "accepted") {
        setSudahInstallSesi(true);
        return "accepted" as const;
      }
      return "dismissed" as const;
    } catch {
      return "unsupported" as const;
    }
  }, [eventInstall]);

  const nilai = React.useMemo<KonteksPwaNilai>(
    () => ({
      bisaInstallLangsung: eventInstall !== null,
      sudahTerpasang: standalone || sudahInstallSesi,
      pasangLangsung,
    }),
    [eventInstall, standalone, sudahInstallSesi, pasangLangsung],
  );

  return <KonteksPwa.Provider value={nilai}>{children}</KonteksPwa.Provider>;
}

export function usePwa() {
  return React.useContext(KonteksPwa);
}
