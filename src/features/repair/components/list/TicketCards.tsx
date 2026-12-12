import type { ComponentProps } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Calendar, ChevronRight, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useFlashPhase } from '@/hooks/useFlashPhase';
import { cn } from '@/lib/utils';
import { EmptyState } from '../../../../components/shared/EmptyState';
import { PlateText } from '../../../../components/shared/PlateText';
import { PriorityBadge } from '../../../../components/shared/PriorityBadge';
import { StatusBadge } from '../../../../components/shared/StatusBadge';
import { Pagination } from '../../../../components/shared/data-table/Pagination';
import type { RepairTicket } from '../../../../types';
import { dueGroups, duePhrase, type DuePhrase } from '../../lib/ticketCards';
import { issueHeadline } from '../../lib/ticketTable';
import { MechanicNameCell } from './TicketCells';

interface TicketCardsProps {
  state: 'loading' | 'ready';
  rows: RepairTicket[];
  /** When the rows were fetched; the due words are measured against it. */
  now: number;
  /** Late, Today and Later headings; off when the list is in another order than by due date. */
  grouped: boolean;
  /** Office roles see who has the ticket; a mechanic's list is all their own. */
  showMechanic: boolean;
  /** Where the ticket's back link returns to. */
  from: string;
  flashIds?: ReadonlySet<string>;
  empty: ComponentProps<typeof EmptyState>;
  pagination: ComponentProps<typeof Pagination>;
}

const DUE = {
  late: { icon: AlertTriangle, className: 'text-destructive' },
  today: { icon: Clock, className: 'text-warning' },
  plain: { icon: Calendar, className: 'text-foreground' },
} satisfies Record<DuePhrase['tone'], unknown>;

const CARD = 'flex min-h-26 items-center gap-3 rounded-xl border bg-card p-4';

/**
 * The repair list on a phone (list board r2, phone B): one big card per ticket with the issue, the
 * truck, and the due time in words beside the status. The whole card opens the ticket.
 */
export function TicketCards({ state, rows, now, grouped, showMechanic, from, flashIds, empty, pagination }: TicketCardsProps) {
  const phase = useFlashPhase(flashIds?.size ? flashIds : null);

  if (state === 'loading') {
    return (
      <ul aria-label="Repair tickets" aria-busy="true" className="flex flex-col gap-2.5">
        {Array.from({ length: 4 }, (_, index) => (
          <li key={index} className={CARD}>
            <span className="flex flex-1 flex-col gap-3">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-2/3" />
            </span>
          </li>
        ))}
      </ul>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border bg-card">
        <EmptyState {...empty} />
      </div>
    );
  }

  const cards = (list: RepairTicket[], label: string) => (
    <ul aria-label={label} className="flex flex-col gap-2.5">
      {list.map((row) => (
        <TicketCard key={row.id} ticket={row} now={now} showMechanic={showMechanic} from={from} flash={flashIds?.has(row.id) ? phase : null} />
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-4">
      {grouped
        ? dueGroups(rows, now).map((group) => (
            <section key={group.key} className="flex flex-col gap-2">
              <h2 className={cn('flex justify-between px-0.5 text-group', group.key === 'late' ? 'text-destructive' : 'text-foreground')}>
                {group.label}
                <span className="font-medium text-muted-foreground tabular-nums">
                  {group.rows.length}
                  <span className="sr-only"> {group.rows.length === 1 ? 'ticket' : 'tickets'}</span>
                </span>
              </h2>
              {cards(group.rows, group.label)}
            </section>
          ))
        : cards(rows, 'Repair tickets')}
      {pagination.total > pagination.pageSize && (
        <div className="overflow-hidden rounded-xl border bg-card *:border-t-0">
          <Pagination {...pagination} />
        </div>
      )}
    </div>
  );
}

interface TicketCardProps {
  ticket: RepairTicket;
  now: number;
  showMechanic: boolean;
  from: string;
  flash: ReturnType<typeof useFlashPhase>;
}

function TicketCard({ ticket, now, showMechanic, from, flash }: TicketCardProps) {
  const issue = issueHeadline(ticket.issueDescription);
  const due = duePhrase(ticket, now);
  const { icon: Icon, className } = DUE[due.tone];
  return (
    <li data-flash={flash ?? undefined} className={cn('rounded-xl', flash && 'live-flash')}>
      <Link
        to={`/repairs/${ticket.id}`}
        state={{ from }}
        className={cn(
          CARD,
          'outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted/50',
          flash && 'bg-transparent',
          due.tone === 'late' && 'border-l-4 border-l-destructive pl-3.25',
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          {/* Office roles only: a mechanic's card keeps to the issue, the truck and the due time */}
          {showMechanic && ticket.priority === 'CRITICAL' && (
            <span className="self-start">
              <PriorityBadge priority="CRITICAL" />
            </span>
          )}
          <span className="line-clamp-2 text-card-title text-foreground">
            {issue?.text ?? 'No issue written'}
            {!!issue?.more && <span className="font-normal text-muted-foreground"> +{issue.more} more</span>}
          </span>
          <span className="flex min-w-0 items-baseline gap-2 text-card-body text-muted-strong">
            <PlateText plate={ticket.vehiclePlate} className="text-card-body" />
            {ticket.vehicleModel && <span className="truncate">{ticket.vehicleModel}</span>}
          </span>
          <span className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5 text-card-body">
            <span className={cn('inline-flex items-center gap-1.5 font-semibold whitespace-nowrap tabular-nums', className)}>
              <Icon aria-hidden="true" className="size-4.5 shrink-0" />
              {due.text}
            </span>
            {!showMechanic && <StatusBadge status={ticket.status} />}
          </span>
          {showMechanic && (
            <span className="flex min-w-0 items-center justify-between gap-2.5 text-card-body text-muted-strong">
              <MechanicNameCell ticket={ticket} />
              <StatusBadge status={ticket.status} />
            </span>
          )}
        </span>
        <ChevronRight aria-hidden="true" className="size-5.5 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
