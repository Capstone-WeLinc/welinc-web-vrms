import type { MechanicOpenTicket, MechanicOption } from '../../../lib/api/vrmsConfigApi';
import { formatDue } from './relativeTime';
import { coworkerSplit, namesSummary } from './workload';

// Spec 0050, AC-14 to AC-16: the person dialog's ticket rows, the Reassign step's words and the
// picker order. Pure, so they test without a screen.

/** How many tickets show before "Show all N". */
export const TICKETS_SHOWN = 5;

/**
 * Line 1: the work (first issue) and "+2 more" when the ticket has more issues. A ticket with no
 * issue (or an older backend without `work`) leads with the plate instead (design.md exception).
 */
export function workLine(ticket: Pick<MechanicOpenTicket, 'work' | 'issueCount'>): { work: string; more: number } | null {
  if (!ticket.work) return null;
  return { work: ticket.work, more: Math.max(0, (ticket.issueCount ?? 1) - 1) };
}

/** "with Ana Cruz", "with Ana, Ben and 9 more": the other mechanics on the ticket; '' when alone. */
export function withText(ticket: Pick<MechanicOpenTicket, 'mechanics'>, personMechanicId: string | null) {
  const names = ticket.mechanics.filter((m) => m.id !== personMechanicId).map((m) => m.name);
  if (names.length === 0) return '';
  const { shown, hidden } = coworkerSplit(names);
  return `with ${hidden === 0 ? namesSummary(shown, 3, 'more') : `${shown.join(', ')} and ${hidden} more`}`;
}

export type DueState = { kind: 'overdue' | 'due'; date: string } | { kind: 'none' };

/** The due column: "Overdue" or "Due" over "Dec 12", or "No due date". */
export function dueState(ticket: Pick<MechanicOpenTicket, 'dueAt' | 'overdue'>, now: Date = new Date()): DueState {
  if (!ticket.dueAt) return { kind: 'none' };
  return { kind: ticket.overdue ? 'overdue' : 'due', date: formatDue(ticket.dueAt, now) };
}

/** The Reassign subtitle's due part: "overdue, was due Dec 9", "due Dec 12" or "no due date". */
export function dueWords(ticket: Pick<MechanicOpenTicket, 'dueAt' | 'overdue'>, now: Date = new Date()) {
  const due = dueState(ticket, now);
  if (due.kind === 'none') return 'no due date';
  return due.kind === 'overdue' ? `overdue, was due ${due.date}` : `due ${due.date}`;
}

/** "1 more at another garage", "2 more at other garages" (spec 0046's `elsewhere`). */
export function moreElsewhereText(count: number) {
  return count === 1 ? '1 more at another garage' : `${count} more at other garages`;
}

export type PickerGroup = { key: string; label: string; mechanics: MechanicOption[] };

const freeFirst = (a: MechanicOption, b: MechanicOption) =>
  Number(a.busy) - Number(b.busy) || (a.openCount ?? Infinity) - (b.openCount ?? Infinity) || a.name.localeCompare(b.name);

/**
 * AC-16: who the ticket can move to, minus the person and anyone already on it. The ticket's
 * garage first, then other garages; Free before Occupied, then fewest open, then name.
 */
export function pickerGroups(
  mechanics: readonly MechanicOption[],
  ticket: Pick<MechanicOpenTicket, 'mechanics' | 'garageId' | 'garageName'>,
  query = '',
): PickerGroup[] {
  const on = new Set(ticket.mechanics.map((m) => m.id));
  const q = query.trim().toLowerCase();
  const list = mechanics.filter((m) => !on.has(m.id) && (!q || m.name.toLowerCase().includes(q) || !!m.email?.includes(q)));
  const here = ticket.garageId ? list.filter((m) => m.garage?.id === ticket.garageId) : [];
  const rest = list.filter((m) => !here.includes(m));
  const groups: PickerGroup[] = [];
  const hereName = here[0]?.garage?.name ?? ticket.garageName;
  if (here.length) groups.push({ key: 'here', label: `${hereName} · free first`, mechanics: [...here].sort(freeFirst) });
  if (rest.length) groups.push({ key: 'other', label: here.length ? 'Other garages' : 'Mechanics', mechanics: [...rest].sort(freeFirst) });
  return groups;
}
