import { useCallback, useState } from "react";

/**
 * State buka/tutup untuk Dialog, Sidebar, OverlayPanel, dll.
 *
 * const form = useDisclosure();
 * <Button onClick={form.open} />
 * <Dialog visible={form.isOpen} onHide={form.close} />
 */
export function useDisclosure(initial = false) {
  const [isOpen, setOpen] = useState(initial);
  const open = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  return { isOpen, open, close, toggle, setOpen };
}
