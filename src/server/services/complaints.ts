import type { ComplaintStatus, Prisma } from "@prisma/client";
import type { StoredFile } from "@/lib/storage";
import { isUniqueViolation, prisma } from "@/lib/prisma";
import { todayIso } from "@/lib/utils/date";
import type { ComplaintData, HandleComplaintData } from "@/lib/validations/complaint";
import { logActivity } from "@/server/services/activity-log";
import { notifyAdmins, notifyUser } from "@/server/services/notifications";
import { RuleError } from "@/server/services/rule-error";

/**
 * Alur komplain: Terkirim → Diproses → Selesai (bisa dibuka lagi oleh admin).
 * Setiap perubahan status & komentar menjadi satu baris ComplaintUpdate (riwayat di halaman detail).
 * Pemeriksaan role ada di Server Action; kepemilikan tiket & aturan status diperiksa di sini.
 */

const adminLink = (id: string) => `/admin/komplain/${id}`;
const tenantLink = (id: string) => `/portal/komplain/${id}`;

/** Potong komentar panjang untuk isi notifikasi */
const excerpt = (text: string) => (text.length > 120 ? `${text.slice(0, 117)}…` : text);

/** Nomor tiket berikutnya, urut per tahun: TKT-2026-0001, TKT-2026-0002, … */
async function nextTicketNumber(tx: Prisma.TransactionClient): Promise<string> {
  const prefix = `TKT-${todayIso().slice(0, 4)}-`;
  const last = await tx.complaint.findFirst({
    where: { ticketNumber: { startsWith: prefix } },
    orderBy: { ticketNumber: "desc" }, // urut teks aman selama nomor ≤ 4 digit per tahun
    select: { ticketNumber: true },
  });
  const n = last ? Number.parseInt(last.ticketNumber.slice(prefix.length), 10) || 0 : 0;
  return `${prefix}${String(n + 1).padStart(4, "0")}`;
}

/** Kunci tiket selama transaksi, agar dua aksi bersamaan (mis. batalkan & proses) tidak saling menimpa */
async function lockComplaint(tx: Prisma.TransactionClient, id: string, reporterId?: string) {
  await tx.$queryRaw`SELECT id FROM complaints WHERE id = ${id} FOR UPDATE`;
  const complaint = await tx.complaint.findUnique({
    where: { id },
    select: {
      id: true,
      ticketNumber: true,
      title: true,
      status: true,
      priority: true,
      assigneeId: true,
      reporterId: true,
      rating: true,
      reporter: { select: { name: true, username: true, email: true } },
    },
  });
  // Tiket orang lain diperlakukan sama dengan tidak ada
  if (!complaint || (reporterId && complaint.reporterId !== reporterId)) throw new RuleError("Komplain tidak ditemukan.");
  return complaint;
}

type Locked = Awaited<ReturnType<typeof lockComplaint>>;
const reporterName = (c: Pick<Locked, "reporter">) => c.reporter.name ?? c.reporter.username ?? c.reporter.email ?? "Penghuni";

// ----------------------------------------------------------------------------
//  Penghuni
// ----------------------------------------------------------------------------

/** Komplain baru dari penghuni; kamarnya diambil dari kontrak aktif. Semua admin mendapat notifikasi. */
export async function createComplaint(reporterId: string, data: ComplaintData, photos: StoredFile[]): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const [category, lease] = await Promise.all([
          tx.complaintCategory.findFirst({ where: { id: data.categoryId, isActive: true }, select: { name: true } }),
          tx.lease.findFirst({
            where: { tenantId: reporterId, status: "ACTIVE" },
            orderBy: { startDate: "desc" },
            select: { roomId: true, room: { select: { code: true } } },
          }),
        ]);
        if (!category) throw new RuleError("Kategori tidak tersedia lagi. Pilih yang lain.", "categoryId");

        const complaint = await tx.complaint.create({
          data: {
            ticketNumber: await nextTicketNumber(tx),
            reporterId,
            roomId: lease?.roomId ?? null,
            categoryId: data.categoryId,
            title: data.title,
            description: data.description,
            photos: { create: photos.map((p) => ({ url: p.url, storageKey: p.key })) },
            updates: { create: { authorId: reporterId, toStatus: "SUBMITTED" } },
          },
          select: { id: true, ticketNumber: true, reporter: { select: { name: true, username: true, email: true } } },
        });

        const name = reporterName(complaint);
        await logActivity(
          {
            actorId: reporterId,
            action: "CREATE",
            entityType: "Complaint",
            entityId: complaint.id,
            description: `${name} mengirim komplain ${complaint.ticketNumber}: ${data.title}`,
          },
          tx,
        );
        await notifyAdmins(
          {
            type: "COMPLAINT_SUBMITTED",
            title: `Komplain baru: ${category.name}`,
            body: `${name}${lease ? ` · Kamar ${lease.room.code}` : ""} · ${data.title}`,
            link: adminLink(complaint.id),
          },
          tx,
        );
        return complaint.id;
      });
    } catch (e) {
      if (isUniqueViolation(e) && attempt < 4) continue; // nomor tiket dipakai penghuni lain bersamaan
      throw e;
    }
  }
}

