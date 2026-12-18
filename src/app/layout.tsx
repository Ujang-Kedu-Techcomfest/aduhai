import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { MotionConfig } from "motion/react";
import { Analytics } from "@vercel/analytics/next";
import { ToastProvider } from "@/components/ui";
import { PwaProvider } from "@/components/pwa/pwa-provider";
import { AmbangProvider } from "@/components/ambang-prioritas";
import { AMBANG_BAWAAN } from "@/domain/prioritas";
import { bacaAmbangTersimpan } from "@/server/ambang-prioritas";
import "./globals.css";

const inter = localFont({
  src: [
    {
      path: "./fonts/inter-latin-wght-normal.woff2",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "./fonts/inter-latin-wght-italic.woff2",
      weight: "100 900",
      style: "italic",
    },
  ],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ADUHAI: Aduan & Hasil Analisis Infrastruktur",
  description:
    "Laporkan kerusakan fasilitas umum, pantau perbaikannya, dan pastikan hasilnya benar-benar beres.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "ADUHAI",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#0F2C59",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Diteruskan lewat konteks React (AmbangProvider) agar SSR dan hidrasi sama; tanpa state modul. Galat DB: bawaan untuk render ini saja.
  const ambang = await bacaAmbangTersimpan().catch(() => AMBANG_BAWAAN);
  return (
    <html lang="id" className={`${inter.variable} h-full antialiased`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              'window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__aduhaiPwaPrompt=e;window.dispatchEvent(new Event("aduhai-pwa-ubah"))});window.addEventListener("appinstalled",function(){window.__aduhaiPwaPrompt=null;window.dispatchEvent(new Event("aduhai-pwa-ubah"))});',
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-page text-fg font-sans">
        <MotionConfig reducedMotion="user">
          <AmbangProvider ambang={ambang}>
            <ToastProvider>
              <PwaProvider>{children}</PwaProvider>
            </ToastProvider>
          </AmbangProvider>
        </MotionConfig>
        {/* Vercel Web Analytics: sumber data statistik pengunjung di beranda (getStatistikPengunjung). */}
        <Analytics />
      </body>
    </html>
  );
}
