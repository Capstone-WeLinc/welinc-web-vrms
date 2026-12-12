import { AlertTriangle, Clock } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { InitialsTile } from '@/components/ui/initials-tile';
import { BadgePill } from '../../../../components/shared/BadgePill';
import { PlateText } from '../../../../components/shared/PlateText';
import { dueLabel, isOverdue } from '../../../../lib/utils/due';
import { formatDateTime, formatNearDateTime, formatPeso, formatShortDate } from '../../../../lib/utils/format';
import type { RepairTicket } from '../../../../types';
import { heldFor, holdIsLate, lateLabel } from '../../lib/hold';
import { stripSystems } from '../../lib/issueRow';
import { capList, inForLabel, ticketFlags, type TicketFlag } from '../../lib/ticketTable';

const MUTED = 'text-muted-foreground';

function Empty() {
  return <span className={MUTED}>—</span>;
}

/** Plate, then make and model (design.md "Naming a ticket"). */
export function TruckName({ ticket }: { ticket: RepairTicket }) {
  return (
    <span className="flex min-w-0 items-baseline gap-2">
      <PlateText plate={ticket.vehiclePlate} />
      {ticket.vehicleModel && <span className="truncate text-body font-normal text-foreground">{ticket.vehicleModel}</span>}
    </span>
  );
}

/** The ticket ID: mono, muted, never broken mid ID. */
export function TicketId({ ticket }: { ticket: RepairTicket }) {
  return (
    <span translate="no" className={`font-mono text-caption font-normal whitespace-nowrap ${MUTED}`}>
      {ticket.repairNumber}
    </span>
  );
}

/** Desktop Truck cell: always two lines, so every row is the same height. */
export function TruckCell({ ticket }: { ticket: RepairTicket }) {
  return (
    <span className="flex flex-col gap-0.5">
      <TruckName ticket={ticket} />
      <TicketId ticket={ticket} />
    </span>
  );
}

const FLAG_PILL: Record<TicketFlag, { label: string; className: string }> = {
  // Spec 0029, AC-35
  truckRemoved: { label: 'Truck removed in VMMS', className: 'bg-error-bg text-error' },
  // Spec 0034, AC-4
  transfer: { label: 'Transfer requested', className: 'bg-highlight/25 text-highlight-foreground' },
  // Spec 0029 (child 0005), AC-29
  cameBack: { label: 'Came back', className: 'bg-error-bg text-error' },
  // Spec 0037, AC-16
  changed: { label: 'Changed', className: 'bg-info-bg text-primary' },
  // Spec 0029, AC-12
  fromVmms: { label: 'From VMMS', className: 'bg-info-bg text-primary' },
};

function flagText(flag: TicketFlag, ticket: RepairTicket) {
  if (flag === 'changed') return 'Changed since you last opened it';
  if (flag === 'fromVmms') {
    return ticket.fromVmmsSource === 'FUEL_ANOMALY' || !ticket.fromVmmsWorkOrder
      ? 'From a VMMS fuel anomaly'
      : `From VMMS work order ${ticket.fromVmmsWorkOrder}`;
  }
  return FLAG_PILL[flag].label;
}

