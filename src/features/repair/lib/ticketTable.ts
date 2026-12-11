import type { RepairTicket } from '../../../types';
import { isOpen, toTime } from '../../../lib/utils/due';
import type { RepairView } from './repairViews';

// Pure rules for the ticket table (ticket table proposal, items 1, 2, 4 and 5).

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * How long the truck has been in, in one unit: `45 min`, `5 h`, `3 d`. A finished ticket stops
 * at its close. Measured against `now` (the last fetch), so the cell only changes with new data.
 */
export function inForLabel(ticket: Pick<RepairTicket, 'createdAt' | 'status' | 'closedAt'>, now: number): string | null {
  const opened = toTime(ticket.createdAt);
  if (opened === null) return null;
  const end = !isOpen(ticket) ? (toTime(ticket.closedAt) ?? now) : now;
  const span = Math.max(0, end - opened);
  if (span < HOUR_MS) return `${Math.floor(span / MINUTE_MS)} min`;
  if (span < DAY_MS) return `${Math.floor(span / HOUR_MS)} h`;
  return `${Math.floor(span / DAY_MS)} d`;
}

export type TicketFlag = 'changed' | 'fromVmms' | 'transfer' | 'truckRemoved' | 'cameBack';

type FlagTicket = Pick<
  RepairTicket,
  'changedSinceSeen' | 'fromVmmsWorkOrder' | 'fromVmmsSource' | 'transferPending' | 'truckRemoved' | 'isRepeatRepair'
>;

/** Every flag on the row, most urgent first, so the cap drops the quiet ones. */
export function ticketFlags(ticket: FlagTicket): TicketFlag[] {
  const flags: TicketFlag[] = [];
  if (ticket.truckRemoved) flags.push('truckRemoved');
  if (ticket.transferPending) flags.push('transfer');
  if (ticket.isRepeatRepair) flags.push('cameBack');
  if (ticket.changedSinceSeen) flags.push('changed');
  if (ticket.fromVmmsWorkOrder || ticket.fromVmmsSource) flags.push('fromVmms');
  return flags;
}

/** At most `max` shown, and how many more there are (the "+N"). */
export function capList<T>(items: readonly T[], max = 2): { shown: T[]; more: number } {
  return { shown: items.slice(0, max), more: Math.max(0, items.length - max) };
}

/** The table's columns besides the ones every view has. */
export type ViewColumn = 'holdReason' | 'backBy' | 'sentBy' | 'waitingSince' | 'shop' | 'quote';

/**
 * Each view declares its own columns, so a view's table never changes shape with its data.
 * On hold swaps Due for Back by: a held ticket's clock is paused (spec 0049, AC-14).
 */
export function viewColumns(view: RepairView | null): { extra: ViewColumn[]; due: boolean } {
  switch (view) {
    case 'onhold':
      return { extra: ['holdReason', 'backBy'], due: false };
    case 'signoff':
      return { extra: ['sentBy', 'waitingSince'], due: true };
    case 'atShop':
      return { extra: ['shop', 'quote'], due: true };
    default:
      return { extra: [], due: true };
  }
}
