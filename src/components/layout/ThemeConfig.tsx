"use client";

import { useState } from "react";
import { RadioButton } from "primereact/radiobutton";
import { Sidebar } from "primereact/sidebar";
import { classNames } from "primereact/utils";
import { useTheme } from "@/components/providers/ThemeProvider";
import { THEME_COLORS, type ColorScheme } from "@/constants/theme";

const SCHEMES: { value: ColorScheme; label: string; icon: string }[] = [
  { value: "light", label: "Terang", icon: "pi pi-sun" },
  { value: "dark", label: "Gelap", icon: "pi pi-moon" },
];

/** Tombol ⚙ melayang di tepi kanan + panel ganti mode & warna (gaya Freya). */
export function ThemeConfig() {
  const { color, scheme, setColor, setScheme } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="layout-config-button"
        onClick={() => setOpen(true)}
        aria-label="Pengaturan tampilan"
        title="Pengaturan tampilan"
      >
        <i className="pi pi-cog" aria-hidden />
      </button>

      <Sidebar
        visible={open}
        onHide={() => setOpen(false)}
        position="right"
        className="layout-config-sidebar w-20rem"
        header={<span className="text-xl font-semibold text-900">Pengaturan Tampilan</span>}
      >
        <h5 className="config-heading">Mode</h5>
        <div className="flex gap-4">
          {SCHEMES.map((s) => (
            <div key={s.value} className="flex align-items-center gap-2">
              <RadioButton
                inputId={`scheme-${s.value}`}
                name="colorScheme"
                value={s.value}
                checked={scheme === s.value}
                onChange={(e) => setScheme(e.value)}
              />
              <label htmlFor={`scheme-${s.value}`} className="flex align-items-center gap-2 cursor-pointer">
                <i className={s.icon} aria-hidden />
                {s.label}
              </label>
            </div>
          ))}
        </div>

        <h5 className="config-heading">Warna Tema</h5>
        <div className="theme-swatches" role="radiogroup" aria-label="Warna tema">
          {THEME_COLORS.map((t) => {
            const active = t.name === color;
            return (
              <button
                key={t.name}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={t.label}
                title={t.label}
                className={classNames("theme-swatch", { "is-active": active })}
                style={{ backgroundColor: t.swatch }}
                onClick={() => setColor(t.name)}
              >
                {active && <i className="pi pi-check" aria-hidden />}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-600 mt-3 mb-0">
          {THEME_COLORS.find((t) => t.name === color)?.label} · {scheme === "dark" ? "Gelap" : "Terang"}
        </p>
      </Sidebar>
    </>
  );
}
