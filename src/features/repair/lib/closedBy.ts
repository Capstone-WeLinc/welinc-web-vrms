import type { RepairStatus } from '../../../types';

// Spec 0033, AC-5: who stands behind a closed ticket. A Chief's check, an Admin override, or
// nobody (a close from before verifiers were stored). Reports and screens never show an override
// as a check.

export type ClosedBy =
  | { kind: 'verified'; name: string }
  | { kind: 'override'; name: string }
  | { kind: 'none' };

type ClosedTicket = {
  status: RepairStatus;
  verifiedByName?: string | null;
  closedByOverride?: boolean;
  closedByOverrideName?: string | null;
};

/** Null for any ticket that is not Closed. */
export function closedBy(ticket: ClosedTicket): ClosedBy | null {
  if (ticket.status !== 'CLOSED') return null;
  if (ticket.verifiedByName) return { kind: 'verified', name: ticket.verifiedByName };
  if (ticket.closedByOverride) return { kind: 'override', name: ticket.closedByOverrideName ?? '' };
  return { kind: 'none' };
}

/** The label the detail page's People card shows. */
export const CLOSED_BY_LABEL: Record<ClosedBy['kind'], string> = {
  verified: 'Verified by',
  override: 'Closed by override',
  none: 'Closed without a verifier',
};
