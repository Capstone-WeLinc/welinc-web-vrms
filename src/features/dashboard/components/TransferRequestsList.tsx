import { useRowFlash } from '../../../hooks/useRowFlash';
import { Link } from 'react-router-dom';
import { formatDateTime, formatRelativeTime } from '../../../lib/utils/format';
import type { TransferQueueItem } from '../../../lib/api/transferApi';

/** Spec 0034, AC-13: mechanics asking to hand off a ticket, each linked to it, oldest first. */
export function TransferRequestsList({ items, total, now }: { items: TransferQueueItem[]; total: number; now: number }) {
  const flash = useRowFlash(items, (request) => request.id);
  return (
    <section id="transfer-requests" aria-labelledby="transfer-heading" className="flex scroll-mt-20 flex-col gap-3">
      <div>
        <h2 id="transfer-heading" className="text-subheading font-semibold text-foreground">
          Transfer requests
        </h2>
        <p className="text-body text-muted-foreground">Mechanics asking to hand off a ticket. Open it to approve or reject.</p>
      </div>
      <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
        {items.map((request) => (
          <li
            key={request.id}
            {...flash(request.id)}
            className={`flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4 ${flash(request.id).className ?? ''}`}
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-body">
                <Link to={`/repairs/${request.repairTicketId}`} className="font-mono font-medium text-foreground underline-offset-2 hover:underline">
                  {request.repairNumber}
                </Link>
                <span className="text-muted-foreground">, {request.vehiclePlate}, from </span>
                <span>{request.requesterName}</span>
              </p>
              <p className="line-clamp-2 text-body text-muted-strong break-words">
                {request.reason}
                {request.note ? `: ${request.note}` : ''}
              </p>
            </div>
            <span className="shrink-0 text-caption text-muted-foreground" title={formatDateTime(request.createdAt)}>
              Asked {formatRelativeTime(request.createdAt, new Date(now))}
            </span>
          </li>
        ))}
      </ul>
      {total > items.length && <p className="text-caption text-muted-foreground">Showing the oldest {items.length} of {total}.</p>}
    </section>
  );
}
