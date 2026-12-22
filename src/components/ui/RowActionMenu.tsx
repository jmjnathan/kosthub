"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "primereact/button";
import { Menu } from "primereact/menu";
import type { MenuItem } from "primereact/menuitem";

type RowActionMenuProps = {
  /** Pilihan aksi. Beri `className: "is-danger"` untuk aksi berbahaya (mis. Hapus) */
  items: MenuItem[];
  label?: string;
  disabled?: boolean;
};

/** Jeda sebelum menu ditutup, agar kursor sempat pindah dari tombol ke menu */
const CLOSE_DELAY = 150;

/**
 * Tombol "⋮" untuk kolom Aksi di tabel. Saat di-hover (atau diklik / ditekan Enter di keyboard)
 * membuka popup kecil berisi pilihan aksi; tetap terbuka selama kursor ada di tombol atau di menu.
 *
 * <RowActionMenu items={[{ label: "Ubah", icon: "pi pi-pencil", command: () => ... }]} />
 */
export function RowActionMenu({ items, label = "Aksi", disabled = false }: RowActionMenuProps) {
  const menu = useRef<Menu>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const isOpen = useRef(false);
  const closeTimer = useRef<number | undefined>(undefined);
  // Sorotan pilihan hanya saat dipakai dengan keyboard; saat hover cukup efek :hover
  const [keyboardNav, setKeyboardNav] = useState(false);

  const cancelClose = () => window.clearTimeout(closeTimer.current);
  useEffect(() => cancelClose, []);

  // Menu PrimeReact memakai event.currentTarget sebagai titik tempel popup
  const asEvent = () => ({ currentTarget: anchor.current }) as unknown as React.SyntheticEvent;

  function open(target: HTMLElement, viaKeyboard = false) {
    cancelClose();
    anchor.current = target;
    if (isOpen.current) return;
    setKeyboardNav(viaKeyboard);
    menu.current?.show(asEvent());
  }

  function scheduleClose() {
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      if (isOpen.current) menu.current?.hide(asEvent());
    }, CLOSE_DELAY);
  }

  if (items.length === 0) return null;

  return (
    <>
      <Button
        type="button"
        icon="pi pi-ellipsis-v"
        rounded
        text
        severity="secondary"
        className="row-action-button"
        aria-label={label}
        aria-haspopup="menu"
        disabled={disabled}
        onMouseEnter={(e) => open(e.currentTarget)}
        onMouseLeave={scheduleClose}
        onClick={(e) => open(e.currentTarget, e.detail === 0)} // detail 0 = ditekan lewat keyboard
      />
      <Menu
        ref={menu}
        model={items}
        popup
        className={keyboardNav ? "row-action-menu is-keyboard" : "row-action-menu"}
        onShow={() => (isOpen.current = true)}
        onHide={() => (isOpen.current = false)}
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
        onKeyDown={() => setKeyboardNav(true)}
      />
    </>
  );
}
