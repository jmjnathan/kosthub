"use server";

import type { InvoiceStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { isUniqueViolation, prisma } from "@/lib/prisma";
import { isoToDbDate, monthsBetween, todayIso } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  INVOICE_LIMITS,
  generateInvoicesSchema,
  invoiceSchema,
  invoiceTotals,
  voidInvoiceSchema,
  type GenerateInvoicesValues,
  type InvoiceData,
  type InvoiceFormValues,
  type VoidInvoiceValues,
} from "@/lib/validations/invoice";
import { logActivity } from "@/server/services/activity-log";
import { generateRentInvoices, invoiceItemRows, invoiceRules, nextInvoiceNumbers } from "@/server/services/invoices";
import { lateFeeMarkAfterEdit } from "@/server/services/late-fees";
import type { ActionResult, FormResult } from "@/types/action";

type InvoiceResult = FormResult<InvoiceFormValues>;

function revalidateInvoices() {
  revalidatePath("/admin", "layout"); // tagihan, detail kontrak & penghuni, dashboard
  revalidatePath("/portal", "layout"); // tagihan di portal penghuni
}

/** Kolom yang bentrok pada unique violation, mis. "invoiceNumber" atau "leaseId,periodStart" */
const uniqueTarget = (e: unknown) => String((e as { meta?: { target?: unknown } }).meta?.target ?? "");

function periodTakenError(same?: { invoiceNumber: string; status: InvoiceStatus }): InvoiceResult {
  const message = !same
    ? "Kontrak ini sudah punya tagihan untuk periode tersebut."
    : same.status === "VOID"
      ? `Periode ini sudah ada di tagihan ${same.invoiceNumber} yang dibatalkan. Hapus tagihan itu dulu untuk menagih ulang.`
      : `Periode ini sudah ditagih di ${same.invoiceNumber}.`;
  return { ok: false, fieldErrors: { periodStart: message } };
}

type CurrentInvoice = { id: string; status: InvoiceStatus; leaseId: string | null };

/**
 * Validasi + cek kontrak & periode (satu periode sewa hanya boleh ditagih sekali per kontrak).
 * Tagihan yang sudah terbit tetap milik kontrak yang sama.
 */
async function prepareInvoice(
  input: InvoiceFormValues,
  current?: CurrentInvoice,
): Promise<{ data: InvoiceData; tenantId: string; target: string } | { fail: InvoiceResult }> {
  const parsed = invoiceSchema.safeParse(input);
  if (!parsed.success) return { fail: { ok: false, fieldErrors: firstFieldErrors(parsed.error) } };
  const data = parsed.data;
  if (current && current.status !== "DRAFT" && current.leaseId) data.leaseId = current.leaseId;

  const lease = await prisma.lease.findUnique({
    where: { id: data.leaseId },
    select: { id: true, tenantId: true, tenant: { select: { name: true, username: true } }, room: { select: { code: true } } },
  });
  if (!lease) return { fail: { ok: false, fieldErrors: { leaseId: "Kontrak tidak ditemukan." } } };

  if (data.periodStart) {
    const same = await prisma.invoice.findFirst({
      where: {
        leaseId: lease.id,
        periodStart: isoToDbDate(data.periodStart),
        ...(current && { NOT: { id: current.id } }),
      },
      select: { invoiceNumber: true, status: true },
    });
    if (same) return { fail: periodTakenError(same) };
  }

  const tenantName = lease.tenant.name ?? lease.tenant.username ?? "-";
  return { data, tenantId: lease.tenantId, target: `${tenantName} (kamar ${lease.room.code})` };
}

const invoiceColumns = (data: InvoiceData) => ({
  leaseId: data.leaseId,
  periodStart: data.periodStart ? isoToDbDate(data.periodStart) : null,
  periodEnd: data.periodEnd ? isoToDbDate(data.periodEnd) : null,
  issueDate: isoToDbDate(data.issueDate),
  dueDate: isoToDbDate(data.dueDate),
  ...invoiceTotals(data.items),
  notes: data.notes || null,
});

