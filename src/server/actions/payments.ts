"use server";

import type { PaymentStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isoToDbDate } from "@/lib/utils/date";
import { formatRupiah } from "@/lib/utils/format";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  PAYMENT_PROOF_LIMITS,
  paymentSchema,
  rejectPaymentSchema,
  verifyPaymentSchema,
  type PaymentData,
  type PaymentFormFields,
  type PaymentFormValues,
  type RejectPaymentValues,
  type VerifyPaymentValues,
} from "@/lib/validations/payment";
import { logActivity } from "@/server/services/activity-log";
import { notifyUser } from "@/server/services/notifications";
import {
  isPayableInvoice,
  lockInvoice,
  paidAtFromIso,
  paymentRules,
  syncInvoicePayments,
  type LockedInvoice,
} from "@/server/services/payments";
import { parsePhotoForm, removeFiles, storePhotos, type ParsedPhotos } from "@/server/services/photos";
import type { ActionResult, FieldErrors, FormResult } from "@/types/action";

type PaymentResult = FormResult<PaymentFormFields>;

const PROOF_FOLDER = "payments";

function revalidatePayments() {
  revalidatePath("/admin", "layout"); // pembayaran, tagihan, kontrak, penghuni, dashboard
  revalidatePath("/portal", "layout"); // status tagihan di portal penghuni
}

const fail = (fieldErrors: FieldErrors<PaymentFormFields>): PaymentResult => ({ ok: false, fieldErrors });

/** Dilempar di dalam transaksi agar transaksi dibatalkan, lalu diubah jadi hasil gagal untuk form */
class PaymentRejected extends Error {
  constructor(readonly result: PaymentResult) {
    super("payment rejected");
  }
}

const tenantLabel = (inv: LockedInvoice) => inv.tenant.name ?? inv.tenant.username ?? inv.tenant.email;

/**
 * Pembayaran baru: tagihan harus masih terbuka. Jumlah tidak boleh melebihi sisa tagihan;
 * saat Ubah, nominal pembayaran itu sendiri yang sudah terhitung (`editShare`) dikembalikan dulu.
 */
function checkAgainstInvoice(inv: LockedInvoice | null, amount: number, editShare?: number): PaymentResult | null {
  if (!inv) return fail({ invoiceId: "Tagihan tidak ditemukan." });
  if (editShare === undefined && !isPayableInvoice(inv.status)) {
    return fail({
      invoiceId:
        inv.status === "PAID"
          ? `Tagihan ${inv.invoiceNumber} sudah lunas.`
          : `Tagihan ${inv.invoiceNumber} belum terbit atau sudah dibatalkan.`,
    });
  }
  const outstanding = Math.max(inv.total - inv.amountPaid + (editShare ?? 0), 0);
  if (amount > outstanding) {
    return fail({ amount: `Melebihi sisa tagihan (${formatRupiah(outstanding)}).` });
  }
  return null;
}

/** Validasi isian + foto bukti dari FormData (lihat PhotoUploader → buildPhotoForm) */
function parsePaymentInput(
  input: PaymentFormValues,
  proofForm: FormData,
): { data: PaymentData; proof: ParsedPhotos } | { fail: PaymentResult } {
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return { fail: { ok: false, fieldErrors: firstFieldErrors(parsed.error) } as PaymentResult };
  const proof = parsePhotoForm(proofForm, PAYMENT_PROOF_LIMITS);
  if ("error" in proof) return { fail: fail({ proof: proof.error }) };
  return { data: parsed.data, proof };
}

/** Kolom pembayaran dari isian form; data rekening & tanggal transfer hanya untuk transfer */
function paymentColumns(data: PaymentData) {
  const transfer = data.method === "BANK_TRANSFER";
  return {
    amount: data.amount,
    method: data.method,
    paidAt: paidAtFromIso(data.paidDate),
    transferDate: transfer ? isoToDbDate(data.paidDate) : null,
    senderBankName: (transfer && data.senderBankName) || null,
    senderAccountName: (transfer && data.senderAccountName) || null,
  };
}

