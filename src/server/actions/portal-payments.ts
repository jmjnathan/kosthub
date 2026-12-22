"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isoToDbDate } from "@/lib/utils/date";
import { formatRupiah } from "@/lib/utils/format";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  PAYMENT_PROOF_LIMITS,
  PROOF_REQUIRED_MESSAGE,
  paymentConfirmSchema,
  type PaymentConfirmFields,
  type PaymentConfirmValues,
} from "@/lib/validations/payment";
import { TENANT_SUBMIT_ACTION } from "@/server/queries/portal";
import { logActivity } from "@/server/services/activity-log";
import { notifyAdmins } from "@/server/services/notifications";
import { isPayableInvoice, lockInvoice, paidAtFromIso } from "@/server/services/payments";
import { parsePhotoForm, removeFiles, storePhotos } from "@/server/services/photos";
import type { ActionResult, FieldErrors, FormResult } from "@/types/action";

type ConfirmResult = FormResult<PaymentConfirmFields>;

const PROOF_FOLDER = "payments";

function revalidatePayments() {
  revalidatePath("/portal", "layout"); // tagihan & beranda penghuni
  revalidatePath("/admin", "layout"); // pembayaran, tagihan, dashboard
}

const fail = (fieldErrors: FieldErrors<PaymentConfirmFields>): ConfirmResult => ({ ok: false, fieldErrors });

/** Dilempar di dalam transaksi agar transaksi dibatalkan, lalu diubah jadi hasil gagal untuk form */
class ConfirmRejected extends Error {
  constructor(readonly result: ConfirmResult) {
    super("confirmation rejected");
  }
}

/**
 * Penghuni mengirim bukti transfer untuk tagihannya sendiri → pembayaran Menunggu Verifikasi.
 * Admin lalu memverifikasi (sisa tagihan berkurang) atau menolak di menu Pembayaran.
 * Satu tagihan hanya boleh punya satu konfirmasi yang sedang diperiksa, agar tidak tercatat dua kali.
 */
export async function confirmPaymentAction(
  invoiceId: string,
  input: PaymentConfirmValues,
  proofForm: FormData,
): Promise<ConfirmResult> {
  const user = await requireRole("TENANT");

  const parsed = paymentConfirmSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;

  const proof = parsePhotoForm(proofForm, PAYMENT_PROOF_LIMITS);
  if ("error" in proof) return fail({ proof: proof.error });
  if (proof.files.length !== 1) return fail({ proof: PROOF_REQUIRED_MESSAGE });

  const stored = await storePhotos(proof.files, PROOF_FOLDER);
  if ("error" in stored) return fail({ proof: stored.error });
  const file = stored[0];

  try {
    await prisma.$transaction(async (tx) => {
      const inv = await lockInvoice(tx, invoiceId);
      // Tagihan orang lain diperlakukan sama dengan tidak ada
      if (!inv || inv.tenantId !== user.id) throw new ConfirmRejected({ ok: false, error: "Tagihan tidak ditemukan." });
      if (!isPayableInvoice(inv.status)) {
        throw new ConfirmRejected({
          ok: false,
          error: inv.status === "PAID" ? "Tagihan ini sudah lunas." : "Tagihan ini tidak bisa dibayar lagi.",
        });
      }

      const awaiting = await tx.payment.count({ where: { invoiceId: inv.id, status: "AWAITING_VERIFICATION" } });
      if (awaiting > 0) {
        throw new ConfirmRejected({
          ok: false,
          error: "Masih ada konfirmasi pembayaran untuk tagihan ini yang sedang diperiksa admin. Tunggu hasilnya dulu.",
        });
      }

      const outstanding = Math.max(inv.total - inv.amountPaid, 0);
      if (data.amount > outstanding) {
        throw new ConfirmRejected(fail({ amount: `Melebihi sisa tagihan (${formatRupiah(outstanding)}).` }));
      }

      const payment = await tx.payment.create({
        data: {
          invoiceId: inv.id,
          payerId: user.id,
          amount: data.amount,
          method: "BANK_TRANSFER",
          status: "AWAITING_VERIFICATION",
          transferDate: isoToDbDate(data.transferDate),
          paidAt: paidAtFromIso(data.transferDate),
          senderBankName: data.senderBankName,
          senderAccountName: data.senderAccountName,
          proofUrl: file?.url ?? null,
          proofStorageKey: file?.key ?? null,
        },
        select: { id: true },
      });

      const tenantName = inv.tenant.name ?? inv.tenant.username ?? inv.tenant.email;
      await logActivity(
        {
          actorId: user.id,
          action: TENANT_SUBMIT_ACTION,
          entityType: "Payment",
          entityId: payment.id,
          description: `${tenantName} mengirim konfirmasi pembayaran ${formatRupiah(data.amount)} untuk tagihan ${inv.invoiceNumber}`,
          metadata: { invoiceId: inv.id, amount: data.amount },
        },
        tx,
      );
      await notifyAdmins(
        {
          type: "PAYMENT_SUBMITTED",
          title: "Konfirmasi pembayaran baru",
          body: `${tenantName} · ${formatRupiah(data.amount)} · ${inv.invoiceNumber}`,
          link: `/admin/pembayaran/${payment.id}`,
        },
        tx,
      );
    });
  } catch (e) {
    await removeFiles([file?.key]);
    if (e instanceof ConfirmRejected) return e.result;
    throw e;
  }

  revalidatePayments();
  return { ok: true, id: invoiceId };
}

/** Penghuni menarik konfirmasi yang ia kirim sendiri (mis. salah foto / nominal), selama belum diperiksa admin. */
export async function cancelPaymentConfirmationAction(paymentId: string): Promise<ActionResult> {
  const user = await requireRole("TENANT");

  const [payment, submitted] = await Promise.all([
    prisma.payment.findFirst({
      where: { id: paymentId, payerId: user.id },
      select: { status: true, amount: true, proofStorageKey: true, invoice: { select: { invoiceNumber: true } } },
    }),
    prisma.activityLog.findFirst({
      where: { action: TENANT_SUBMIT_ACTION, entityType: "Payment", entityId: paymentId, actorId: user.id },
      select: { id: true },
    }),
  ]);
  if (!payment || !submitted) return { ok: false, error: "Konfirmasi pembayaran tidak ditemukan." };

  const deleted = await prisma.$transaction(async (tx) => {
    // Hanya yang masih menunggu: jika admin baru saja memverifikasi / menolak, tidak ada yang terhapus
    const { count } = await tx.payment.deleteMany({ where: { id: paymentId, status: "AWAITING_VERIFICATION" } });
    if (count === 0) return false;
    // Notifikasi "konfirmasi baru" ke admin ikut ditarik, agar tidak menunjuk pembayaran yang sudah hilang
    await tx.notification.deleteMany({ where: { type: "PAYMENT_SUBMITTED", link: `/admin/pembayaran/${paymentId}` } });
    await logActivity(
      {
        actorId: user.id,
        action: "CANCEL_PAYMENT",
        entityType: "Payment",
        entityId: paymentId,
        description: `Membatalkan konfirmasi pembayaran ${formatRupiah(payment.amount)} untuk tagihan ${payment.invoice.invoiceNumber}`,
      },
      tx,
    );
    return true;
  });
  if (!deleted) return { ok: false, error: "Konfirmasi ini sudah diperiksa admin, jadi tidak bisa dibatalkan lagi." };

  await removeFiles([payment.proofStorageKey]);
  revalidatePayments();
  return { ok: true };
}
