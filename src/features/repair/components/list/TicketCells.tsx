import { AlertTriangle, Clock } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { InitialsTile } from '@/components/ui/initials-tile';
import { cn } from '@/lib/utils';
import { BadgePill } from '../../../../components/shared/BadgePill';
import { PlateText } from '../../../../components/shared/PlateText';
import { PriorityBadge } from '../../../../components/shared/PriorityBadge';
import { PRIORITY_MAP } from '../../../../components/shared/priorityStyles';
import { mechanicProblem } from '../../../../lib/mechanicProblem';
import { formatNearDateTime, formatPeso, formatShortDate } from '../../../../lib/utils/format';
import type { RepairTicket } from '../../../../types';
import { heldFor, holdIsLate, lateLabel } from '../../lib/hold';
import { capList, issueHeadline, rowDue, ticketFlags, type RowDue, type TicketFlag } from '../../lib/ticketTable';

const MUTED = 'text-muted-foreground';

function Empty() {
  return <span className={MUTED}>—</span>;
}

/** Plate, then make and model on one line (design.md "Naming a ticket"). */
export function TruckCell({ ticket }: { ticket: RepairTicket }) {
  return (
    <span title={ticket.vehicleModel ?? undefined} className="flex w-44 min-w-0 items-baseline gap-2">
      <PlateText plate={ticket.vehiclePlate} />
      {ticket.vehicleModel && <span className={`truncate text-small ${MUTED}`}>{ticket.vehicleModel}</span>}
    </span>
  );
}

function flagText(flag: TicketFlag, ticket: RepairTicket) {
  switch (flag) {
    // Spec 0029, AC-35
    case 'truckRemoved':
      return 'Truck removed in VMMS';
    // Spec 0034, AC-4
    case 'transfer':
      return 'Transfer requested';
    // Spec 0029 (child 0005), AC-29
    case 'cameBack':
      return 'Came back';
    // Spec 0037, AC-16
    case 'changed':
      return 'Changed since you last opened it';
    // Spec 0029, AC-12
    case 'fromVmms':
      return ticket.fromVmmsSource === 'FUEL_ANOMALY' || !ticket.fromVmmsWorkOrder
        ? 'From a VMMS fuel anomaly'
        : `From VMMS work order ${ticket.fromVmmsWorkOrder}`;
  }
}

const BAD_FLAGS: TicketFlag[] = ['truckRemoved', 'cameBack'];

/**
 * The issue on one line (list board r2): a navy dot when the ticket changed since the viewer last
 * opened it, the root cause, then the flags as short text. The whole text and every flag are in the
 * tooltip.
 */