/** Catat pembayaran tunai / transfer untuk tagihan yang belum lunas. */
export async function createPaymentAction(input: PaymentFormValues, proofForm: FormData): Promise<PaymentResult> {
  const admin = await requireRole("ADMIN");
  const prepared = parsePaymentInput(input, proofForm);
  if ("fail" in prepared) return prepared.fail;
  const { data, proof } = prepared;

  const stored = await storePhotos(proof.files, PROOF_FOLDER);
  if ("error" in stored) return fail({ proof: stored.error });
  const file = stored[0];

  try {
    const payment = await prisma.$transaction(async (tx) => {
      const inv = await lockInvoice(tx, data.invoiceId);
      const problem = checkAgainstInvoice(inv, data.amount);
      if (problem || !inv) throw new PaymentRejected(problem ?? fail({ invoiceId: "Tagihan tidak ditemukan." }));

      const status: PaymentStatus = data.verified ? "VERIFIED" : "AWAITING_VERIFICATION";
      const created = await tx.payment.create({
        data: {
          invoiceId: inv.id,
          payerId: inv.tenantId,
          status,
          ...paymentColumns(data),
          proofUrl: file?.url ?? null,
          proofStorageKey: file?.key ?? null,
          ...(status === "VERIFIED" && { verifiedById: admin.id, verifiedAt: new Date() }),
        },
        select: { id: true },
      });
      const after = await syncInvoicePayments(tx, inv.id);

      const paidOff = after.status === "PAID" ? " (lunas)" : "";
      await logActivity(
        {
          actorId: admin.id,
          action: "CREATE",
          entityType: "Payment",
          entityId: created.id,
          description: `Mencatat pembayaran ${formatRupiah(data.amount)} untuk tagihan ${inv.invoiceNumber} (${tenantLabel(inv)})${status === "VERIFIED" ? paidOff : ", menunggu verifikasi"}`,
          metadata: { invoiceId: inv.id, amount: data.amount, method: data.method, status },
        },
        tx,
      );
      return created;
    });

    revalidatePayments();
    return { ok: true, id: payment.id };
  } catch (e) {
    await removeFiles([file?.key]);
    if (e instanceof PaymentRejected) return e.result;
    throw e;
  }
}

/** Koreksi pembayaran yang dicatat (nominal, metode, tanggal, rekening, bukti). Tagihannya tetap. */
export async function updatePaymentAction(
  paymentId: string,
  input: PaymentFormValues,
  proofForm: FormData,
): Promise<PaymentResult> {
  const admin = await requireRole("ADMIN");
  const current = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { id: true, invoiceId: true, status: true, method: true, amount: true, proofStorageKey: true },
  });
  if (!current) return { ok: false, error: "Pembayaran tidak ditemukan." };
  if (!paymentRules(current).editable) {
    return { ok: false, error: "Pembayaran ini sudah ditolak atau berasal dari pembayaran online, jadi tidak bisa diubah." };
  }

  const prepared = parsePaymentInput({ ...input, invoiceId: current.invoiceId }, proofForm);
  if ("fail" in prepared) return prepared.fail;
  const { data, proof } = prepared;

  // Bukti: tetap (plan berisi id lama), diganti (file baru), atau dihapus (plan kosong)
  const keepProof = proof.plan.some((item) => "id" in item);
  const stored = await storePhotos(proof.files, PROOF_FOLDER);
  if ("error" in stored) return fail({ proof: stored.error });
  const file = stored[0];
  const proofColumns = keepProof
    ? {}
    : { proofUrl: file?.url ?? null, proofStorageKey: file?.key ?? null };

  try {
    await prisma.$transaction(async (tx) => {
      const inv = await lockInvoice(tx, current.invoiceId);
      // Yang terverifikasi sudah terhitung di amountPaid; yang menunggu verifikasi belum
      const problem = checkAgainstInvoice(inv, data.amount, current.status === "VERIFIED" ? current.amount : 0);
      if (problem || !inv) throw new PaymentRejected(problem ?? fail({ invoiceId: "Tagihan tidak ditemukan." }));

      await tx.payment.update({ where: { id: paymentId }, data: { ...paymentColumns(data), ...proofColumns } });
      await syncInvoicePayments(tx, inv.id);
      await logActivity(
        {
          actorId: admin.id,
          action: "UPDATE",
          entityType: "Payment",
          entityId: paymentId,
          description: `Mengubah pembayaran ${formatRupiah(data.amount)} untuk tagihan ${inv.invoiceNumber} (${tenantLabel(inv)})`,
        },
        tx,
      );
    });
  } catch (e) {
    await removeFiles([file?.key]);
    if (e instanceof PaymentRejected) return e.result;
    throw e;
  }

  if (!keepProof) await removeFiles([current.proofStorageKey]);
  revalidatePayments();
  return { ok: true, id: paymentId };
}

/** Hapus pembayaran yang salah catat / ditolak. Pembayaran terverifikasi mengurangi lagi tagihannya. */
export async function deletePaymentAction(paymentId: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const p = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { status: true, method: true, amount: true, invoiceId: true, proofStorageKey: true },
  });
  if (!p) return { ok: false, error: "Pembayaran tidak ditemukan." };
  if (!paymentRules(p).deletable) {
    return {
      ok: false,
      error:
        p.status === "AWAITING_VERIFICATION"
          ? "Pembayaran ini masih menunggu verifikasi. Gunakan Tolak agar penghuni tahu alasannya."
          : "Pembayaran online tidak bisa dihapus.",
    };
  }

  await prisma.$transaction(async (tx) => {
    const inv = await lockInvoice(tx, p.invoiceId);
    await tx.payment.delete({ where: { id: paymentId } });
    await syncInvoicePayments(tx, p.invoiceId);
    await logActivity(
      {
        actorId: admin.id,
        action: "DELETE",
        entityType: "Payment",
        entityId: paymentId,
        description: `Menghapus pembayaran ${formatRupiah(p.amount)} dari tagihan ${inv?.invoiceNumber ?? "-"}`,
      },
      tx,
    );
  });

  await removeFiles([p.proofStorageKey]);
  revalidatePayments();
  return { ok: true };
}

