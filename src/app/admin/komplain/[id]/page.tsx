import Link from "next/link";
import { notFound } from "next/navigation";
import { ComplaintDetailActions } from "@/components/admin/ComplaintDetailActions";
import { ComplaintCommentForm } from "@/components/shared/ComplaintCommentForm";
import { ComplaintPhotos } from "@/components/shared/ComplaintPhotos";
import { ComplaintTimeline } from "@/components/shared/ComplaintTimeline";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/utils/format";
import { getAdminOptions, getComplaintDetail } from "@/server/queries/complaints";

export const metadata = { title: "Detail Komplain" };

const dateTime = (iso: string) =>
  formatDate(iso, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function ComplaintDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [c, admins] = await Promise.all([getComplaintDetail(id), getAdminOptions()]);
  if (!c) notFound();

  const ticket = {
    id: c.id,
    ticketNumber: c.ticketNumber,
    title: c.title,
    status: c.status,
    priority: c.priority,
    assigneeId: c.assigneeId,
  };

  return (
    <>
      <PageHeader
        title={c.title}
        subtitle={`${c.ticketNumber} · ${c.category}`}
        actions={<ComplaintDetailActions ticket={ticket} admins={admins} />}
      />

      <div className="grid">
        <div className="col-12 lg:col-5 flex flex-column gap-3">
          <section className="app-card detail-card">
            <h2 className="detail-card__title">
              Informasi Tiket
              <StatusBadge kind="complaint" value={c.status} />
            </h2>
            <dl className="detail-list">
              <dt>Penghuni</dt>
              <dd>
                <Link href={`/admin/penghuni/${c.reporter.id}`} className="no-underline">
                  {c.reporter.name}
                </Link>
                {c.reporter.phone && <span className="block text-sm text-500 font-normal">{c.reporter.phone}</span>}
              </dd>
              <dt>Kamar</dt>
              <dd>{c.room?.code ?? <span className="text-400 font-normal">—</span>}</dd>
              <dt>Prioritas</dt>
              <dd>
                <StatusBadge kind="complaintPriority" value={c.priority} />
              </dd>
              <dt>Ditangani Oleh</dt>
              <dd>{c.assigneeName ?? <span className="text-400 font-normal">Belum ditentukan</span>}</dd>
              <dt>Dikirim</dt>
              <dd>{dateTime(c.createdAt)}</dd>
              {c.resolvedAt && (
                <>
                  <dt>Selesai</dt>
                  <dd>{dateTime(c.resolvedAt)}</dd>
                  <dt>Penilaian</dt>
                  <dd>{c.rating ? `${c.rating} dari 5 bintang` : <span className="text-400 font-normal">Belum dinilai</span>}</dd>
                </>
              )}
            </dl>
          </section>

          <section className="app-card detail-card">
            <h2 className="detail-card__title">Penjelasan</h2>
            <p className="m-0 white-space-pre-line line-height-3 ticket-text">{c.description}</p>
            <ComplaintPhotos photos={c.photos} />
          </section>
        </div>

        <section className="col-12 lg:col-7">
          <div className="app-card detail-card h-full">
            <h2 className="detail-card__title">Riwayat</h2>
            <ComplaintTimeline events={c.events} />
            {c.status !== "RESOLVED" && (
              <ComplaintCommentForm complaintId={c.id} hint="Terlihat oleh penghuni, tanpa mengubah status tiket." />
            )}
          </div>
        </section>
      </div>
    </>
  );
}
