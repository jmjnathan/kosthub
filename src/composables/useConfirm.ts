import { useCallback } from "react";
import { confirmDialog } from "primereact/confirmdialog";

type ConfirmOptions = {
  message: string;
  header?: string;
  acceptLabel?: string;
  rejectLabel?: string;
  danger?: boolean;
};

/**
 * Dialog konfirmasi berbasis Promise. Butuh <ConfirmDialog /> global (sudah ada di Providers).
 *
 * const confirm = useConfirm();
 * if (await confirm({ message: "Hapus kamar A-101?", danger: true })) { ... }
 */
export function useConfirm() {
  return useCallback(
    ({ message, header = "Konfirmasi", acceptLabel = "Ya", rejectLabel = "Batal", danger = false }: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        confirmDialog({
          message,
          header,
          acceptLabel,
          rejectLabel,
          icon: danger ? "pi pi-exclamation-triangle" : "pi pi-question-circle",
          acceptClassName: danger ? "p-button-danger" : undefined,
          defaultFocus: "reject",
          accept: () => resolve(true),
          reject: () => resolve(false),
          onHide: () => resolve(false), // ditutup lewat X / Esc; diabaikan jika sudah resolve
        });
      }),
    [],
  );
}
