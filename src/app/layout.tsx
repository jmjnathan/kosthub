import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { SIDEBAR_COOKIE, THEME_COOKIE, parseTheme, themeHref } from "@/constants/theme";

// Tema komponen PrimeReact (Freya) dimuat lewat <link id="theme-link"> di bawah, agar bisa diganti saat runtime.
// Urutan: tema → utilitas → ikon → layout aplikasi (globals.css)
import "primeflex/primeflex.css";
import "primeicons/primeicons.css";
import "./globals.css";

import { Providers } from "./providers";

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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Pilihan mode, warna & sidebar disimpan di cookie → server langsung merender tampilan yang benar (tanpa kedip)
  const store = await cookies();
  const theme = parseTheme(store.get(THEME_COOKIE.color)?.value, store.get(THEME_COOKIE.scheme)?.value);
  const sidebarCollapsed = store.get(SIDEBAR_COOKIE)?.value === "1";

  return (
    <html lang="id" className={`layout-${theme.scheme}`}>
      <head>
        <link id="theme-link" rel="stylesheet" href={themeHref(theme)} />
      </head>
      <body>
        <Providers prefs={{ ...theme, sidebarCollapsed }}>{children}</Providers>
      </body>
    </html>
  );
}
