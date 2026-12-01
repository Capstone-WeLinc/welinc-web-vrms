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
