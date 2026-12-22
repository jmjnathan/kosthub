/**
 * Tema tampilan (desain Freya, diambil dari mkp-trafficlens).
 * File CSS tiap tema ada di public/themes/<mode>/<warna>/theme.css.
 * Pilihan user disimpan di cookie supaya server langsung merender tema yang benar (tanpa kedip).
 */

export const THEME_COLORS = [
  { name: "marian", label: "Marian Blue", swatch: "#2B4593" },
  { name: "teal", label: "Teal", swatch: "#14B8A6" },
  { name: "blue", label: "Blue", swatch: "#5297FF" },
  { name: "indigo", label: "Indigo", swatch: "#6366F1" },
  { name: "purple", label: "Purple", swatch: "#464DF2" },
  { name: "turquoise", label: "Turquoise", swatch: "#58AED3" },
  { name: "green", label: "Green", swatch: "#34B56F" },
  { name: "avocado", label: "Avocado", swatch: "#AEC523" },
  { name: "yellow", label: "Yellow", swatch: "#FFB340" },
  { name: "orange", label: "Orange", swatch: "#FF810E" },
  { name: "red", label: "Red", swatch: "#FF9B7B" },
] as const;

export type ThemeColor = (typeof THEME_COLORS)[number]["name"];
export type ColorScheme = "light" | "dark";

export type ThemeSettings = { color: ThemeColor; scheme: ColorScheme };

export const DEFAULT_THEME: ThemeSettings = { color: "marian", scheme: "light" };

export const THEME_COOKIE = { color: "theme-color", scheme: "theme-scheme" } as const;

/** Sidebar dilepas sematannya (hanya ikon, melebar saat di-hover). Juga di cookie agar tidak "melompat" saat halaman dimuat. */
export const SIDEBAR_COOKIE = "sidebar-collapsed";

export type UiPrefs = ThemeSettings & { sidebarCollapsed: boolean };

export function themeHref({ color, scheme }: ThemeSettings) {
  return `/themes/${scheme}/${color}/theme.css`;
}

/** Validasi nilai dari cookie; nilai tak dikenal → default. */
export function parseTheme(color?: string, scheme?: string): ThemeSettings {
  const validColor = THEME_COLORS.some((t) => t.name === color) ? (color as ThemeColor) : DEFAULT_THEME.color;
  const validScheme = scheme === "dark" || scheme === "light" ? scheme : DEFAULT_THEME.scheme;
  return { color: validColor, scheme: validScheme };
}
