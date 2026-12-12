import type { RepairTicket } from '../../../types';
import { isOverdue, spanText, toTime } from '../../../lib/utils/due';
import { formatShortDate, manilaDayDiff } from '../../../lib/utils/format';

// Pure rules for the repair list on a phone (list board r2, phone B): due times in words and the
// Late, Today and Later groups. Every day is a Manila calendar day.

type DueTicket = Pick<RepairTicket, 'status' | 'dueAt' | 'dueSoonAt' | 'hold'>;

const ZONE = 'Asia/Manila';
/** The one 12 hour time in the app: the board's "3 PM", read at a glance on a phone. */
const CLOCK_12 = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: 'numeric', minute: '2-digit', hour12: true });
const WEEKDAY = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, weekday: 'long' });

/** "3 PM" or "3:30 PM". */
function clock12(date: Date) {
  return CLOCK_12.format(date).replace(':00', '').replace(/\s/g, ' ');
}

export type DuePhrase = { text: string; tone: 'late' | 'today' | 'plain' };

/** "2 days late", "Due today 3 PM", "Due tomorrow 10 AM", "Due Monday", "Due Dec 24". */
export function duePhrase(ticket: DueTicket, now: number): DuePhrase {
  const due = toTime(ticket.dueAt);
  if (isOverdue(ticket, now)) {
    const held = ticket.status === 'ON_HOLD' && ticket.hold ? toTime(ticket.hold.expectedAt) : null;
    if (held !== null) return { text: `Hold ${spanText(now - held)} late`, tone: 'late' };
    return { text: `${spanText(now - (due ?? now))} late`, tone: 'late' };
  }
  if (due === null) return { text: 'No due date', tone: 'plain' };
  const date = new Date(due);
  const today = new Date(now);
  // Pending approval and On hold aren't late past their due date
  if (due < now) return { text: `Was due ${formatShortDate(date, today)}`, tone: 'plain' };
  const days = manilaDayDiff(date, today);
  if (days === 0) return { text: `Due today ${clock12(date)}`, tone: 'today' };
  if (days === 1) return { text: `Due tomorrow ${clock12(date)}`, tone: 'plain' };
  if (days <= 6) return { text: `Due ${WEEKDAY.format(date)}`, tone: 'plain' };
  return { text: `Due ${formatShortDate(date, today)}`, tone: 'plain' };
}

export type DueGroup = { key: 'late' | 'today' | 'later'; label: string; rows: RepairTicket[] };

/** The page's tickets under Late, Today and Later, each in the order they came; empty groups are left out. */
export function dueGroups(rows: RepairTicket[], now: number): DueGroup[] {
  const groups: DueGroup[] = [
    { key: 'late', label: 'Late', rows: [] },
    { key: 'today', label: 'Today', rows: [] },
    { key: 'later', label: 'Later', rows: [] },
  ];
  for (const row of rows) {
    const { tone } = duePhrase(row, now);
    groups[tone === 'late' ? 0 : tone === 'today' ? 1 : 2].rows.push(row);
  }
  return groups.filter((group) => group.rows.length > 0);
}
