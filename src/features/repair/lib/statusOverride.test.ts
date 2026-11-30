import { describe, expect, it } from 'vitest';
import { overrideConsequences, overrideTargets, statusOverrideSchema } from './statusOverride';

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
  it('says a reopen reopens, and that VMMS shows the truck only when linked', () => {
    const closed = { status: 'CLOSED' as const, mechanics: one, dueAt: FUTURE };
    expect(overrideConsequences(closed, 'IN_PROGRESS', NOW, true)).toEqual(['Reopens the ticket.', 'VMMS will show the truck Under Repair again.']);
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
