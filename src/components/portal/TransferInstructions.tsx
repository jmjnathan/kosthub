import { CopyButton } from "@/components/portal/CopyButton";
import { formatRupiah } from "@/lib/utils/format";
import type { BankAccount } from "@/server/queries/settings";

/** Langkah 1 di halaman Bayar Tagihan: nominal yang ditransfer + rekening tujuan kos, masing-masing bisa disalin */
export function TransferInstructions({ amount, accounts }: { amount: number; accounts: BankAccount[] }) {
  return (
    <div className="app-card detail-card h-full">
      <h2 className="detail-card__title">Transfer ke Rekening Kos</h2>

      <div className="transfer-amount">
        <span className="text-600">Nominal transfer</span>
        <div className="flex align-items-center justify-content-between gap-2">
          <span className="transfer-amount__value">{formatRupiah(amount)}</span>
          <CopyButton value={String(amount)} label="Nominal" />
        </div>
      </div>

      {accounts.length === 0 ? (
        <p className="text-600 m-0 line-height-3">
          Rekening tujuan belum diatur. Hubungi pengelola kos untuk menanyakan nomor rekening sebelum transfer.
        </p>
      ) : (
        <ul className="bank-accounts">
          {accounts.map((a) => (
            <li key={`${a.bankName}-${a.accountNumber}`}>
              <span className="bank-accounts__icon" aria-hidden>
                <i className="pi pi-building-columns" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-600 text-sm">{a.bankName}</span>
                <span className="bank-accounts__number">{a.accountNumber}</span>
                <span className="block text-700 text-sm">a.n. {a.accountName}</span>
              </span>
              <CopyButton value={a.accountNumber.replace(/\s+/g, "")} label={`No. rekening ${a.bankName}`} />
            </li>
          ))}
        </ul>
      )}

      <ol className="transfer-steps">
        <li>Transfer sesuai nominal ke salah satu rekening di atas.</li>
        <li>Simpan tangkapan layar / struk bukti transfer.</li>
        <li>Isi form Kirim Bukti Transfer, lalu tunggu admin memverifikasi.</li>
      </ol>
    </div>
  );
}
