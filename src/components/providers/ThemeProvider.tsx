"use client";

import { createContext, useContext, useState } from "react";
import {
  SIDEBAR_COOKIE,
  THEME_COOKIE,
  themeHref,
  type ColorScheme,
  type ThemeColor,
  type ThemeSettings,
  type UiPrefs,
} from "@/constants/theme";

type ThemeContextValue = UiPrefs & {
  setColor: (color: ThemeColor) => void;
  setScheme: (scheme: ColorScheme) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const ONE_YEAR = 60 * 60 * 24 * 365;

function saveCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
}

/**
 * Ganti file tema tanpa kedip: CSS baru dimuat dulu di <link> sementara,
 * setelah siap <link id="theme-link"> diarahkan ke file yang sama (sudah di cache), lalu yang sementara dibuang.
 */
function applyTheme(next: ThemeSettings) {
  const html = document.documentElement;
  const link = document.getElementById("theme-link") as HTMLLinkElement | null;
  const href = themeHref(next);

  const switchScheme = () => {
    html.classList.remove("layout-light", "layout-dark");
    html.classList.add(`layout-${next.scheme}`);
  };

  // Buang sisa pergantian sebelumnya (klik beruntun) agar tema lama tidak menimpa tema baru
  document.querySelectorAll("link[data-theme-staging]").forEach((el) => el.remove());

  if (!link || link.getAttribute("href") === href) {
    switchScheme();
    return;
  }

  const staging = document.createElement("link");
  staging.rel = "stylesheet";
  staging.href = href;
  staging.dataset.themeStaging = "";
  staging.onload = () => {
    switchScheme();
    link.onload = () => {
      link.onload = null;
      staging.remove();
    };
    link.href = href;
  };
  staging.onerror = () => staging.remove();
  link.after(staging);
}

/** Preferensi tampilan (warna, mode, sidebar). Nilai awal dari cookie yang dibaca server di root layout. */
export function ThemeProvider({ initial, children }: { initial: UiPrefs; children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<UiPrefs>(initial);

  function updateTheme(patch: Partial<ThemeSettings>) {
    const next = { ...prefs, ...patch };
    if (next.color === prefs.color && next.scheme === prefs.scheme) return;
    setPrefs(next);
    saveCookie(THEME_COOKIE.color, next.color);
    saveCookie(THEME_COOKIE.scheme, next.scheme);
    applyTheme(next);
  }

  function setSidebarCollapsed(sidebarCollapsed: boolean) {
    setPrefs((prev) => ({ ...prev, sidebarCollapsed }));
    saveCookie(SIDEBAR_COOKIE, sidebarCollapsed ? "1" : "0");
  }

  const value: ThemeContextValue = {
    ...prefs,
    setColor: (color) => updateTheme({ color }),
    setScheme: (scheme) => updateTheme({ scheme }),
    setSidebarCollapsed,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme harus dipakai di dalam <ThemeProvider>");
  return ctx;
}
