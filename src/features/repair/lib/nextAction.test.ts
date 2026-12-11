import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import type { RepairTicket, TicketCan, TicketMove } from '../../../types';
import {
  canEditCosts,
  canLockAgain,
  canWorkTicket,
  dropReadOnlyMode,
  hasCosts,
  hasEditableView,
  PHOTOS_UPLOADING_REASON,
  primaryTarget,
  SAVE_COSTS_LOCK_DESCRIPTION,
  ticketActions,
  UNLOCK_DESCRIPTION,
  UNLOCKED_NOTE,
  usesReviewLayout,
} from './nextAction';

// Spec 0014, AC-15: the page's actions come from ticket.moves only, so it never offers a move
// the server rejects. Spec 0011's flags still drive Unlock, costs and the steps.

const NONE: TicketCan = { work: false, administer: false, verify: false, editCosts: false, unlock: false, assign: false, edit: false, editChecklist: false, editDueDate: false };
const WORKER: TicketCan = { ...NONE, work: true };
const ADMIN: TicketCan = { work: false, administer: true, verify: true, editCosts: true, unlock: true, assign: false, edit: true, editChecklist: false, editDueDate: false };

const START: TicketMove = { to: 'IN_PROGRESS', label: 'Start work', kind: 'forward', needs: null };
const VERIFY: TicketMove = { to: 'CLOSED', label: 'Verify and close', kind: 'forward', needs: null };
const RETURN: TicketMove = { to: 'IN_PROGRESS', label: 'Return to mechanic', kind: 'back', needs: 'remarks' };
const CANCEL: TicketMove = { to: 'CANCELLED', label: 'Cancel ticket', kind: 'cancel', needs: 'cancellationReason' };

describe('ticketActions', () => {
  it('makes the forward move primary and Cancel its own action', () => {
    const actions = ticketActions(ticket({ status: 'ASSIGNED', can: ADMIN, moves: [START, CANCEL] }));
    expect(actions).toEqual({ primary: { kind: 'move', move: START }, secondary: null, cancel: CANCEL, note: null, blocked: null, blockedBy: null });
    expect(primaryTarget(actions)).toBe('IN_PROGRESS');
  });

  it('puts Return to mechanic beside Verify at For verification', () => {
    const actions = ticketActions(ticket({ status: 'FOR_VERIFICATION', can: ADMIN, moves: [VERIFY, RETURN, CANCEL] }));
    expect(actions.primary).toEqual({ kind: 'move', move: VERIFY });
    expect(actions.secondary).toBe(RETURN);
  });

  it('reads "Waiting for verification." at For verification with no move', () => {
    expect(ticketActions(ticket({ status: 'FOR_VERIFICATION', can: WORKER, moves: [] }))).toEqual({
      primary: null,
      secondary: null,
      cancel: null,
      note: 'Waiting for verification.',
      blocked: null,
      blockedBy: null,
    });
  });

  it('offers nothing the server did not send, whatever the flags say', () => {
    const actions = ticketActions(ticket({ status: 'IN_PROGRESS', can: ADMIN, moves: [] }));
    expect(actions.primary).toBeNull();
    expect(actions.cancel).toBeNull();
    // A list row carries no moves at all
    expect(ticketActions(ticket({ status: 'IN_PROGRESS', can: ADMIN })).primary).toBeNull();
  });

  it("shows another mechanic's ticket as view only", () => {
    expect(ticketActions(ticket({ status: 'ASSIGNED', can: NONE, moves: [] })).note).toBe('This ticket is assigned to someone else.');
  });

  it('offers unlock with the unlock flag on a finished locked ticket, and only a note otherwise', () => {
    for (const status of ['CLOSED', 'CANCELLED'] as const) {
      expect(ticketActions(ticket({ status, can: ADMIN, moves: [] })).primary).toEqual({ kind: 'unlock', label: 'Unlock ticket' });
      expect(ticketActions(ticket({ status, can: WORKER, moves: [] })).note).toBe('This ticket is closed.');
    }
    const unlocked = ticketActions(ticket({ status: 'CLOSED', isUnlocked: true, can: ADMIN }));
    expect(unlocked.primary).toBeNull();
    expect(unlocked.note).toBe(UNLOCKED_NOTE);
  });
});

