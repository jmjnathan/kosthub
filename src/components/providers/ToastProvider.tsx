"use client";

import { createContext, useMemo, useRef } from "react";
import { Toast, type ToastMessage } from "primereact/toast";

export type ToastApi = {
  show: (message: ToastMessage | ToastMessage[]) => void;
  success: (detail: string, summary?: string) => void;
  error: (detail: string, summary?: string) => void;
  info: (detail: string, summary?: string) => void;
  warn: (detail: string, summary?: string) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

// Satu <Toast> global untuk seluruh aplikasi; diakses lewat composable useToast()
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const toastRef = useRef<Toast>(null);

  const api = useMemo<ToastApi>(() => {
    const show: ToastApi["show"] = (message) => toastRef.current?.show(message);
    return {
      show,
      success: (detail, summary = "Berhasil") => show({ severity: "success", summary, detail, life: 3000 }),
      error: (detail, summary = "Gagal") => show({ severity: "error", summary, detail, life: 5000 }),
      info: (detail, summary = "Info") => show({ severity: "info", summary, detail, life: 3000 }),
      warn: (detail, summary = "Perhatian") => show({ severity: "warn", summary, detail, life: 4000 }),
    };
  }, []);

  return (
    <ToastContext.Provider value={api}>
      <Toast ref={toastRef} position="top-right" />
      {children}
    </ToastContext.Provider>
  );
}