export function IssueCell({ ticket }: { ticket: RepairTicket }) {
  const issue = issueHeadline(ticket.issueDescription);
  const flags = ticketFlags(ticket);
  const changed = flags.includes('changed');
  const words = flags.filter((flag) => flag !== 'changed');
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span
        aria-hidden="true"
        title={changed ? flagText('changed', ticket) : undefined}
        className={cn('size-1.75 shrink-0 rounded-full', changed && 'bg-primary')}
      />
      {changed && <span className="sr-only">{flagText('changed', ticket)}.</span>}
      {issue ? (
        <Tooltip>
          <TooltipTrigger asChild>
            {/* Focusable so keyboard users can read the full issue too. */}
            <span tabIndex={0} className="min-w-0 truncate rounded-md font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {issue.text}
              {issue.more > 0 && <span className={`font-normal ${MUTED}`}> +{issue.more} more</span>}
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">{issue.full}</TooltipContent>
        </Tooltip>
      ) : (
        <Empty />
      )}
      {words.length > 0 && (
        <span title={words.map((flag) => flagText(flag, ticket)).join(', ')} className="max-w-3/5 shrink-0 truncate text-small text-muted-strong">
          {words.map((flag, index) => (
            <span key={flag}>
              {index > 0 && ', '}
              <span className={BAD_FLAGS.includes(flag) ? 'font-medium text-destructive' : undefined}>
                {flag === 'fromVmms' ? 'From VMMS' : flagText(flag, ticket)}
              </span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** Priority as words: only Critical is a pill, so it never reads as a status (list board r2). */
export function PriorityCell({ ticket }: { ticket: Pick<RepairTicket, 'priority'> }) {
  if (!ticket.priority) return <Empty />;
  if (ticket.priority === 'CRITICAL') return <PriorityBadge priority="CRITICAL" />;
  const label = PRIORITY_MAP[ticket.priority]?.label ?? ticket.priority;
  return <span className={ticket.priority === 'HIGH' ? 'font-semibold text-foreground' : MUTED}>{label}</span>;
}

/**
 * The first mechanic's name, "+1" for the rest, every name in the tooltip. A staffing problem shows
 * in words here: "No mechanic" in place of the name, or a mark beside an inactive one.
 */
export function MechanicNameCell({ ticket }: { ticket: RepairTicket }) {
  const names = (ticket.mechanics ?? []).map((m) => m.name);
  const problem = mechanicProblem(ticket);
  if (names.length === 0) {
    return <span className={cn('whitespace-nowrap', problem ? 'font-medium text-warning' : MUTED)}>{problem ?? 'Unassigned'}</span>;
  }
  const all = names.join(', ');
  return (
    <span title={problem ? `${all}. ${problem}` : all} className="flex max-w-40 items-center gap-1.5 whitespace-nowrap">
      {problem && <AlertTriangle role="img" aria-label={problem} className="size-4 shrink-0 text-warning" />}
      <span className="truncate">{names[0]}</span>
      {names.length > 1 && (
        <>
          <span aria-hidden="true" className={`shrink-0 tabular-nums ${MUTED}`}>
            +{names.length - 1}
          </span>
          <span className="sr-only">, {names.slice(1).join(', ')}</span>
        </>
      )}
    </span>
  );
}

/** Initials, at most 2 then "+N", with every full name in the tooltip. One mechanic shows the name too. */
export function MechanicCell({ ticket }: { ticket: Pick<RepairTicket, 'mechanics'> }) {
  const names = (ticket.mechanics ?? []).map((m) => m.name);
  if (names.length === 0) return <span className={MUTED}>Unassigned</span>;
  if (names.length === 1) {
    return (
      <span className="flex min-w-0 items-center gap-2">
        <InitialsTile name={names[0]!} />
        <span className="truncate">{names[0]}</span>
      </span>
    );
  }
  const { shown, more } = capList(names);
  const all = names.join(', ');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex -space-x-1.5">
            {shown.map((name, index) => (
              <InitialsTile key={`${name}-${index}`} name={name} className="ring-2 ring-card" />
            ))}
            {more > 0 && (
              <span aria-hidden="true" className="inline-flex size-7 items-center justify-center rounded-full bg-pill-neutral-bg text-caption font-semibold text-muted-strong ring-2 ring-card tabular-nums">
                +{more}
              </span>
            )}
          </span>
          <span className="sr-only">{all}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{all}</TooltipContent>
    </Tooltip>
  );
}

const DUE_TONE: Record<RowDue['tone'], string> = { late: 'font-medium text-destructive', soon: 'font-medium text-warning', plain: '' };

/** One line; late and soon carry an icon, so neither rests on color alone (spec 0030, AC-12). */
export function DueCell({ ticket, now }: { ticket: RepairTicket; now: number }) {
  const due = rowDue(ticket, now);
  if (!due) return <Empty />;
  return (
    <span className={cn('flex items-center gap-1.5 whitespace-nowrap tabular-nums', DUE_TONE[due.tone])}>
      {due.tone === 'late' && <AlertTriangle role="img" aria-label="Late" className="size-4 shrink-0" />}
      {due.tone === 'soon' && <Clock role="img" aria-label="Due soon" className="size-4 shrink-0" />}
      {due.text}
    </span>
  );
}

function rowHold(ticket: RepairTicket) {
  return ticket.status === 'ON_HOLD' ? (ticket.hold ?? null) : null;
}

/** Spec 0049, AC-20: the reason and time on hold, with "To confirm" while nobody decided. */
export function HoldReasonCell({ ticket, now }: { ticket: RepairTicket; now: number }) {
  const hold = rowHold(ticket);
  if (!hold) return <Empty />;
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span title={`${hold.reasonName}, ${heldFor(hold.startedAt, now)} on hold`} className="max-w-44 truncate text-foreground">
        {hold.reasonName}
      </span>
      {hold.decision === 'PENDING' && <BadgePill className="bg-highlight/25 text-highlight-foreground">To confirm</BadgePill>}
    </span>
  );
}

/** Spec 0049, AC-20: the expected date, and the late tag past it. */
export function BackByCell({ ticket, now }: { ticket: RepairTicket; now: number }) {
  const hold = rowHold(ticket);
  if (!hold) return <Empty />;
  const late = hold.late || holdIsLate(hold, now);
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span className={late ? 'font-medium text-destructive' : undefined}>{formatNearDateTime(hold.expectedAt, new Date(now))}</span>
      {late && <BadgePill className="bg-destructive/10 text-destructive">{lateLabel(hold.reasonCode)}</BadgePill>}
    </span>
  );
}

/** Who last sent the ticket for sign off; null unless FOR_VERIFICATION or unknown. */
export function SentByCell({ ticket }: { ticket: RepairTicket }) {
  const name = ticket.sentForSignOffByName?.trim();
  if (!name) return <Empty />;
  return (
    <span title={name} className="block max-w-40 truncate">
      {name}
    </span>
  );
}

/** How long a ticket has waited for sign off: since its last status change. */
export function WaitingSinceCell({ ticket, now }: { ticket: RepairTicket; now: number }) {
  if (ticket.status !== 'FOR_VERIFICATION' || !ticket.statusChangedAt) return <Empty />;
  return (
    <span className="flex items-baseline gap-2 whitespace-nowrap">
      <span className="tabular-nums">{formatShortDate(ticket.statusChangedAt, new Date(now))}</span>
      <span className={`text-small ${MUTED}`}>{heldFor(ticket.statusChangedAt, now)}</span>
    </span>
  );
}

export function ShopCell({ ticket }: { ticket: RepairTicket }) {
  return ticket.outsideShopName ? <span title={ticket.outsideShopName} className="block max-w-44 truncate">{ticket.outsideShopName}</span> : <Empty />;
}

/** Spec 0038: the open outside shop job's authorized amount; null without ticket.costs.view or no amount. */
export function QuoteCell({ ticket }: { ticket: RepairTicket }) {
  if (typeof ticket.outsideQuote !== 'number' || !Number.isFinite(ticket.outsideQuote)) return <Empty />;
  return (
    <span className="font-mono text-small whitespace-nowrap tabular-nums">{formatPeso(ticket.outsideQuote)}</span>
  );
}