/** Tarik komplain yang belum ditanggapi admin. Mengembalikan key foto yang harus dihapus dari storage. */
export async function cancelComplaint(reporterId: string, id: string): Promise<(string | null)[]> {
  return prisma.$transaction(async (tx) => {
    const c = await lockComplaint(tx, id, reporterId);
    const answered = await tx.complaintUpdate.count({
      where: { complaintId: id, OR: [{ authorId: null }, { authorId: { not: reporterId } }] },
    });
    if (c.status !== "SUBMITTED" || answered > 0) {
      throw new RuleError("Komplain ini sudah ditanggapi pengelola, jadi tidak bisa dibatalkan.");
    }
    const photos = await tx.complaintPhoto.findMany({ where: { complaintId: id }, select: { storageKey: true } });
    await tx.complaint.delete({ where: { id } }); // foto & riwayat ikut terhapus (cascade)
    // Notifikasi ke admin ikut ditarik, agar tidak menunjuk tiket yang sudah hilang
    await tx.notification.deleteMany({ where: { link: adminLink(id) } });
    await logActivity(
      {
        actorId: reporterId,
        action: "CANCEL",
        entityType: "Complaint",
        entityId: id,
        description: `${reporterName(c)} membatalkan komplain ${c.ticketNumber}: ${c.title}`,
      },
      tx,
    );
    return photos.map((p) => p.storageKey);
  });
}

/** Penilaian penghuni setelah selesai; sekali saja per penyelesaian */
export async function rateComplaint(reporterId: string, id: string, rating: number) {
  await prisma.$transaction(async (tx) => {
    const c = await lockComplaint(tx, id, reporterId);
    if (c.status !== "RESOLVED") throw new RuleError("Komplain baru bisa dinilai setelah selesai.");
    if (c.rating !== null) throw new RuleError("Komplain ini sudah dinilai.");
    await tx.complaint.update({ where: { id }, data: { rating } });
  });
}

// ----------------------------------------------------------------------------
//  Penghuni & admin
// ----------------------------------------------------------------------------

/** Komentar tanpa mengubah status. Pihak lawan bicara mendapat notifikasi. */
export async function commentComplaint(actor: { id: string; isAdmin: boolean }, id: string, note: string) {
  await prisma.$transaction(async (tx) => {
    const c = await lockComplaint(tx, id, actor.isAdmin ? undefined : actor.id);
    if (c.status === "RESOLVED") throw new RuleError("Komplain ini sudah selesai, jadi tidak bisa dikomentari lagi.");
    await tx.complaintUpdate.create({ data: { complaintId: id, authorId: actor.id, note } });
    await tx.complaint.update({ where: { id }, data: { updatedAt: new Date() } }); // naik ke atas daftar penghuni

    if (actor.isAdmin) {
      await notifyUser(
        c.reporterId,
        { type: "COMPLAINT_COMMENT", title: `Balasan untuk ${c.ticketNumber}`, body: excerpt(note), link: tenantLink(id) },
        tx,
      );
    } else {
      await notifyAdmins(
        {
          type: "COMPLAINT_COMMENT",
          title: `Komentar baru di ${c.ticketNumber}`,
          body: `${reporterName(c)}: ${excerpt(note)}`,
          link: adminLink(id),
        },
        tx,
      );
    }
  });
}

// ----------------------------------------------------------------------------
//  Admin
// ----------------------------------------------------------------------------

