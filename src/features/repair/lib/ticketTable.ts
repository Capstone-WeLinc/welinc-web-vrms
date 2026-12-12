import type { RepairTicket } from '../../../types';
import { dueLabel, isOverdue, spanText, toTime } from '../../../lib/utils/due';
import { stripSystems } from './issueRow';
import { formatShortDate } from '../../../lib/utils/format';
import type { RepairView } from './repairViews';

// Pure rules for the ticket table (list board r2, repair list rows).

/**
 * What a row calls the ticket: the first issue's root cause (the stored text is "[System] Root
 * cause: description", issues joined by commas), how many more issues there are, and the whole text
 * for the tooltip.
 */
export function issueHeadline(description: string | null | undefined): { text: string; more: number; full: string } | null {
  const raw = description?.trim();
  if (!raw) return null;
  const issues = raw.match(/(^|,\s*)\[[^\]]*\]\s/g)?.length ?? 1;
  const full = stripSystems(raw).trim();
  const cut = full.indexOf(': ');
  return { text: cut > 0 ? full.slice(0, cut) : full, more: Math.max(0, issues - 1), full };
}

export type RowDue = { text: string; tone: 'late' | 'soon' | 'plain' };

/** The Due cell on one line: "20 h overdue", "Due in 9 h", "Hold 2 days late", "Was due Dec 9". */
export function rowDue(ticket: Pick<RepairTicket, 'status' | 'dueAt' | 'dueSoonAt' | 'hold'>, now: number): RowDue | null {
  const due = dueLabel(ticket, now);
  if (!due) return null;
  if (isOverdue(ticket, now)) {
    const held = ticket.status === 'ON_HOLD' && ticket.hold ? toTime(ticket.hold.expectedAt) : null;
    if (held !== null) return { text: `Hold ${spanText(now - held)} late`, tone: 'late' };
    return { text: `${spanText(now - (toTime(ticket.dueAt) ?? now))} overdue`, tone: 'late' };
  }
  const at = toTime(ticket.dueAt) ?? now;
  // Pending approval and On hold aren't late past their due date, and nothing is left to count down
  if (at < now) return { text: `Was due ${formatShortDate(new Date(at), new Date(now))}`, tone: 'plain' };
  return { text: `Due in ${spanText(at - now)}`, tone: due.dueSoon ? 'soon' : 'plain' };
}

export type TicketFlag = 'changed' | 'fromVmms' | 'transfer' | 'truckRemoved' | 'cameBack';

type FlagTicket = Pick<
  RepairTicket,
  'changedSinceSeen' | 'fromVmmsWorkOrder' | 'fromVmmsSource' | 'transferPending' | 'truckRemoved' | 'isRepeatRepair'
>;

/** Every flag on the row, most urgent first, so a narrow row cuts the quiet ones. */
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
export function viewColumns(view: RepairView | null): { extra: ViewColumn[]; due: boolean; status: boolean } {
  switch (view) {
    case 'onhold':
      return { extra: ['holdReason', 'backBy'], due: false, status: false };
    case 'signoff':
      return { extra: ['sentBy', 'waitingSince'], due: true, status: false };
    case 'atShop':
      return { extra: ['shop', 'quote'], due: true, status: true };
    default:
      return { extra: [], due: true, status: true };
  }
}
