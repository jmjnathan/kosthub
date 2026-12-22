"use client";

import { PrimeReactProvider, addLocale, type APIOptions } from "primereact/api";
import { ConfirmDialog } from "primereact/confirmdialog";
import { ThemeConfig } from "@/components/layout/ThemeConfig";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import type { UiPrefs } from "@/constants/theme";

// Locale Indonesia untuk Calendar, ConfirmDialog, dll
addLocale("id", {
  firstDayOfWeek: 1,
  dayNames: ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"],
  dayNamesShort: ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"],
  dayNamesMin: ["Mg", "Sn", "Sl", "Rb", "Km", "Jm", "Sb"],
  monthNames: [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ],
  monthNamesShort: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  today: "Hari ini",
  clear: "Hapus",
  accept: "Ya",
  reject: "Tidak",
  emptyMessage: "Tidak ada data",
  emptyFilterMessage: "Data tidak ditemukan",
});

const primeConfig: Partial<APIOptions> = {
  ripple: true,
  locale: "id",
};

export function Providers({ prefs, children }: { prefs: UiPrefs; children: React.ReactNode }) {
  // Nanti: bungkus juga dengan <SessionProvider> dari next-auth/react
  return (
    <PrimeReactProvider value={primeConfig}>
      <ThemeProvider initial={prefs}>
        <ToastProvider>
          <ConfirmDialog />
          {children}
          <ThemeConfig />
        </ToastProvider>
      </ThemeProvider>
    </PrimeReactProvider>
  );
}