/** Pindah status + catat riwayat, log, dan notifikasi penghuni */
async function changeStatus(
  tx: Prisma.TransactionClient,
  c: Locked,
  adminId: string,
  change: { to: ComplaintStatus; note: string | null; action: string; verb: string; title: string; data?: Prisma.ComplaintUncheckedUpdateInput },
) {
  await tx.complaint.update({
    where: { id: c.id },
    data: {
      ...change.data,
      status: change.to,
      updates: { create: { authorId: adminId, fromStatus: c.status, toStatus: change.to, note: change.note } },
    },
  });
  await logActivity(
    {
      actorId: adminId,
      action: change.action,
      entityType: "Complaint",
      entityId: c.id,
      description: `${change.verb} komplain ${c.ticketNumber}: ${c.title}`,
    },
    tx,
  );
  await notifyUser(
    c.reporterId,
    {
      type: "COMPLAINT_STATUS",
      title: change.title,
      body: `${c.ticketNumber} · ${c.title}${change.note ? `. ${excerpt(change.note)}` : ""}`,
      link: tenantLink(c.id),
    },
    tx,
  );
}

/** Terkirim → Diproses, atau ubah prioritas / penanggung jawab tiket yang sedang diproses. */
export async function handleComplaint(adminId: string, id: string, data: HandleComplaintData) {
  await prisma.$transaction(async (tx) => {
    const c = await lockComplaint(tx, id);
    if (c.status === "RESOLVED") throw new RuleError("Komplain ini sudah selesai. Buka lagi untuk memprosesnya.");
    if (data.assigneeId && data.assigneeId !== c.assigneeId) {
      const admin = await tx.user.findFirst({ where: { id: data.assigneeId, role: "ADMIN", isActive: true }, select: { id: true } });
      if (!admin) throw new RuleError("Admin ini tidak aktif lagi. Pilih yang lain.", "assigneeId");
    }

    const fields = { priority: data.priority, assigneeId: data.assigneeId };
    const note = data.note || null;
    if (c.status === "SUBMITTED") {
      await changeStatus(tx, c, adminId, {
        to: "IN_PROGRESS",
        note,
        action: "PROCESS",
        verb: "Memproses",
        title: "Komplain Anda sedang diproses",
        data: fields,
      });
    } else {
      await tx.complaint.update({ where: { id }, data: fields });
      await logActivity(
        {
          actorId: adminId,
          action: "UPDATE",
          entityType: "Complaint",
          entityId: id,
          description: `Mengubah penanganan komplain ${c.ticketNumber}`,
          metadata: { before: { priority: c.priority, assigneeId: c.assigneeId }, after: fields },
        },
        tx,
      );
      if (note) {
        await tx.complaintUpdate.create({ data: { complaintId: id, authorId: adminId, note } });
        await notifyUser(
          c.reporterId,
          { type: "COMPLAINT_COMMENT", title: `Balasan untuk ${c.ticketNumber}`, body: excerpt(note), link: tenantLink(id) },
          tx,
        );
      }
    }

    if (data.assigneeId && data.assigneeId !== c.assigneeId && data.assigneeId !== adminId) {
      await notifyUser(
        data.assigneeId,
        {
          type: "COMPLAINT_ASSIGNED",
          title: `Anda ditugaskan ke ${c.ticketNumber}`,
          body: c.title,
          link: adminLink(id),
        },
        tx,
      );
    }
  });
}

/** Terkirim / Diproses → Selesai. Catatan penyelesaian wajib dan terlihat oleh penghuni. */
export async function resolveComplaint(adminId: string, id: string, note: string) {
  await prisma.$transaction(async (tx) => {
    const c = await lockComplaint(tx, id);
    if (c.status === "RESOLVED") throw new RuleError("Komplain ini sudah selesai.");
    await changeStatus(tx, c, adminId, {
      to: "RESOLVED",
      note,
      action: "RESOLVE",
      verb: "Menyelesaikan",
      title: "Komplain Anda sudah selesai",
      data: { resolvedAt: new Date(), resolutionNote: note },
    });
  });
}

/** Selesai → Diproses lagi; penilaian lama dihapus agar penghuni bisa menilai hasil barunya. */
export async function reopenComplaint(adminId: string, id: string, note: string) {
  await prisma.$transaction(async (tx) => {
    const c = await lockComplaint(tx, id);
    if (c.status !== "RESOLVED") throw new RuleError("Komplain ini belum selesai.");
    await changeStatus(tx, c, adminId, {
      to: "IN_PROGRESS",
      note,
      action: "REOPEN",
      verb: "Membuka lagi",
      title: "Komplain Anda dibuka lagi",
      data: { resolvedAt: null, resolutionNote: null, rating: null },
    });
  });
}
