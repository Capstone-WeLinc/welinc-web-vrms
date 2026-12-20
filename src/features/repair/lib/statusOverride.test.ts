import { describe, expect, it } from 'vitest';
import { isBlockedTarget, overrideConsequences, overrideTargets, reopenBlock, reopenBlockText, statusOverrideSchema } from './statusOverride';

const NOW = Date.parse('2026-12-01T08:00:00.000Z');
const PAST = '2026-11-30T08:00:00.000Z';
const FUTURE = '2026-12-05T08:00:00.000Z';
const one = [{ id: 'm1', name: 'Jun Dela Cruz' }];

describe('overrideTargets (spec 0033, AC-2)', () => {
  it('never offers the current status, and Open only with no mechanic', () => {
    expect(overrideTargets({ status: 'CLOSED', mechanics: [], dueAt: null })).toEqual(['OPEN', 'IN_PROGRESS', 'FOR_VERIFICATION', 'CANCELLED']);
  });

  it('offers Assigned only with a mechanic, and never the side statuses', () => {
    expect(overrideTargets({ status: 'ON_HOLD', mechanics: one, dueAt: null })).toEqual(['ASSIGNED', 'IN_PROGRESS', 'FOR_VERIFICATION', 'CLOSED', 'CANCELLED']);
  });
});

describe('overrideConsequences (spec 0033, AC-10)', () => {
  it('says a reopen reopens, and that VMMMS shows the truck only when linked', () => {
    const closed = { status: 'CLOSED' as const, mechanics: one, dueAt: FUTURE };
    expect(overrideConsequences(closed, 'IN_PROGRESS', NOW, true)).toEqual(['Reopens the ticket.', 'VMMMS will show the truck Under Repair again.']);
    expect(overrideConsequences(closed, 'IN_PROGRESS', NOW, false)).toEqual(['Reopens the ticket.']);
    // Closed to Cancelled is no reopen
    expect(overrideConsequences(closed, 'CANCELLED', NOW, true)).toEqual([]);
  });

  it('warns a close skips the check, and an open status past its date shows Overdue', () => {
    expect(overrideConsequences({ status: 'IN_PROGRESS', mechanics: one, dueAt: PAST }, 'CLOSED', NOW, true)).toEqual(['Closes without a Chief’s check.']);
    expect(overrideConsequences({ status: 'CANCELLED', mechanics: [], dueAt: PAST }, 'OPEN', NOW, false)).toEqual([
      'Reopens the ticket.',
      'This ticket will show Overdue. Change the due date after.',
    ]);
  });
});

describe('statusOverrideSchema (spec 0033, AC-2)', () => {
  it('needs a status and a 5 to 500 character reason after trimming', () => {
    expect(statusOverrideSchema.safeParse({ status: 'OPEN', reason: '  abcd  ' }).success).toBe(false);
    expect(statusOverrideSchema.safeParse({ status: 'ON_HOLD', reason: 'Wrong status' }).success).toBe(false);
    expect(statusOverrideSchema.safeParse({ status: 'OPEN', reason: 'x'.repeat(501) }).success).toBe(false);
    expect(statusOverrideSchema.parse({ status: 'OPEN', reason: '  Closed by mistake ' })).toEqual({ status: 'OPEN', reason: 'Closed by mistake' });
  });
});

describe('reopenBlock (spec 0033, AC-12)', () => {
  const other = { id: 't2', repairNumber: 'REP-20261201-0002' };

  it('blocks a finished ticket whose truck has another open ticket, or left the fleet first', () => {
    expect(reopenBlock({ status: 'CLOSED', truckInFleet: true, vehicleOpenTicket: other })).toEqual({ kind: 'open', ticket: other });
    expect(reopenBlock({ status: 'CANCELLED', truckInFleet: false, vehicleOpenTicket: other })).toEqual({ kind: 'inactive' });
  });

  it('never blocks an open ticket, or a finished one on a free truck', () => {
    expect(reopenBlock({ status: 'IN_PROGRESS', truckInFleet: false, vehicleOpenTicket: other })).toBeNull();
    expect(reopenBlock({ status: 'CLOSED', truckInFleet: true, vehicleOpenTicket: null })).toBeNull();
    // An older response without the fields reads as allowed; the server still checks
    expect(reopenBlock({ status: 'CLOSED' })).toBeNull();
  });

  it('greys out only the open statuses, so Closed and Cancelled stay', () => {
    const block = { kind: 'inactive' } as const;
    expect(['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'FOR_VERIFICATION'].every((to) => isBlockedTarget(block, to as never))).toBe(true);
    expect(isBlockedTarget(block, 'CANCELLED')).toBe(false);
    expect(isBlockedTarget(block, 'CLOSED')).toBe(false);
    expect(isBlockedTarget(null, 'IN_PROGRESS')).toBe(false);
  });

  it('words the line as the server does', () => {
    const { before, after } = reopenBlockText({ kind: 'open', ticket: other });
    expect(`${before}${other.repairNumber}${after}`).toBe('This truck already has an open repair, REP-20261201-0002. Close or cancel it first.');
    expect(reopenBlockText({ kind: 'inactive' }).before).toBe('This truck is no longer in the active fleet, so this ticket can’t reopen.');
  });
});
