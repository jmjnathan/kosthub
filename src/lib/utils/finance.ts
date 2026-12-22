import type { InvoiceItemType } from "@prisma/client";

/**
 * Bagi satu pembayaran ke jenis rincian tagihannya, sebanding dengan nilai tiap jenis.
 * Tagihan sewa 1.000.000 + denda 100.000 yang baru dibayar 550.000 → sewa 500.000, denda 50.000.
 * Diskon tidak punya baris sendiri: nilainya mengurangi semua jenis secara sebanding.
 * Jumlah hasil selalu tepat sama dengan pembayaran (sisa pembulatan masuk ke jenis terbesar).
 */
export function allocatePayment(
  amount: number,
  items: { type: InvoiceItemType; amount: number }[],
): Partial<Record<InvoiceItemType, number>> {
  const totals = new Map<InvoiceItemType, number>();
  for (const i of items) if (i.amount > 0) totals.set(i.type, (totals.get(i.type) ?? 0) + i.amount);
  const gross = [...totals.values()].reduce((a, b) => a + b, 0);
  if (gross === 0) return { OTHER: amount };

  const [largest, ...rest] = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const result: Partial<Record<InvoiceItemType, number>> = {};
  let left = amount;
  for (const [type, total] of rest) {
    const share = Math.round((amount * total) / gross);
    result[type] = share;
    left -= share;
  }
  result[largest[0]] = left;
  return result;
}
