import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

// Urutan import penting: tema dasar → utilitas → ikon → override brand (globals.css terakhir)
import "primereact/resources/themes/lara-light-blue/theme.css";
import "primeflex/primeflex.css";
import "primeicons/primeicons.css";
import "./globals.css";

import { Providers } from "./providers";

// Inter di-self-host oleh next/font, diekspos sebagai CSS variable
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "Sistem Administrasi Kos",
    template: "%s | Sistem Administrasi Kos",
  },
  description: "Kelola kamar, penghuni, tagihan, dan komplain kos dalam satu aplikasi.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2B4593",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={inter.variable}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
