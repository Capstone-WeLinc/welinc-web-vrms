import type { RepairTicket, TicketMove } from '../../../types';
import { isFinishedStatus } from '../../../lib/repairStatus';

// Spec 0014, AC-15: the detail page's actions come from `ticket.moves` only, the moves the server
// lets this caller make right now. The page holds no copy of the transition table, so it never
// offers a move the server rejects.

/** The main button: the forward move, or Unlock on a finished ticket. */
export type PrimaryAction =
  | { kind: 'move'; move: TicketMove }
  | { kind: 'unlock'; label: string }
  | { kind: 'assign'; label: string };

export interface TicketActions {
  primary: PrimaryAction | null;
  /** Return to mechanic, beside or under the primary button. */
  secondary: TicketMove | null;
  cancel: TicketMove | null;
  /** What the status card says when there is no primary button. */
  note: string | null;
  /** Why the primary button is disabled, or null when it works (spec 0015, AC-5; spec 0018, AC-4 to AC-6, AC-20). */
  blocked: string | null;
  /** Spec 0024, AC-13: the photo the forward move waits for, so the reason can link to Photos. */
  blockedBy: 'beforePhoto' | 'afterPhoto' | null;
}

export function isClosed(ticket: Pick<RepairTicket, 'status'>) {
  return isFinishedStatus(ticket.status);
}

function finishedActions(ticket: RepairTicket): TicketActions {
  const none = { secondary: null, cancel: null, blocked: null, blockedBy: null };
  // Unlock stays on its own flag (AC-13)
  if (!ticket.can.unlock) return { ...none, primary: null, note: 'This ticket is closed.' };
  return ticket.isUnlocked
    ? { ...none, primary: null, note: UNLOCKED_NOTE }
    : { ...none, primary: { kind: 'unlock', label: 'Unlock ticket' }, note: null };
}

/** The status card's note on an unlocked finished ticket. */
export const UNLOCKED_NOTE = "Unlocked for editing. Lock it again when you're done; saving costs also locks it.";

/** The Unlock dialog's description: what an unlock opens (specs 0019, 0039 and 0049) and what locks it again. */
export const UNLOCK_DESCRIPTION =
  'Unlocking lets you correct the details, issues, mechanics, time and costs. Each change asks for a reason. Saving costs, or Lock ticket, locks it again.';

/** The confirm description when saving costs on an unlocked finished ticket. */
export const SAVE_COSTS_LOCK_DESCRIPTION = 'Saving costs locks the ticket again. Make your other changes first.';

/**
 * Drops `?mode=readonly` when leaving view-only mode (for example after unlocking from History),
 * keeping any other search params intact.
 */
export function dropReadOnlyMode(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  if (next.get('mode') === 'readonly') next.delete('mode');
  return next;
}

/**
 * Lock ticket on an unlocked finished ticket: the status save with the ticket's own status, which
 * relocks it (spec 0014, AC-4; spec 0021, AC-3). Shown to whoever may unlock.
 */
export function canLockAgain(ticket: Pick<RepairTicket, 'status' | 'isUnlocked' | 'can'>) {
  return isClosed(ticket) && ticket.isUnlocked === true && ticket.can.unlock;
}

/**
 * Spec 0039, AC-25: the verifier's review layout on wide screens, for For verification and a locked
 * Closed ticket. An unlocked one gets the normal layout, so its status card and issue edits show
 * (spec 0019, AC-2 and AC-20).
 */
export function usesReviewLayout(
  ticket: Pick<RepairTicket, 'status' | 'isUnlocked' | 'verifyChecks'>,
  holdsVerify: boolean,
  wide: boolean,
) {
  if (!wide || !holdsVerify || !ticket.verifyChecks) return false;
  return ticket.status === 'FOR_VERIFICATION' || (ticket.status === 'CLOSED' && ticket.isUnlocked !== true);
}

/**
 * Read only mode's "Open editable view" link: shown whenever the editable view offers something,
 * a move, Unlock or Lock, or an edit the ticket's lock state allows.
 */
export function hasEditableView(ticket: RepairTicket, actions: Pick<TicketActions, 'primary' | 'secondary' | 'cancel'>) {
  if (actions.primary || actions.secondary || actions.cancel || canLockAgain(ticket)) return true;
  const editable = !isClosed(ticket) || ticket.isUnlocked === true;
  return editable && (ticket.can.edit || ticket.can.assign || canEditCosts(ticket) || Boolean(ticket.timeLog?.can.manage));
}

