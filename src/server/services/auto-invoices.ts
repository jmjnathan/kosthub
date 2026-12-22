import { isUniqueViolation, prisma } from "@/lib/prisma";
import { addDaysIso, todayIso } from "@/lib/utils/date";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { logActivity } from "@/server/services/activity-log";
import { generateRentInvoices } from "@/server/services/invoices";
import { notifyUser } from "@/server/services/notifications";

/** Tagihan sewa otomatis terbit sekian hari sebelum jatuh tempo */
export const AUTO_INVOICE_DAYS_BEFORE = 3;

/**
 * Terbitkan tagihan sewa yang jatuh tempo ≤ 3 hari lagi (dijalankan cron harian), kabari penghuninya,
 * dan catat di Log Aktivitas. Semuanya satu transaksi, jadi jika gagal bisa langsung dijalankan ulang.
 */
export async function issueDueRentInvoices(today = todayIso()) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const { created } = await generateRentInvoices(tx, {
            dueBy: addDaysIso(today, AUTO_INVOICE_DAYS_BEFORE),
            issueDate: today,
            status: "UNPAID",
          });
          if (created.length === 0) return created;

          for (const inv of created) {
            await notifyUser(
              inv.tenantId,
              {
                type: "INVOICE_ISSUED",
                title: "Tagihan sewa baru",
                body: `${inv.invoiceNumber} sebesar ${formatRupiah(inv.total)}, jatuh tempo ${formatDate(inv.dueDate)}.`,
                link: `/portal/tagihan/${inv.id}`,
              },
              tx,
            );
          }
          await logActivity(
            {
              action: "GENERATE",
              entityType: "Invoice",
              description: `Sistem menerbitkan ${created.length} tagihan sewa otomatis`,
              metadata: { date: today, invoiceNumbers: created.map((c) => c.invoiceNumber) },
            },
            tx,
          );
          return created;
        },
        { timeout: 30_000 },
      );
    } catch (e) {
      if (isUniqueViolation(e) && attempt < 2) continue; // admin menerbitkan tagihan bersamaan
      throw e;
    }
  }
}
