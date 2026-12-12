import { BadgePill } from './BadgePill';
import { statusLabel } from './statusLabels';

interface StatusBadgeProps {
  /** A RepairStatus, a VehicleStatus, a user account status (ACTIVE, INACTIVE, DELETED), or a knowledge entry status (DRAFT). */
  status: string;
}

const PENDING = 'bg-status-pending-bg text-status-pending-fg';
const CANCELLED = 'bg-status-cancelled-bg text-status-cancelled-fg';
const COMPLETED = 'bg-status-completed-bg text-status-completed-fg';
const IN_PROGRESS = 'bg-status-in-progress-bg text-status-in-progress-fg';
const FOR_VERIFICATION = 'bg-status-for-verification-bg text-status-for-verification-fg';

/*
  List board r1 (Dec 2026): every ticket status has its own hue, so a row's stage reads at a
  glance: Open grey, Assigned teal, In progress navy, On hold rose, Outsourced clay, Pending
  approval amber, For verification violet, Closed green, Cancelled slate. Text is AA (6.7:1 or
  more) on each tint.
*/
const STATUS_CLASSES: Record<string, string> = {
  OPEN: 'bg-status-open-bg text-status-open-fg',
  ASSIGNED: 'bg-status-assigned-bg text-status-assigned-fg',
  IN_PROGRESS,
  ON_HOLD: 'bg-status-on-hold-bg text-status-on-hold-fg',
  OUTSOURCED: 'bg-status-outsourced-bg text-status-outsourced-fg',
  PENDING_APPROVAL: PENDING,
  FOR_VERIFICATION,
  DRAFT: PENDING,
  CLOSED: COMPLETED,
  CANCELLED,
  AVAILABLE: COMPLETED,
  UNDER_REPAIR: IN_PROGRESS,
  UNDER_MAINTENANCE: IN_PROGRESS,
  DISABLED: CANCELLED,
  ACTIVE: COMPLETED,
  INACTIVE: CANCELLED,
  DELETED: CANCELLED,
};

export function StatusBadge({ status }: StatusBadgeProps) {
  return <BadgePill className={STATUS_CLASSES[status] ?? CANCELLED}>{statusLabel(status)}</BadgePill>;
}
