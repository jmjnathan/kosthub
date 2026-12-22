export type CsvColumn<T> = { header: string; value: (row: T) => string | number | null | undefined };

/**
 * Unduh data sebagai CSV di browser (bisa dibuka di Excel).
 * Pakai ";" sebagai pemisah karena Excel locale Indonesia memakai koma untuk desimal.
 */
export function downloadCsv<T>(rows: T[], columns: CsvColumn<T>[], filename: string) {
  const escape = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    columns.map((c) => escape(c.header)).join(";"),
    ...rows.map((r) => columns.map((c) => escape(c.value(r))).join(";")),
  ];
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