describe('ticketActions, self verification (spec 0015, AC-16)', () => {
  const own = ticket({ status: 'FOR_VERIFICATION', can: WORKER, moves: [] });
  it('tells a verifier assigned to the ticket why they cannot close it', () => {
    expect(ticketActions(own, true).note).toBe("Someone else must verify work on a ticket you're assigned to.");
  });
  it('keeps the plain note for a mechanic without the verify right', () => {
    expect(ticketActions(own, false).note).toBe('Waiting for verification.');
  });
  it('keeps the plain note when the verifier is not assigned to the ticket', () => {
    const other = ticket({ status: 'FOR_VERIFICATION', can: { ...WORKER, verify: true }, moves: [] });
    expect(ticketActions(other, true).note).toBe('Waiting for verification.');
  });
  it('only swaps the note at For verification', () => {
    const early = ticket({ status: 'IN_PROGRESS', can: WORKER, moves: [] });
    expect(ticketActions(early, true).note).toBe('No next step for this status.');
  });
});

describe('ticketActions, costs before closing (spec 0015, AC-5)', () => {
  const NEEDS_COSTS: TicketMove = { ...VERIFY, needs: 'costs' };

  it('blocks Verify and close with the reason while the ticket has no costs', () => {
    const actions = ticketActions(ticket({ status: 'FOR_VERIFICATION', can: ADMIN, moves: [NEEDS_COSTS, RETURN] }));
    expect(actions.primary).toEqual({ kind: 'move', move: NEEDS_COSTS });
    expect(actions.blocked).toBe('Add the costs before closing this ticket.');
  });

  it('lets it through once a cost is recorded', () => {
    const actions = ticketActions(ticket({ status: 'FOR_VERIFICATION', can: ADMIN, moves: [NEEDS_COSTS], totalCost: 10 }));
    expect(actions.blocked).toBeNull();
  });
});

describe('canEditCosts', () => {
  it('opens while In progress and at For verification with the editCosts flag', () => {
    expect(canEditCosts(ticket({ status: 'FOR_VERIFICATION', can: ADMIN }))).toBe(true);
    expect(canEditCosts(ticket({ status: 'FOR_VERIFICATION', can: WORKER }))).toBe(false);
    expect(canEditCosts(ticket({ status: 'IN_PROGRESS', can: ADMIN }))).toBe(true);
    expect(canEditCosts(ticket({ status: 'IN_PROGRESS', can: WORKER }))).toBe(false);
    expect(canEditCosts(ticket({ status: 'OPEN', can: ADMIN }))).toBe(false);
  });

  it('reopens on a closed ticket only while unlocked', () => {
    expect(canEditCosts(ticket({ status: 'CLOSED', can: ADMIN }))).toBe(false);
    expect(canEditCosts(ticket({ status: 'CLOSED', isUnlocked: true, can: ADMIN }))).toBe(true);
  });
});

describe('canWorkTicket', () => {
  it('is work or administer, never neither', () => {
    expect(canWorkTicket(ticket({ can: WORKER }))).toBe(true);
    expect(canWorkTicket(ticket({ can: ADMIN }))).toBe(true);
    expect(canWorkTicket(ticket({ can: NONE }))).toBe(false);
  });
});

describe('hasCosts', () => {
  it('counts a stored 0 as a cost', () => {
    expect(hasCosts(ticket())).toBe(false);
    expect(hasCosts(ticket({ totalCost: 0 }))).toBe(true);
    expect(hasCosts(ticket({ partsCost: null, laborCost: null, totalCost: null }))).toBe(false);
  });
});