/** Buat tagihan manual: langsung terbit (Belum Bayar) atau disimpan sebagai draf. */
export async function createInvoiceAction(input: InvoiceFormValues): Promise<InvoiceResult> {
  const admin = await requireRole("ADMIN");
  const prepared = await prepareInvoice(input);
  if ("fail" in prepared) return prepared.fail;
  const { data, tenantId, target } = prepared;

  for (let attempt = 0; ; attempt++) {
    try {
      const invoice = await prisma.$transaction(async (tx) => {
        const [invoiceNumber] = await nextInvoiceNumbers(tx, data.issueDate);
        const created = await tx.invoice.create({
          data: {
            invoiceNumber,
            tenantId,
            status: data.publish ? "UNPAID" : "DRAFT",
            ...invoiceColumns(data),
            items: { create: invoiceItemRows(data.items) },
          },
          select: { id: true, invoiceNumber: true },
        });
        await logActivity(
          {
            actorId: admin.id,
            action: "CREATE",
            entityType: "Invoice",
            entityId: created.id,
            description: `${data.publish ? "Menerbitkan" : "Membuat draf"} tagihan ${created.invoiceNumber} untuk ${target}`,
          },
          tx,
        );
        return created;
      });

      revalidateInvoices();
      return { ok: true, id: invoice.id };
    } catch (e) {
      if (isUniqueViolation(e) && uniqueTarget(e).includes("periodStart")) return periodTakenError();
      if (isUniqueViolation(e) && attempt < 2) continue; // nomor tagihan dipakai admin lain bersamaan
      throw e;
    }
  }
}

/** Ubah tagihan yang belum ada pembayarannya. Kontrak hanya bisa diganti selama masih draf. */
export async function updateInvoiceAction(invoiceId: string, input: InvoiceFormValues): Promise<InvoiceResult> {
  const admin = await requireRole("ADMIN");
  const current = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      leaseId: true,
      lateFee: true,
      lateFeeAppliedAt: true,
      amountPaid: true,
      payments: { select: { status: true } },
    },
  });
  if (!current) return { ok: false, error: "Tagihan tidak ditemukan." };
  if (!invoiceRules(current).editable) {
    return { ok: false, error: `Tagihan ${current.invoiceNumber} sudah ada pembayaran atau sudah ditutup, jadi tidak bisa diubah.` };
  }

  const prepared = await prepareInvoice(input, current);
  if ("fail" in prepared) return prepared.fail;
  const { data, tenantId } = prepared;

  // Draf: ikuti pilihan Terbitkan. Sudah terbit: tetap terbit; jatuh tempo dimundurkan → tidak terlambat lagi
  let status: InvoiceStatus = current.status;
  if (current.status === "DRAFT") status = data.publish ? "UNPAID" : "DRAFT";
  else if (current.status === "OVERDUE" && data.dueDate >= todayIso()) status = "UNPAID";
  const published = current.status === "DRAFT" && status === "UNPAID";

  try {
    await prisma.$transaction([
      prisma.invoiceItem.deleteMany({ where: { invoiceId } }),
      prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          tenantId,
          status,
          ...invoiceColumns(data),
          lateFeeAppliedAt: lateFeeMarkAfterEdit(current, invoiceTotals(data.items).lateFee),
          items: { create: invoiceItemRows(data.items) },
        },
      }),
      logActivity({
        actorId: admin.id,
        action: "UPDATE",
        entityType: "Invoice",
        entityId: invoiceId,
        description: `Mengubah tagihan ${current.invoiceNumber}${published ? " dan menerbitkannya" : ""}`,
      }),
    ]);
  } catch (e) {
    if (isUniqueViolation(e) && uniqueTarget(e).includes("periodStart")) return periodTakenError();
    throw e;
  }

  revalidateInvoices();
  return { ok: true, id: invoiceId };
}

/** Hapus draf, atau tagihan yang sudah dibatalkan; keduanya tanpa riwayat pembayaran. */
export async function deleteInvoiceAction(invoiceId: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: { invoiceNumber: true, status: true, amountPaid: true, payments: { select: { status: true } } },
  });
  if (!inv) return { ok: false, error: "Tagihan tidak ditemukan." };

  const n = inv.invoiceNumber;
  if (!invoiceRules(inv).deletable) {
    return {
      ok: false,
      error:
        inv.status === "DRAFT" || inv.status === "VOID"
          ? `Tagihan ${n} punya riwayat pembayaran, jadi tidak bisa dihapus.`
          : `Tagihan ${n} sudah terbit. Gunakan Batalkan Tagihan agar riwayatnya tetap tersimpan.`,
    };
  }

  await prisma.$transaction([
    prisma.invoice.delete({ where: { id: invoiceId } }),
    logActivity({ actorId: admin.id, action: "DELETE", entityType: "Invoice", entityId: invoiceId, description: `Menghapus tagihan ${n}` }),
  ]);

  revalidateInvoices();
  return { ok: true };
}

