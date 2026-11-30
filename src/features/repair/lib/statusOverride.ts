import { z } from 'zod';
import { statusLabel } from '../../../components/shared/statusLabels';
import { isFinishedStatus } from '../../../lib/repairStatus';
import type { RepairStatus, RepairTicket } from '../../../types';
import { EDIT_REASON_MAX, EDIT_REASON_MIN } from './ticketEdits';

// Spec 0033: the Admin status override dialog's pure rules. The server checks the same rules
// under the row lock and wins.

/** AC-2: the six core statuses, in workflow order. On hold, Outsourced and Pending approval never. */
export const OVERRIDE_TARGETS = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'FOR_VERIFICATION', 'CLOSED', 'CANCELLED'] as const satisfies readonly RepairStatus[];
export type OverrideTarget = (typeof OVERRIDE_TARGETS)[number];

type OverrideTicket = Pick<RepairTicket, 'status' | 'mechanics' | 'dueAt'>;

/**
 * AC-2: the statuses offered, never the current one. Open only with no mechanic, Assigned only with
 * at least one, so never both.
 */
export function overrideTargets(ticket: OverrideTicket): OverrideTarget[] {
  const mechanics = ticket.mechanics?.length ?? 0;
  return OVERRIDE_TARGETS.filter((to) => {
    if (to === ticket.status) return false;
    if (to === 'OPEN') return mechanics === 0;
    if (to === 'ASSIGNED') return mechanics > 0;
    return true;
  });
}

/**
 * AC-10: what the override will do, shown before confirming. Advice only: the server never refuses
 * an override for these. `now` is the time the dialog opened.
 */
export function overrideConsequences(ticket: OverrideTicket, to: OverrideTarget, now: number, truckInVmms: boolean): string[] {
  const lines: string[] = [];
  const reopens = isFinishedStatus(ticket.status) && !isFinishedStatus(to);
  if (reopens) {
    lines.push('Reopens the ticket.');
    if (truckInVmms) lines.push('VMMS will show the truck Under Repair again.');
  }
  if (to === 'CLOSED') lines.push('Closes without a Chief’s check.');
  const due = ticket.dueAt ? new Date(ticket.dueAt).getTime() : null;
  if (!isFinishedStatus(to) && due !== null && due < now) {
    lines.push('This ticket will show Overdue. Change the due date after.');
  }
  return lines;
}

const message = `Say why, in ${EDIT_REASON_MIN} to ${EDIT_REASON_MAX} characters.`;

export const statusOverrideSchema = z.object({
  status: z.enum(OVERRIDE_TARGETS, { message: 'Pick the status to set.' }),
  reason: z.string().trim().min(EDIT_REASON_MIN, message).max(EDIT_REASON_MAX, message),
});
export type StatusOverrideValues = z.infer<typeof statusOverrideSchema>;

/** The success toast. */
export function overrideToast(repairNumber: string, to: RepairStatus) {
  return `${repairNumber} set to ${statusLabel(to)}.`;
}
