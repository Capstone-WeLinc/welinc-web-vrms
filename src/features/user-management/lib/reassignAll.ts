import type { MechanicOpenTicket, MechanicOption } from '../../../lib/api/vrmsConfigApi';

// Spec 0050, AC-18, Reassign all rule: one suggested mechanic per ticket, in the dialog's order.
// Candidates are the /vrms/mechanics/available rows (the route already keeps only active,
// assignable people) who are not the person and not already on the ticket. Rank: (1) free and
// not yet suggested in this list, (2) home garage is the ticket's garage, (3) fewest of their open
// count plus what this list already gave them, (4) name.
//
// The spec also asks for `isAvailable` true, but the backend sets isAvailable only when a mechanic
// has no open ticket at all, which would rule out the "occupied, 3 open" reasons the spec words.
// Every /available row counts here; the report to the lead carries the question.

type Ticket = Pick<MechanicOpenTicket, 'id' | 'mechanics' | 'garageId'>;

export type Suggestion = { ticketId: string; mechanic: MechanicOption | null; reason: string };

/** "this garage" or the other garage's name, then the load: joined with a comma. */
export function reasonText(m: MechanicOption, ticket: Pick<Ticket, 'garageId'>, givenBefore: number) {
  const garage = ticket.garageId && m.garage?.id === ticket.garageId ? 'this garage' : (m.garage?.name ?? 'no home garage');
  const open = m.openCount ?? 0;
  let load: string;
  if (givenBefore > 0) load = `gets ${givenBefore + 1} here`;
  else if (m.busy) load = `occupied, ${open} open`;
  else load = open > 0 ? `free, ${open} open` : 'free, no open tickets';
  return `${garage}, ${load}`;
}

export function suggestReassignments(tickets: readonly Ticket[], mechanics: readonly MechanicOption[], personMechanicId: string): Suggestion[] {
  const given = new Map<string, number>();
  return tickets.map((ticket) => {
    const on = new Set(ticket.mechanics.map((m) => m.id));
    const candidates = mechanics.filter((m) => m.id !== personMechanicId && !on.has(m.id));
    if (candidates.length === 0) return { ticketId: ticket.id, mechanic: null, reason: 'No one available' };
    const rank = (m: MechanicOption) => {
      const g = given.get(m.id) ?? 0;
      return [!m.busy && g === 0 ? 0 : 1, ticket.garageId && m.garage?.id === ticket.garageId ? 0 : 1, (m.openCount ?? 0) + g] as const;
    };
    const best = [...candidates].sort((a, b) => {
      const ra = rank(a);
      const rb = rank(b);
      return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2] || a.name.localeCompare(b.name);
    })[0];
    const before = given.get(best.id) ?? 0;
    given.set(best.id, before + 1);
    return { ticketId: ticket.id, mechanic: best, reason: reasonText(best, ticket, before) };
  });
}

/** "Takes Carlo Santos off 5 tickets" */
export function takesOffText(name: string, count: number) {
  return `Takes ${name} off ${count} ${count === 1 ? 'ticket' : 'tickets'}`;
}

/** The toast when Reassign all ends: all moved, or how many of how many. */
export function reassignAllToast(name: string, moved: number, tried: number) {
  if (moved === tried) return { type: 'success' as const, text: `Moved ${moved} ${moved === 1 ? 'ticket' : 'tickets'} off ${name}` };
  const left = tried - moved;
  return { type: 'warning' as const, text: `Moved ${moved} of ${tried}. ${left} couldn’t move.` };
}

/** One row's result after a run: moved, or the words for why it failed. */
export type RowResult = { kind: 'moved' } | { kind: 'failed'; reason: string };

/**
 * AC-19: saves the marked tickets one at a time, in order, each through its own call (and so its
 * own stale check). Reports each result as it lands; resolves with how many moved.
 */
export async function runOneByOne<T extends { id: string }>(
  items: readonly T[],
  move: (item: T) => Promise<unknown>,
  failText: (err: unknown, item: T) => string,
  onResult: (id: string, result: RowResult) => void,
  onStart?: (id: string) => void,
): Promise<number> {
  let moved = 0;
  for (const item of items) {
    onStart?.(item.id);
    try {
      await move(item);
      moved += 1;
      onResult(item.id, { kind: 'moved' });
    } catch (err) {
      onResult(item.id, { kind: 'failed', reason: failText(err, item) });
    }
  }
  return moved;
}

/** "Try the 1 left", "Try the 3 left". */
export function tryLeftText(count: number) {
  return `Try the ${count} left`;
}
