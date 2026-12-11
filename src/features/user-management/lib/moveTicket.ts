import { getApiErrorMessage, getApiErrorStatus } from '../../../lib/api/errors';
import { setMechanics } from '../../../lib/api/repairApi';
import type { MechanicOpenTicket } from '../../../lib/api/vrmsConfigApi';
import { swapMechanic, withoutMechanic } from './workload';

// Spec 0050, AC-15, AC-16 and AC-19: one ticket's mechanics through today's call,
// PUT /vrms/repairs/:id/assignments with the stale check; the server runs any status move.

type Ticket = Pick<MechanicOpenTicket, 'id' | 'repairNumber' | 'updatedAt' | 'mechanics'>;

/** Swaps the person for another mechanic on the ticket. */
export function moveTicket(ticket: Ticket, personMechanicId: string, toMechanicId: string) {
  const ids = ticket.mechanics.map((m) => m.id);
  return setMechanics(ticket.id, swapMechanic(ids, personMechanicId, toMechanicId), { lastUpdatedAt: ticket.updatedAt });
}

/** Takes the person off the ticket. */
export function unassignTicket(ticket: Ticket, personMechanicId: string) {
  const ids = ticket.mechanics.map((m) => m.id);
  return setMechanics(ticket.id, withoutMechanic(ids, personMechanicId), { lastUpdatedAt: ticket.updatedAt });
}

/** A 409 says the ticket changed; any other failure shows the server's message, else the fallback. */
export function moveErrorText(err: unknown, repairNumber: string, fallback = 'Couldn’t move this ticket.') {
  if (getApiErrorStatus(err) === 409) return `${repairNumber} changed since this list loaded. Check it and try again.`;
  return getApiErrorMessage(err, fallback);
}
