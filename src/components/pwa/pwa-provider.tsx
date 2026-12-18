"use client";

import * as React from "react";

export interface EventInstallPwa extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type WindowPwa = Window & {
  __aduhaiPwaPrompt?: EventInstallPwa | null;
};

type KonteksPwaNilai = {
  /** True bila browser telah memicu prompt install asli (`beforeinstallprompt`). */
  bisaInstallLangsung: boolean;
  /** True bila aplikasi sedang dijalankan dari ikon terpasang (`standalone`) atau baru saja dipasang. */
  sudahTerpasang: boolean;
  /** Memicu prompt install browser asli; mengembalikan `"unsupported"` bila browser tidak menyediakannya. */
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

function langgananPrompt(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const w = window as WindowPwa;

  function tangkap(e: Event) {
    e.preventDefault();
    w.__aduhaiPwaPrompt = e as EventInstallPwa;
    onStoreChange();
  }

  function terpasang() {
    w.__aduhaiPwaPrompt = null;
    onStoreChange();
  }

  window.addEventListener("beforeinstallprompt", tangkap);
  window.addEventListener("appinstalled", terpasang);
  window.addEventListener("aduhai-pwa-ubah", onStoreChange);
  return () => {
    window.removeEventListener("beforeinstallprompt", tangkap);
    window.removeEventListener("appinstalled", terpasang);
    window.removeEventListener("aduhai-pwa-ubah", onStoreChange);
  };
}

function bacaPrompt() {
  if (typeof window === "undefined") return null;
  return (window as WindowPwa).__aduhaiPwaPrompt ?? null;
}

/**
 * Provider global PWA di RootLayout:
 * - Mendaftarkan Service Worker (`/sw.js`)
 * - Membaca `beforeinstallprompt` (termasuk yang sudah tertangkap sebelum hidrasi React)
 */
export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [sudahInstallSesi, setSudahInstallSesi] = React.useState(false);

  const standalone = React.useSyncExternalStore(
    langgananStandalone,
    bacaStandalone,
    () => false,
  );
  const eventInstall = React.useSyncExternalStore(
    langgananPrompt,
    bacaPrompt,
    () => null,
  );

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
    function saatTerpasang() {
      setSudahInstallSesi(true);
    }
    window.addEventListener("appinstalled", saatTerpasang);
    return () => window.removeEventListener("appinstalled", saatTerpasang);
  }, []);

  const pasangLangsung = React.useCallback(async () => {
    const w = typeof window !== "undefined" ? (window as WindowPwa) : null;
    const promptEvent = eventInstall ?? w?.__aduhaiPwaPrompt ?? null;
    if (!promptEvent) return "unsupported" as const;
    try {
      await promptEvent.prompt();
      const pilihan = await promptEvent.userChoice;
      if (w) w.__aduhaiPwaPrompt = null;
      window.dispatchEvent(new Event("aduhai-pwa-ubah"));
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
