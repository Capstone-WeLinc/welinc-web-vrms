// Spec 0037, AC-12: a change this person just made must not flash as if someone else made it. One
// axios response interceptor notes every successful write; a flash for that ticket is skipped for
// 3 seconds. A write that names no ticket suppresses every flash for those 3 seconds.

export const OWN_WRITE_MS = 3_000;

const ALL = '*';
const noted = new Map<string, number>();

/** Records a write for `ticketId`, or for every ticket when it is null. */
export function noteOwnWrite(ticketId: string | null, now = Date.now()): void {
  noted.set(ticketId ?? ALL, now);
}

/** True when this person wrote to the ticket (or to an unknown one) in the last 3 seconds. */
export function isOwnRecent(ticketId: string | undefined, now = Date.now()): boolean {
  const all = noted.get(ALL);
  if (all !== undefined && now - all < OWN_WRITE_MS) return true;
  if (ticketId === undefined) return false;
  const at = noted.get(ticketId);
  return at !== undefined && now - at < OWN_WRITE_MS;
}

/** The ticket a successful write belongs to: from `/vrms/repairs/:id/...`, else the answer's `repairTicketId`. */
export function ticketIdOfWrite(url: string | undefined, data: unknown): string | null {
  const match = url?.match(/\/vrms\/repairs\/([^/?#]+)/);
  if (match) return decodeURIComponent(match[1]);
  if (data && typeof data === 'object' && 'repairTicketId' in data) {
    const id = (data as { repairTicketId: unknown }).repairTicketId;
    if (typeof id === 'string') return id;
  }
  return null;
}

/** Test helper. */
export function clearOwnWrites(): void {
  noted.clear();
}
