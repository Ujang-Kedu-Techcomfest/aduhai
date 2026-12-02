import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { MotionConfig } from "motion/react";
import { ToastProvider } from "@/components/ui";
import { SinkronAmbang } from "@/components/sinkron-ambang";
import { aturAmbangAktif } from "@/domain/prioritas";
import { bacaAmbangTersimpan } from "@/server/ambang-prioritas";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ADUHAI: Aduan & Hasil Analisis Infrastruktur",
  description:
    "Laporkan kerusakan fasilitas umum, pantau perbaikannya, dan pastikan hasilnya benar-benar beres.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const ambang = await bacaAmbangTersimpan();
  aturAmbangAktif(ambang);
  return (
    <html lang="id" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-page text-fg font-sans">
        <MotionConfig reducedMotion="user">
          <SinkronAmbang ambang={ambang} />
          <ToastProvider>{children}</ToastProvider>
        </MotionConfig>
      </body>
    </html>
  );
}
