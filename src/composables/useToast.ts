import { useContext } from "react";
import { ToastContext } from "@/components/providers/ToastProvider";

/**
 * const toast = useToast();
 * toast.success("Kamar berhasil disimpan");
 */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast() harus dipakai di dalam <ToastProvider>");
  return ctx;
}
