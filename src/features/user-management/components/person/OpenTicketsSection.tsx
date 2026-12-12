import { useId, useState } from 'react';
import { ExternalLink, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { PlateText } from '../../../../components/shared/PlateText';
import { StatusBadge } from '../../../../components/shared/StatusBadge';
import type { MechanicOpenTicket } from '../../../../lib/api/vrmsConfigApi';
import type { OpenTicketsState } from '../../hooks/useOpenTickets';
import { elsewhereText } from '../../lib/openWorkCopy';
import { dueState, moreElsewhereText, TICKETS_SHOWN, withText, workLine } from '../../lib/ticketRows';

interface OpenTicketsSectionProps {
  state: OpenTicketsState;
  onRetry: () => void;
  canAssign: boolean;
  /** Who the empty state talks about. */
  empty: { kind: 'free'; homeGarage: string | null } | { kind: 'inactive' } | { kind: 'other' };
  /** Saving a move or an unassign for this ticket. */
  busyId: string | null;
  onReassign: (ticket: MechanicOpenTicket) => void;
  onUnassign: (ticket: MechanicOpenTicket) => void;
  /** Absent when Reassign all doesn't apply (W3: 2 or more tickets and ticket.assign). */
  onReassignAll?: () => void;
  /** Lets the dialog put focus back on the heading after a change. */
  headingRef?: React.Ref<HTMLHeadingElement>;
}

const ticketHref = (id: string) => `/repairs/${id}`;

function TicketRow({ ticket, mechanicId, canAssign, busy, onReassign, onUnassign }: {
  ticket: MechanicOpenTicket;
  mechanicId: string | null;
  canAssign: boolean;
  busy: boolean;
  onReassign: () => void;
  onUnassign: () => void;
}) {
  const line = workLine(ticket);
  const due = dueState(ticket);
  const coworkers = withText(ticket, mechanicId);
  const meta = (
    <>
      {line && <PlateText plate={ticket.plateNumber} />}
      {ticket.vehicleModel && <span> · {ticket.vehicleModel}</span>}
      <span className="whitespace-nowrap"> · {ticket.repairNumber}</span>
      {coworkers && <span> · {coworkers}</span>}
    </>
  );
  return (
    <li className={cn('relative flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a:focus-visible]:ring-inset', busy && 'opacity-60')}>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* Stretched link: the whole row opens the ticket in a new tab, the menu sits above it */}
        <a
          href={ticketHref(ticket.id)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-w-0 items-baseline gap-2 text-body font-semibold text-foreground outline-none after:absolute after:inset-0"
        >
          {line ? (
            <>
              <span className="truncate" title={line.work}>
                {line.work}
              </span>
              {line.more > 0 && <span className="shrink-0 text-small font-medium text-muted-foreground">+{line.more} more</span>}
            </>
          ) : (
            <PlateText plate={ticket.plateNumber} className="text-body" />
          )}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <span className="truncate text-small text-muted-foreground">{meta}</span>
      </div>
      <div className="w-32 shrink-0 max-sm:hidden">
        <StatusBadge status={ticket.repairStatus} />
      </div>
      <div className="w-24 shrink-0 text-right text-small tabular-nums">
        {due.kind === 'none' ? (
          <span className="text-muted-foreground">No due date</span>
        ) : (
          <span className="flex flex-col">
            <span className={cn('text-caption', due.kind === 'overdue' ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
              {due.kind === 'overdue' ? 'Overdue' : 'Due'}
            </span>
            <span className={cn('font-medium', due.kind === 'overdue' ? 'text-destructive' : 'text-foreground')}>{due.date}</span>
          </span>
        )}
      </div>
      {/* Without Reassign and Unassign the menu would only repeat the row's own link, so no ⋮; the space
          stays so the due dates line up */}
      {canAssign ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="relative shrink-0 max-md:size-11" aria-label={`Actions for ${ticket.repairNumber}`} disabled={busy}>
              <MoreHorizontal aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onReassign}>Reassign…</DropdownMenuItem>
            <DropdownMenuItem onSelect={onUnassign}>Unassign</DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={ticketHref(ticket.id)} target="_blank" rel="noopener noreferrer">
                Open ticket
                <ExternalLink aria-hidden="true" className="ml-auto" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span aria-hidden="true" className="size-10 shrink-0 max-md:size-11" />
      )}
    </li>
  );
}

function EmptyLine({ empty }: { empty: OpenTicketsSectionProps['empty'] }) {
  if (empty.kind === 'inactive') return <p className="text-body text-muted-foreground">Nothing was left on them.</p>;
  if (empty.kind === 'free')
    return (
      <p className="flex flex-col gap-0.5 text-body">
        <span className="font-medium text-foreground">No open tickets. Free for the next one.</span>
        <span className="text-small text-muted-foreground">
          {empty.homeGarage ? `New ${empty.homeGarage} tickets list them first.` : 'Set a garage so pickers list them first.'}
        </span>
      </p>
    );
  return <p className="text-body text-muted-foreground">No open tickets.</p>;
}

/**
 * Spec 0050, AC-14 to AC-17 and AC-24: the person's open tickets the viewer can read, overdue first
 * (the server's order), the work leading each row. The first 5 show, then "Show all N".
 */
export function OpenTicketsSection({ state, onRetry, canAssign, empty, busyId, onReassign, onUnassign, onReassignAll, headingRef }: OpenTicketsSectionProps) {
  const [showAll, setShowAll] = useState(false);
  const listId = useId();
  const tickets = state.status === 'ready' ? state.data.tickets : [];
  const elsewhere = state.status === 'ready' ? (state.data.elsewhere ?? 0) : 0;
  const shown = showAll ? tickets : tickets.slice(0, TICKETS_SHOWN);

  return (
    <section aria-labelledby={`${listId}-h`} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 id={`${listId}-h`} ref={headingRef} tabIndex={-1} className="rounded-sm text-body font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Open tickets
          {state.status === 'ready' && <span className="ml-2 font-medium text-muted-foreground tabular-nums">{tickets.length}</span>}
        </h3>
        {onReassignAll && (
          <Button type="button" variant="link" size="sm" className="max-md:min-h-11" onClick={onReassignAll}>
            Reassign all…
          </Button>
        )}
      </div>

      {state.status === 'loading' && (
        <ul aria-busy="true" aria-label="Loading their tickets" className="flex flex-col divide-y divide-divider rounded-xl border">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-3">
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3.5 w-3/4" />
              </div>
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-8 w-16" />
            </li>
          ))}
        </ul>
      )}

      {state.status === 'error' && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-body">
          <span className="text-foreground">Couldn’t load their tickets.</span>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}

      {state.status === 'ready' && tickets.length === 0 && elsewhere === 0 && <EmptyLine empty={empty} />}

      {tickets.length > 0 && (
        <ul id={listId} className="flex flex-col divide-y divide-divider rounded-xl border">
          {shown.map((ticket) => (
            <TicketRow
              key={ticket.id}
              ticket={ticket}
              mechanicId={state.status === 'ready' ? state.data.mechanicId : null}
              canAssign={canAssign && state.status === 'ready' && state.data.mechanicId !== null}
              busy={busyId === ticket.id}
              onReassign={() => onReassign(ticket)}
              onUnassign={() => onUnassign(ticket)}
            />
          ))}
        </ul>
      )}

      {tickets.length > TICKETS_SHOWN && (
        <Button type="button" variant="link" size="sm" className="self-start px-0 max-md:min-h-11" aria-expanded={showAll} aria-controls={listId} onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : `Show all ${tickets.length}`}
        </Button>
      )}

      {elsewhere > 0 && <p className="text-small text-muted-foreground">{tickets.length ? moreElsewhereText(elsewhere) : elsewhereText(elsewhere)}</p>}
    </section>
  );
}
