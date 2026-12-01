import { Link } from 'react-router-dom';
import { useRowFlash } from '../../../hooks/useRowFlash';
import { formatDateTime, formatRelativeTime } from '../../../lib/utils/format';
import type { RepairTicket } from '../../../types';

/** Spec 0038, 0004 AC-47: outside shop costs waiting for this person's approval, oldest first. */
export function WaitingApprovalList({ tickets, now }: { tickets: RepairTicket[]; now: number }) {
  const flash = useRowFlash(tickets, (ticket) => ticket.id);
  return (
    <section id="waiting-approval" aria-labelledby="waiting-approval-heading" className="flex scroll-mt-20 flex-col gap-3">
      <div>
        <h2 id="waiting-approval-heading" className="text-subheading font-semibold text-foreground">
          Waiting for your approval
        </h2>
        <p className="text-body text-muted-foreground">Outside shop costs above the approval rules. Open one to approve or return it.</p>
      </div>
      <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
        {tickets.map((ticket) => (
          <li
            key={ticket.id}
            {...flash(ticket.id)}
            className={`flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4 ${flash(ticket.id).className ?? ''}`}
          >
            <p className="min-w-0 text-body">
              <Link to={`/repairs/${ticket.id}`} className="font-mono font-medium text-foreground underline-offset-2 hover:underline">
                {ticket.repairNumber}
              </Link>
              <span className="text-muted-foreground">, {ticket.vehiclePlate}</span>
              {ticket.outsideShopName && <span className="text-muted-foreground">, back from {ticket.outsideShopName}</span>}
            </p>
            <span className="shrink-0 text-caption text-muted-foreground" title={formatDateTime(ticket.statusChangedAt)}>
              Sent for approval {formatRelativeTime(ticket.statusChangedAt, new Date(now))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
