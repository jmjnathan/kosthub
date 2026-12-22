import { notFound } from "next/navigation";
import { CancelComplaintButton } from "@/components/portal/CancelComplaintButton";
import { ComplaintRating } from "@/components/portal/ComplaintRating";
import { PortalBackLink } from "@/components/portal/PortalBackLink";
import { ComplaintCommentForm } from "@/components/shared/ComplaintCommentForm";
import { ComplaintPhotos } from "@/components/shared/ComplaintPhotos";
import { ComplaintTimeline } from "@/components/shared/ComplaintTimeline";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { requireRole } from "@/lib/auth-guard";
import { formatDate } from "@/lib/utils/format";
import { getTenantComplaintDetail } from "@/server/queries/complaints";

export const metadata = { title: "Detail Komplain" };

export default async function TenantComplaintPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("TENANT");
  const { id } = await params;
  const c = await getTenantComplaintDetail(user.id, id);
  if (!c) notFound();

  return (
    <>
      <PortalBackLink href="/portal/komplain" label="Komplain Saya" />
      <PageHeader
        title={c.title}
        subtitle={`${c.ticketNumber} · ${c.category}${c.roomCode ? ` · Kamar ${c.roomCode}` : ""}`}
        actions={c.cancellable ? <CancelComplaintButton complaintId={c.id} ticketNumber={c.ticketNumber} /> : undefined}
      />

      <div className="grid">
        <div className="col-12 lg:col-5 flex flex-column gap-3">
          <section className="app-card detail-card">
            <h2 className="detail-card__title">
              Penjelasan
              <StatusBadge kind="complaint" value={c.status} />
            </h2>
            <p className="m-0 white-space-pre-line line-height-3 ticket-text">{c.description}</p>
            <ComplaintPhotos photos={c.photos} />
            <span className="block text-sm text-500 mt-3">Dikirim {formatDate(c.createdAt, { dateStyle: "long" })}</span>
          </section>

          {c.status === "RESOLVED" && (
            <section className="app-card detail-card">
              <h2 className="detail-card__title">{c.rating ? "Penilaian Anda" : "Bagaimana penanganannya?"}</h2>
              <ComplaintRating key={c.rating ?? "new"} complaintId={c.id} rating={c.rating} />
            </section>
          )}
        </div>

        <section className="col-12 lg:col-7">
          <div className="app-card detail-card h-full">
            <h2 className="detail-card__title">Riwayat</h2>
            <ComplaintTimeline events={c.events} />
            {c.status !== "RESOLVED" && (
              <ComplaintCommentForm complaintId={c.id} hint="Pengelola mendapat notifikasi setiap komentar baru." />
            )}
          </div>
        </section>
      </div>
    </>
  );
}