/** Draf → terbit (Belum Bayar): penghuni bisa melihat tagihan di portal. */
export async function publishInvoiceAction(invoiceId: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const inv = await prisma.invoice.findUnique({ where: { id: invoiceId }, select: { invoiceNumber: true, status: true } });
  if (!inv) return { ok: false, error: "Tagihan tidak ditemukan." };
  if (inv.status !== "DRAFT") return { ok: false, error: `Tagihan ${inv.invoiceNumber} sudah terbit.` };

  await prisma.$transaction([
    prisma.invoice.update({ where: { id: invoiceId }, data: { status: "UNPAID" } }),
    logActivity({
      actorId: admin.id,
      action: "PUBLISH",
      entityType: "Invoice",
      entityId: invoiceId,
      description: `Menerbitkan tagihan ${inv.invoiceNumber}`,
    }),
  ]);

  revalidateInvoices();
  return { ok: true };
}

/** Batalkan tagihan terbit yang belum dibayar. Tagihan tetap tersimpan dengan status Dibatalkan. */
export async function voidInvoiceAction(
  invoiceId: string,
  input: VoidInvoiceValues,
): Promise<FormResult<VoidInvoiceValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = voidInvoiceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const { reason } = parsed.data;

  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: { invoiceNumber: true, status: true, amountPaid: true, payments: { select: { status: true } } },
  });
  if (!inv) return { ok: false, error: "Tagihan tidak ditemukan." };
  if (!invoiceRules(inv).voidable) {
    return {
      ok: false,
      error:
        inv.status === "DRAFT"
          ? `Tagihan ${inv.invoiceNumber} masih draf. Hapus saja jika tidak dipakai.`
          : `Tagihan ${inv.invoiceNumber} sudah ada pembayaran atau sudah ditutup, jadi tidak bisa dibatalkan.`,
    };
  }

  await prisma.$transaction([
    prisma.invoice.update({ where: { id: invoiceId }, data: { status: "VOID" } }),
    logActivity({
      actorId: admin.id,
      action: "VOID",
      entityType: "Invoice",
      entityId: invoiceId,
      description: `Membatalkan tagihan ${inv.invoiceNumber}: ${reason}`,
      metadata: { reason },
    }),
  ]);

  revalidateInvoices();
  return { ok: true, id: invoiceId };
}

export type GenerateInvoicesResult =
  | { ok: true; created: number; alreadyBilled: number; outsideTerm: number }
  | { ok: false; error: string };

/** Terbitkan tagihan sewa satu bulan untuk semua kontrak aktif yang belum ditagih. */
export async function generateInvoicesAction(input: GenerateInvoicesValues): Promise<GenerateInvoicesResult> {
  const admin = await requireRole("ADMIN");
  const parsed = generateInvoicesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Bulan tidak valid." };
  const { month, publish } = parsed.data;

  const today = todayIso();
  const offset = monthsBetween(today, month);
  if (offset > 1 || offset < -INVOICE_LIMITS.generateMonthsBack) {
    return { ok: false, error: "Pilih bulan dari daftar yang tersedia." };
  }
  const monthLabel = formatDate(`${month}-01`, { month: "long", year: "numeric" });

  for (let attempt = 0; ; attempt++) {
    try {
      const summary = await prisma.$transaction(
        async (tx) => {
          const result = await generateRentInvoices(tx, { month, issueDate: today, status: publish ? "UNPAID" : "DRAFT" });
          if (result.created.length > 0) {
            await logActivity(
              {
                actorId: admin.id,
                action: "GENERATE",
                entityType: "Invoice",
                description: `${publish ? "Menerbitkan" : "Membuat draf"} ${result.created.length} tagihan sewa periode ${monthLabel}`,
                metadata: { month, invoiceNumbers: result.created.map((c) => c.invoiceNumber) },
              },
              tx,
            );
          }
          return result;
        },
        { timeout: 30_000 },
      );

      if (summary.created.length > 0) revalidateInvoices();
      return {
        ok: true,
        created: summary.created.length,
        alreadyBilled: summary.alreadyBilled,
        outsideTerm: summary.outsideTerm,
      };
    } catch (e) {
      if (isUniqueViolation(e) && attempt < 2) continue; // admin lain menerbitkan bersamaan
      throw e;
    }
  }
}