/** Every flag on one line under the issue: at most 2 pills, then "+N" with the rest in a tooltip. */
export function FlagPills({ ticket }: { ticket: RepairTicket }) {
  const flags = ticketFlags(ticket);
  if (flags.length === 0) return null;
  const { shown, more } = capList(flags);
  return (
    <span className="flex flex-nowrap items-center gap-1 overflow-hidden">
      {shown.map((flag) => (
        <span key={flag} title={flagText(flag, ticket)} className="shrink-0">
          <BadgePill className={FLAG_PILL[flag].className}>{FLAG_PILL[flag].label}</BadgePill>
        </span>
      ))}
      {more > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              tabIndex={0}
              className="shrink-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={(e) => e.stopPropagation()}
            >
              <BadgePill className="bg-pill-neutral-bg text-muted-strong">+{more}</BadgePill>
              <span className="sr-only">: {flags.slice(2).map((flag) => flagText(flag, ticket)).join(', ')}</span>
            </span>
          </TooltipTrigger>
          <TooltipContent>{flags.slice(2).map((flag) => flagText(flag, ticket)).join(', ')}</TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}

/**
 * The issue with the flag line under it. Two lines of issue, or one line plus the flags, so a row
 * is always two lines tall like the Truck cell.
 */
export function IssueCell({ ticket }: { ticket: RepairTicket }) {
  const issue = ticket.issueDescription ? stripSystems(ticket.issueDescription) : '';
  const flagged = ticketFlags(ticket).length > 0;
  return (
    <span className="flex min-w-48 flex-col gap-1">
      {issue ? (
        <Tooltip>
          <TooltipTrigger asChild>
            {/* Two lines in the list; focusable so keyboard users can read the full issue too. */}
            <span tabIndex={0} className={`${flagged ? 'line-clamp-1' : 'line-clamp-2'} rounded-md text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring`}>
              {issue}
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">{issue}</TooltipContent>
        </Tooltip>
      ) : (
        <Empty />
      )}
      <FlagPills ticket={ticket} />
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

/** Time since the ticket opened; red once the ticket is late (the app's one late rule, `isOverdue`). */
export function InForCell({ ticket, now, prefix }: { ticket: RepairTicket; now: number; prefix?: string }) {
  const label = inForLabel(ticket, now);
  if (!label) return <Empty />;
  const late = isOverdue(ticket, now);
  return (
    <span title={`Opened ${formatDateTime(ticket.createdAt)}`} className={late ? 'font-medium whitespace-nowrap text-destructive tabular-nums' : 'whitespace-nowrap tabular-nums'}>
      {prefix}
      {label}
      {late && <span className="sr-only">, late</span>}
    </span>
  );
}

export function DueCell({ ticket, now }: { ticket: RepairTicket; now: number }) {
  const due = dueLabel(ticket, now);
  if (!due) return <Empty />;
  // Spec 0030, AC-12
  if (due.dueSoon) {
    return (
      <span className="inline-flex items-start gap-1.5 font-medium text-warning">
        <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {due.text}
      </span>
    );
  }
  if (!due.overdue) return <span>{due.text}</span>;
  return (
    <span className="inline-flex items-start gap-1.5 font-medium text-destructive">
      <AlertTriangle role="img" aria-label="Overdue" className="mt-0.5 size-4 shrink-0" />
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
    <span className="flex flex-col gap-0.5">
      <span className="flex flex-wrap items-center gap-1">
        <span className="text-foreground">{hold.reasonName}</span>
        {hold.decision === 'PENDING' && <BadgePill className="bg-highlight/25 text-highlight-foreground">To confirm</BadgePill>}
      </span>
      <span className={`text-caption ${MUTED}`}>{heldFor(hold.startedAt, now)} on hold</span>
    </span>
  );
}

/** Spec 0049, AC-20: the expected date, and the late tag past it. */
export function BackByCell({ ticket, now }: { ticket: RepairTicket; now: number }) {
  const hold = rowHold(ticket);
  if (!hold) return <Empty />;
  const late = hold.late || holdIsLate(hold, now);
  return (
    <span className="flex flex-col gap-0.5">
      <span className={late ? 'font-medium text-destructive' : undefined}>{formatNearDateTime(hold.expectedAt, new Date(now))}</span>
      {late && (
        <span>
          <BadgePill className="bg-destructive/10 text-destructive">{lateLabel(hold.reasonCode)}</BadgePill>
        </span>
      )}
    </span>
  );
}

/** Who last sent the ticket for sign off; null unless FOR_VERIFICATION or unknown. */
export function SentByCell({ ticket, prefix }: { ticket: RepairTicket; prefix?: string }) {
  const name = ticket.sentForSignOffByName?.trim();
  if (!name) return <Empty />;
  return (
    <span>
      {prefix}
      {name}
    </span>
  );
}

/** How long a ticket has waited for sign off: since its last status change. */
export function WaitingSinceCell({ ticket, now }: { ticket: RepairTicket; now: number }) {
  if (ticket.status !== 'FOR_VERIFICATION' || !ticket.statusChangedAt) return <Empty />;
  return (
    <span className="flex flex-col gap-0.5">
      <span className="whitespace-nowrap tabular-nums">{formatShortDate(ticket.statusChangedAt, new Date(now))}</span>
      <span className={`text-caption ${MUTED}`}>{heldFor(ticket.statusChangedAt, now)}</span>
    </span>
  );
}

export function ShopCell({ ticket }: { ticket: RepairTicket }) {
  return ticket.outsideShopName ? <span>{ticket.outsideShopName}</span> : <Empty />;
}

/** Spec 0038: the open outside shop job's authorized amount; null without ticket.costs.view or no amount. */
export function QuoteCell({ ticket, prefix }: { ticket: RepairTicket; prefix?: string }) {
  if (typeof ticket.outsideQuote !== 'number' || !Number.isFinite(ticket.outsideQuote)) return <Empty />;
  return (
    <span className={prefix ? 'whitespace-nowrap tabular-nums' : 'font-mono text-small whitespace-nowrap tabular-nums'}>
      {prefix}
      {formatPeso(ticket.outsideQuote)}
    </span>
  );
}