/** Why there is no forward button on an open ticket. */
function openNote(ticket: RepairTicket, moves: TicketMove[], holdsVerify: boolean): string {
  if (ticket.status === 'FOR_VERIFICATION') {
    // Spec 0015, AC-16: the same words as the server's 403 for a verifier assigned to the ticket
    return holdsVerify && ticket.can.work && !ticket.can.verify ? SELF_VERIFY_REASON : 'Waiting for verification.';
  }
  if (ticket.status === 'OPEN') return 'No mechanic yet.';
  if (moves.length === 0 && !ticket.can.work && !ticket.can.administer) return 'This ticket is assigned to someone else.';
  return 'No next step for this status.';
}

/** Spec 0015, AC-5: the same words as the server's 422. */
export const COSTS_REQUIRED_REASON = 'Add the costs before closing this ticket.';

export const SELF_VERIFY_REASON = "Someone else must verify work on a ticket you're assigned to.";

/** Spec 0018, AC-20: a photo still in the queue would land in After once work starts. */
export const PHOTOS_UPLOADING_REASON = 'Photos still uploading.';

/** Spec 0018, AC-4 to AC-6: the reason for a photo rule, the same words as the server's 400. */
function photoReason(move: TicketMove): string {
  if (move.blockedBy === 'beforePhoto') return 'Add a before photo first.';
  return move.to === 'CLOSED' ? 'Add an after photo before closing.' : 'Add an after photo first.';
}

/** Why the forward move is disabled, or null. A photo rule comes before costs: it is fixed outside the dialog. */
function blockedReason(ticket: RepairTicket, forward: TicketMove | null, photosUploading: boolean): string | null {
  if (!forward) return null;
  if (photosUploading && forward.to === 'IN_PROGRESS') return PHOTOS_UPLOADING_REASON;
  if (forward.blockedBy) return photoReason(forward);
  // The server sends needs 'costs' on the close while the setting is on; it still refuses with no costs
  return forward.needs === 'costs' && !hasCosts(ticket) ? COSTS_REQUIRED_REASON : null;
}

/**
 * `holdsVerify` is the caller's `ticket.verify` right, so a verifier assigned to the ticket sees why they can't close it.
 * `photosUploading` is true while this ticket's upload queue still holds photos (spec 0018, AC-20).
 */
export function ticketActions(ticket: RepairTicket, holdsVerify = false, photosUploading = false): TicketActions {
  if (isClosed(ticket)) return finishedActions(ticket);
  const moves = ticket.moves ?? [];
  const forward = moves.find((m) => m.kind === 'forward') ?? null;
  // Spec 0016, AC-18: an Open ticket has no status move forward; assigning is its next action,
  // derived from the status and the flag because M1 carries no label
  const assign = !forward && ticket.status === 'OPEN' && ticket.can.assign;
  return {
    primary: forward ? { kind: 'move', move: forward } : assign ? { kind: 'assign', label: 'Assign mechanic' } : null,
    secondary: moves.find((m) => m.kind === 'back') ?? null,
    cancel: moves.find((m) => m.kind === 'cancel') ?? null,
    note: forward || assign ? null : openNote(ticket, moves, holdsVerify),
    blocked: blockedReason(ticket, forward, photosUploading),
    // The uploading reason wins over a photo rule (blockedReason), so it never links
    blockedBy: photosUploading && forward?.to === 'IN_PROGRESS' ? null : (forward?.blockedBy ?? null),
  };
}

/** The primary move's target, for the callouts in its dialog (AC-15). */
export function primaryTarget(actions: TicketActions) {
  return actions.primary?.kind === 'move' ? actions.primary.move.to : null;
}

/**
 * Matches the server: costs open while In progress, at For verification, at an outside shop
 * (spec 0038, AC-6b, for in house work done before the send), and on a closed ticket only while
 * unlocked.
 */
export function canEditCosts(ticket: RepairTicket) {
  const open =
    ticket.status === 'IN_PROGRESS' ||
    ticket.status === 'FOR_VERIFICATION' ||
    ticket.status === 'OUTSOURCED' ||
    ticket.status === 'PENDING_APPROVAL';
  return ticket.can.editCosts && (open || (isClosed(ticket) && !!ticket.isUnlocked));
}

/** Steps and known fixes: the caller's own ticket, or any with administer (spec 0011, AC-12). */
export function canWorkTicket(ticket: RepairTicket) {
  return ticket.can.work || ticket.can.administer;
}

/** Any cost recorded, a 0 included (the API sends a stored 0 as 0). */
export function hasCosts(ticket: RepairTicket) {
  return ticket.partsCost != null || ticket.laborCost != null || ticket.totalCost != null || (ticket.repairParts?.length ?? 0) > 0;
}

/** Anchor of the Costs section, for the "Go to costs" link. */
export const COSTS_SECTION_ID = 'costs';

/** AC-19: a write was refused because the ticket changed since it loaded. */
export const STALE_TICKET_MESSAGE = 'This ticket changed since you opened it. We loaded the latest version.';
