import { COMPLAINT_STATUS } from "@/constants/status";
import { formatDate } from "@/lib/utils/format";
import type { ComplaintEvent } from "@/server/queries/complaints";

const dateTime = (iso: string) =>
  formatDate(iso, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Riwayat tiket: perubahan status & komentar, terlama di atas. Dipakai di detail admin dan portal. */
export function ComplaintTimeline({ events }: { events: ComplaintEvent[] }) {
  return (
    <ol className="ticket-timeline">
      {events.map((e) => (
        <li key={e.id} className={e.toStatus ? `is-${e.toStatus.toLowerCase().replace("_", "-")}` : undefined}>
          <span className="ticket-timeline__title">
            {e.toStatus ? COMPLAINT_STATUS[e.toStatus].label : e.author}
          </span>
          <span className="ticket-timeline__meta">
            {e.toStatus && `${e.author} · `}
            {dateTime(e.createdAt)}
          </span>
          {e.note && <p className={`ticket-timeline__note${e.byStaff ? " is-staff" : ""}`}>{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}
