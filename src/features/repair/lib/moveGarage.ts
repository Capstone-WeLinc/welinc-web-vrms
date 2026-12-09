import { z } from 'zod';
import { getConflictCode } from '../../../lib/api/errors';
import type { GarageOption } from '../../../lib/api/vrmsConfigApi';
import type { RepairStatus, RepairTicket } from '../../../types';

// Spec 0046, AC-17 and AC-18: moving a ticket to another active garage.

export const MOVABLE_STATUSES: readonly RepairStatus[] = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'];
export const MOVE_REASON_MIN = 5;
export const MOVE_REASON_MAX = 500;

/** AC-17: shown only to someone who may assign on this ticket, while it is in a movable status. */
export function canMoveGarage(ticket: Pick<RepairTicket, 'status' | 'can'>): boolean {
  return ticket.can.assign && MOVABLE_STATUSES.includes(ticket.status);
}

/** AC-17 / Value sourcing: every active garage except the ticket's own. */
export function movableGarages(
  garages: readonly GarageOption[],
  ticket: Pick<RepairTicket, 'garage' | 'garageLocation'>,
): GarageOption[] {
  return garages.filter((g) => {
    if (ticket.garage?.id) return g.id !== ticket.garage.id;
    if (ticket.garageLocation) return g.name !== ticket.garageLocation;
    return true;
  });
}

export const moveGarageSchema = z.object({
  garageId: z.string().min(1, 'Choose a garage.'),
  reason: z
    .string()
    .trim()
    .min(MOVE_REASON_MIN, `Enter at least ${MOVE_REASON_MIN} characters.`)
    .max(MOVE_REASON_MAX, `Keep it to ${MOVE_REASON_MAX} characters or fewer.`),
  keepMechanics: z.boolean(),
});

export type MoveGarageValues = z.infer<typeof moveGarageSchema>;

/** AC-18: the confirmation toast shown after moving a ticket. */
export function moveGarageToast(repairNumber: string, garageName: string): string {
  return `${repairNumber} moved to ${garageName}`;
}

/** True for a 409 CANT_MOVE_NOW (outside Open, Assigned, In progress or On hold). */
export function isCantMoveNow(err: unknown): boolean {
  return getConflictCode(err) === 'CANT_MOVE_NOW';
}
