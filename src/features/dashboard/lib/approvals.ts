import type { RepairTicket } from '../../../types';

type Row = Pick<RepairTicket, 'id' | 'status' | 'statusChangedAt' | 'outsourceClosedByUserId'>;

/**
 * Spec 0038, 0004 AC-47: tickets whose outside shop cost waits for approval, leaving out the
 * ones this person closed (they can't approve their own), oldest first.
 */
export function waitingForApproval<T extends Row>(tickets: readonly T[], userId: string | undefined): T[] {
  return tickets
    .filter((t) => t.status === 'PENDING_APPROVAL' && (!userId || t.outsourceClosedByUserId !== userId))
    .sort((a, b) => Date.parse(a.statusChangedAt) - Date.parse(b.statusChangedAt));
}

/**
 * Spec 0038, 0001 AC-13: tickets at an outside shop or waiting for approval of its cost, and how
 * many are past the shop's return date (only a truck still at the shop can be late, 0002 AC-21).
 */
export function atOutsideShops(tickets: readonly Pick<RepairTicket, 'status' | 'dueAt'>[], now: number) {
  const at = tickets.filter((t) => t.status === 'OUTSOURCED' || t.status === 'PENDING_APPROVAL');
  const late = at.filter((t) => t.status === 'OUTSOURCED' && t.dueAt != null && Date.parse(t.dueAt) < now).length;
  return { count: at.length, late };
}
