import { formatRupiah } from "@/lib/utils/format";

type CurrencyTextProps = {
  value: number;
  className?: string;
};

/** <CurrencyText value={1500000} /> → "Rp 1.500.000". Server-safe. */
export function CurrencyText({ value, className }: CurrencyTextProps) {
  return <span className={className}>{formatRupiah(value)}</span>;
}