/** Pembayaran sudah dicek di mutasi rekening → Terverifikasi; nominal bisa disesuaikan dengan yang masuk. */
export async function verifyPaymentAction(
  paymentId: string,
  input: VerifyPaymentValues,
): Promise<FormResult<VerifyPaymentValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = verifyPaymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const { amount } = parsed.data;

  const p = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { status: true, method: true, invoiceId: true, paidAt: true, payerId: true },
  });
  if (!p) return { ok: false, error: "Pembayaran tidak ditemukan." };
  if (!paymentRules(p).verifiable) return { ok: false, error: "Pembayaran ini sudah diproses sebelumnya." };

  try {
    await prisma.$transaction(async (tx) => {
      const inv = await lockInvoice(tx, p.invoiceId);
      if (!inv) throw new PaymentRejected({ ok: false, error: "Tagihan tidak ditemukan." });
      if (!isPayableInvoice(inv.status)) {
        throw new PaymentRejected({
          ok: false,
          error: `Tagihan ${inv.invoiceNumber} ${inv.status === "PAID" ? "sudah lunas" : "sudah dibatalkan"}. Tolak pembayaran ini.`,
        });
      }
      const outstanding = Math.max(inv.total - inv.amountPaid, 0);
      if (amount > outstanding) {
        throw new PaymentRejected({ ok: false, fieldErrors: { amount: `Melebihi sisa tagihan (${formatRupiah(outstanding)}).` } });
      }

      await tx.payment.update({
        where: { id: paymentId },
        data: { status: "VERIFIED", amount, verifiedById: admin.id, verifiedAt: new Date(), paidAt: p.paidAt ?? new Date() },
      });
      const after = await syncInvoicePayments(tx, inv.id);
      const paidOff = after.status === "PAID";
      await notifyUser(
        p.payerId,
        {
          type: "PAYMENT_VERIFIED",
          title: paidOff ? "Pembayaran diterima, tagihan lunas" : "Pembayaran diterima",
          body: `${formatRupiah(amount)} untuk tagihan ${inv.invoiceNumber} sudah diverifikasi.`,
          link: `/portal/tagihan/${inv.id}`,
        },
        tx,
      );
      await logActivity(
        {
          actorId: admin.id,
          action: "VERIFY_PAYMENT",
          entityType: "Payment",
          entityId: paymentId,
          description: `Memverifikasi pembayaran ${formatRupiah(amount)} untuk tagihan ${inv.invoiceNumber} (${tenantLabel(inv)})${paidOff ? " (lunas)" : ""}`,
        },
        tx,
      );
    });
  } catch (e) {
    if (e instanceof PaymentRejected) return e.result as FormResult<VerifyPaymentValues>;
    throw e;
  }

  revalidatePayments();
  return { ok: true, id: paymentId };
}

/** Pembayaran tidak ditemukan di mutasi / bukti tidak sesuai → Ditolak beserta alasannya. */
export async function rejectPaymentAction(
  paymentId: string,
  input: RejectPaymentValues,
): Promise<FormResult<RejectPaymentValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = rejectPaymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const { reason } = parsed.data;

  const p = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: {
      status: true,
      method: true,
      amount: true,
      payerId: true,
      invoice: { select: { id: true, invoiceNumber: true } },
    },
  });
  if (!p) return { ok: false, error: "Pembayaran tidak ditemukan." };
  if (!paymentRules(p).rejectable) return { ok: false, error: "Pembayaran ini sudah diproses sebelumnya." };

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: paymentId },
      data: { status: "REJECTED", rejectionReason: reason, verifiedById: admin.id, verifiedAt: new Date() },
    }),
    logActivity({
      actorId: admin.id,
      action: "REJECT_PAYMENT",
      entityType: "Payment",
      entityId: paymentId,
      description: `Menolak pembayaran ${formatRupiah(p.amount)} untuk tagihan ${p.invoice.invoiceNumber}: ${reason}`,
      metadata: { reason },
    }),
    notifyUser(p.payerId, {
      type: "PAYMENT_REJECTED",
      title: "Pembayaran ditolak",
      body: `${formatRupiah(p.amount)} untuk tagihan ${p.invoice.invoiceNumber}: ${reason}`,
      link: `/portal/tagihan/${p.invoice.id}`,
    }),
  ]);

  revalidatePayments();
  return { ok: true, id: paymentId };
}