// Spec 0016, AC-18: Assign mechanic comes from the status and the assign flag, not from moves
describe('ticketActions on an Open ticket', () => {
  const ASSIGNER: TicketCan = { ...NONE, assign: true };

  it('offers Assign mechanic to someone who may assign', () => {
    const actions = ticketActions(ticket({ status: 'OPEN', can: ASSIGNER, moves: [CANCEL] }));
    expect(actions.primary).toEqual({ kind: 'assign', label: 'Assign mechanic' });
    expect(actions.note).toBeNull();
    expect(actions.cancel).toBe(CANCEL);
  });

  it('offers no button without the flag, and says there is no mechanic yet', () => {
    const actions = ticketActions(ticket({ status: 'OPEN', can: NONE, moves: [] }));
    expect(actions.primary).toBeNull();
    expect(actions.note).toBe('No mechanic yet.');
  });

  it('never offers it once the ticket is Assigned', () => {
    expect(ticketActions(ticket({ status: 'ASSIGNED', can: ASSIGNER, moves: [] })).primary).toBeNull();
  });
});

describe('photo rules on the primary move (spec 0018, AC-4 to AC-6, AC-20)', () => {
  const SEND: TicketMove = { to: 'FOR_VERIFICATION', label: 'Send for verification', kind: 'forward', needs: null };

  it('gives each blocked move its reason text', () => {
    const start = ticketActions(ticket({ status: 'ASSIGNED', can: WORKER, moves: [{ ...START, blockedBy: 'beforePhoto' }] }));
    expect(start.blocked).toBe('Add a before photo first.');
    const send = ticketActions(ticket({ status: 'IN_PROGRESS', can: WORKER, moves: [{ ...SEND, blockedBy: 'afterPhoto' }] }));
    expect(send.blocked).toBe('Add an after photo first.');
    const close = ticketActions(ticket({ status: 'FOR_VERIFICATION', can: ADMIN, moves: [{ ...VERIFY, blockedBy: 'afterPhoto' }] }));
    expect(close.blocked).toBe('Add an after photo before closing.');
  });

  it('shows the photo reason before the costs reason, as it is fixed outside the dialog', () => {
    const close = ticketActions(ticket({ status: 'FOR_VERIFICATION', can: ADMIN, moves: [{ ...VERIFY, needs: 'costs', blockedBy: 'afterPhoto' }] }));
    expect(close.blocked).toBe('Add an after photo before closing.');
  });

  it('holds Start work while photos are still uploading, and nothing else', () => {
    expect(ticketActions(ticket({ status: 'ASSIGNED', can: WORKER, moves: [START] }), false, true).blocked).toBe(PHOTOS_UPLOADING_REASON);
    expect(ticketActions(ticket({ status: 'IN_PROGRESS', can: WORKER, moves: [SEND] }), false, true).blocked).toBeNull();
  });
});

describe('the blocked reason link (spec 0024, AC-13)', () => {
  const SEND: TicketMove = { to: 'FOR_VERIFICATION', label: 'Send for verification', kind: 'forward', needs: null };

  it('passes the photo the move waits for along with its text', () => {
    expect(ticketActions(ticket({ status: 'ASSIGNED', can: WORKER, moves: [{ ...START, blockedBy: 'beforePhoto' }] })).blockedBy).toBe('beforePhoto');
    expect(ticketActions(ticket({ status: 'IN_PROGRESS', can: WORKER, moves: [{ ...SEND, blockedBy: 'afterPhoto' }] })).blockedBy).toBe('afterPhoto');
  });

  it('leaves costs, uploading and finished tickets without one', () => {
    const close = ticketActions(ticket({ status: 'FOR_VERIFICATION', can: ADMIN, moves: [{ ...VERIFY, needs: 'costs' }] }));
    expect(close.blocked).not.toBeNull();
    expect(close.blockedBy).toBeNull();
    const uploading = ticketActions(ticket({ status: 'ASSIGNED', can: WORKER, moves: [{ ...START, blockedBy: 'beforePhoto' }] }), false, true);
    expect(uploading.blocked).toBe(PHOTOS_UPLOADING_REASON);
    expect(uploading.blockedBy).toBeNull();
    expect(ticketActions(ticket({ status: 'CLOSED' })).blockedBy).toBeNull();
  });
});

