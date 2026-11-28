import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ADUHAI — Aduan & Hasil Analisis Infrastruktur",
  description:
    "Laporkan kerusakan fasilitas umum, pantau perbaikannya, dan pastikan hasilnya benar-benar beres.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-page text-fg font-sans">
        {children}
      </body>
    </html>
  );
}
