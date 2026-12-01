import type { MechanicOption } from '../../../lib/api/vrmsConfigApi';

// Spec 0034: the transfer request rules the dialogs check before the server does.

export const TRANSFER_NOTE_MAX = 500;
export const TRANSFER_REJECT_MIN = 5;
export const TRANSFER_REJECT_MAX = 500;

/** AC-2: "Other" needs a note. The server matches the value's name key, the lowercased name. */
export function isOtherReason(name: string | undefined): boolean {
  return name?.trim().toLowerCase() === 'other';
}

/** AC-2: the note's problem, or null when it is fine. */
export function transferNoteProblem(reasonName: string | undefined, note: string): string | null {
  const length = note.trim().length;
  if (length > TRANSFER_NOTE_MAX) return `Keep the note to ${TRANSFER_NOTE_MAX} characters.`;
  if (isOtherReason(reasonName) && length === 0) return 'Say why, since the reason is Other.';
  return null;
}

/**
 * AC-2 and AC-5: who may be suggested or take over: anyone on the roster who isn't the requester
 * and isn't already on the ticket. The server also refuses the ticket's verifier.
 */
export function transferCandidates(roster: MechanicOption[], onTicket: readonly string[]): MechanicOption[] {
  return roster.filter((m) => !onTicket.includes(m.id));
}

/** AC-5: a replacement is needed only when the requester is alone on the ticket. */
export function needsReplacement(mechanicCount: number): boolean {
  return mechanicCount <= 1;
}