describe('unlocked finished tickets', () => {
  const checks = { count: 0, flags: [], issues: [] } as unknown as NonNullable<RepairTicket['verifyChecks']>;
  const CHIEF: TicketCan = { ...NONE, verify: true, assign: true };

  it('uses the review layout at For verification and on a locked Closed ticket only', () => {
    expect(usesReviewLayout(ticket({ status: 'FOR_VERIFICATION', verifyChecks: checks }), true, true)).toBe(true);
    expect(usesReviewLayout(ticket({ status: 'CLOSED', verifyChecks: checks }), true, true)).toBe(true);
    expect(usesReviewLayout(ticket({ status: 'CLOSED', isUnlocked: true, verifyChecks: checks }), true, true)).toBe(false);
    expect(usesReviewLayout(ticket({ status: 'CANCELLED', verifyChecks: checks }), true, true)).toBe(false);
    expect(usesReviewLayout(ticket({ status: 'CLOSED', verifyChecks: checks }), false, true)).toBe(false);
    expect(usesReviewLayout(ticket({ status: 'CLOSED', verifyChecks: checks }), true, false)).toBe(false);
    expect(usesReviewLayout(ticket({ status: 'CLOSED' }), true, true)).toBe(false);
  });

  it('offers Lock ticket only on an unlocked finished ticket, to whoever may unlock', () => {
    for (const status of ['CLOSED', 'CANCELLED'] as const) {
      expect(canLockAgain(ticket({ status, isUnlocked: true, can: ADMIN }))).toBe(true);
      expect(canLockAgain(ticket({ status, isUnlocked: false, can: ADMIN }))).toBe(false);
      expect(canLockAgain(ticket({ status, isUnlocked: true, can: CHIEF }))).toBe(false);
    }
    expect(canLockAgain(ticket({ status: 'IN_PROGRESS', isUnlocked: true, can: ADMIN }))).toBe(false);
  });

  it('links read only mode to the editable view whenever an edit, Unlock or Lock applies', () => {
    const view = (t: RepairTicket) => hasEditableView(t, ticketActions(t));
    // Locked: Unlock is the way in for an Admin; nothing for a Chief
    expect(view(ticket({ status: 'CLOSED', can: ADMIN }))).toBe(true);
    expect(view(ticket({ status: 'CLOSED', can: CHIEF }))).toBe(false);
    // Unlocked: no move button, but Lock and the edits apply
    expect(view(ticket({ status: 'CLOSED', isUnlocked: true, can: ADMIN }))).toBe(true);
    expect(view(ticket({ status: 'CLOSED', isUnlocked: true, can: CHIEF }))).toBe(true);
    expect(
      view(
        ticket({
          status: 'CLOSED',
          isUnlocked: true,
          can: { ...NONE, verify: true },
          timeLog: { can: { clock: false, manage: true } } as RepairTicket['timeLog'],
        }),
      ),
    ).toBe(true);
    expect(view(ticket({ status: 'CLOSED', isUnlocked: true, can: { ...NONE, verify: true } }))).toBe(false);
    // Open: an edit right alone is enough
    expect(view(ticket({ status: 'ASSIGNED', can: { ...NONE, edit: true }, moves: [] }))).toBe(true);
    expect(view(ticket({ status: 'ASSIGNED', can: NONE, moves: [] }))).toBe(false);
  });

  it('drops mode=readonly on unlock while keeping other search params (F2)', () => {
    const input = new URLSearchParams('mode=readonly&tab=timeline');
    const next = dropReadOnlyMode(input);
    expect(next.toString()).toBe('tab=timeline');
    expect(input.toString()).toBe('mode=readonly&tab=timeline');
    expect(dropReadOnlyMode(new URLSearchParams('mode=readonly')).toString()).toBe('');
    expect(dropReadOnlyMode(new URLSearchParams('mode=other&x=1')).toString()).toBe('mode=other&x=1');
  });

  it('uses the exact unlock, banner and costs-confirm copy (F4)', () => {
    expect(UNLOCK_DESCRIPTION).toBe(
      'Unlocking lets you correct the details, issues, mechanics, time and costs. Each change asks for a reason. Saving costs, or Lock ticket, locks it again.',
    );
    expect(UNLOCKED_NOTE).toBe("Unlocked for editing. Lock it again when you're done; saving costs also locks it.");
    expect(SAVE_COSTS_LOCK_DESCRIPTION).toBe('Saving costs locks the ticket again. Make your other changes first.');
  });
});
