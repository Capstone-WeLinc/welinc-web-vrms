import { describe, expect, it } from 'vitest';
import type { MechanicOption, MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { crewOf, showsCrew } from './crew';
import { reassignAllToast, reasonText, runOneByOne, suggestReassignments, takesOffText, tryLeftText, type RowResult } from './reassignAll';

// Spec 0050: the Reassign all rule (AC-18, AC-19) and the crew (AC-20).

const MAR = { id: 'g-mar', name: 'Marikina' };
const STA = { id: 'g-sta', name: 'Sta. Rosa' };

function person(id: string, overrides: Partial<TeamMember> = {}): TeamMember {
  return { id, name: id, email: `${id}@x.com`, picture: null, roles: [], temporaryRoles: [], isActive: true, deleted: false, ...overrides };
}
const row = (authUserId: string, extra: Partial<MechanicWorkload> = {}): MechanicWorkload => ({
  authUserId,
  total: 0,
  byStatus: {},
  occupied: false,
  assignable: true,
  garage: MAR,
  overdue: 0,
  ...extra,
});

describe('crewOf (AC-20)', () => {
  const lead = person('lead', { limited: true, garages: [MAR] });
  const users = [lead, person('a'), person('b'), person('c'), person('d'), person('e'), person('f', { isActive: false }), person('g')];
  const workload = new Map([
    ['lead', row('lead', { isLead: true })],
    ['a', row('a', { total: 1 })],
    ['b', row('b', { total: 3, occupied: true, overdue: 1 })],
    ['c', row('c', { garage: STA })],
    ['d', row('d', { garage: null })],
    ['e', row('e', { assignable: false })],
    ['f', row('f')],
    ['g', row('g', { total: 2, occupied: true })],
  ]);

  it('takes active, assignable mechanics in the garages the lead sees, busiest first, with counts', () => {
    const crew = crewOf(lead, users, workload);
    expect(crew.members.map((m) => m.user.id)).toEqual(['b', 'g', 'a']);
    expect([crew.free, crew.occupied]).toEqual([1, 2]);
  });

  it('takes every garage for an unlimited lead, never someone with no home garage', () => {
    const crew = crewOf(person('lead'), users, workload);
    expect(crew.members.map((m) => m.user.id)).toEqual(['b', 'g', 'a', 'c']);
  });

  it('words an empty crew for each kind of lead', () => {
    const none = new Map([['lead', row('lead', { isLead: true })]]);
    expect(crewOf(lead, [lead], none).emptyText).toBe('No mechanics have a home garage in Marikina yet.');
    expect(crewOf(person('lead'), [lead], none).emptyText).toBe('No mechanics have a home garage yet.');
    expect(crewOf(person('lead', { limited: true, garages: [] }), [lead], none).emptyText).toBe('Give them a garage to see their crew.');
  });

  it('shows a crew only for an active lead', () => {
    expect(showsCrew(lead, row('lead', { isLead: true }))).toBe(true);
    expect(showsCrew(lead, row('lead'))).toBe(false);
    expect(showsCrew(person('x', { isActive: false }), row('x', { isLead: true }))).toBe(false);
    expect(showsCrew(lead, undefined)).toBe(false);
  });
});

const mech = (id: string, garage: typeof MAR | null, busy: boolean, openCount: number): MechanicOption => ({ id, name: id, garage, busy, openCount, isAvailable: openCount === 0 });
const ticket = (id: string, garageId = 'g-mar', on: string[] = ['me']) => ({ id, garageId, mechanics: on.map((m) => ({ id: m, name: m })) });

describe('suggestReassignments (AC-18)', () => {
  it('picks free first, then the ticket garage, then the fewest open counting this list', () => {
    const mechanics = [mech('busyHere', MAR, true, 0), mech('freeAway', STA, false, 0), mech('freeHere', MAR, false, 2), mech('me', MAR, false, 0)];
    const out = suggestReassignments([ticket('t1'), ticket('t2'), ticket('t3')], mechanics, 'me');
    expect(out.map((s) => s.mechanic?.id)).toEqual(['freeHere', 'freeAway', 'busyHere']);
    expect(out.map((s) => s.reason)).toEqual(['this garage, free, 2 open', 'Sta. Rosa, free, no open tickets', 'this garage, occupied, 0 open']);
  });

  it('counts what the list already gave someone, and says so', () => {
    const mechanics = [mech('only', MAR, false, 0)];
    const out = suggestReassignments([ticket('t1'), ticket('t2')], mechanics, 'me');
    expect(out.map((s) => s.mechanic?.id)).toEqual(['only', 'only']);
    expect(out[1].reason).toBe('this garage, gets 2 here');
  });

  it('never suggests someone already on the ticket, or the person', () => {
    const mechanics = [mech('ana', MAR, false, 0), mech('ben', MAR, false, 1)];
    const out = suggestReassignments([ticket('t1', 'g-mar', ['me', 'ana'])], mechanics, 'me');
    expect(out[0].mechanic?.id).toBe('ben');
  });

  it('keeps a ticket on the person when nobody is left', () => {
    const out = suggestReassignments([ticket('t1', 'g-mar', ['me', 'ana'])], [mech('ana', MAR, false, 0), mech('me', MAR, false, 0)], 'me');
    expect(out[0]).toEqual({ ticketId: 't1', mechanic: null, reason: 'No one available' });
  });

  it('breaks a full tie on name', () => {
    const out = suggestReassignments([ticket('t1')], [mech('zed', MAR, false, 0), mech('amy', MAR, false, 0)], 'me');
    expect(out[0].mechanic?.id).toBe('amy');
  });

  it('words the reason for a mechanic with no home garage', () => {
    expect(reasonText(mech('x', null, true, 3), { garageId: 'g-mar' }, 0)).toBe('no home garage, occupied, 3 open');
  });
});

describe('Reassign all words (AC-18, AC-19)', () => {
  it('says what the footer and the toast say', () => {
    expect(takesOffText('Carlo Santos', 5)).toBe('Takes Carlo Santos off 5 tickets');
    expect(takesOffText('Carlo Santos', 1)).toBe('Takes Carlo Santos off 1 ticket');
    expect(reassignAllToast('Carlo Santos', 5, 5)).toEqual({ type: 'success', text: 'Moved 5 tickets off Carlo Santos' });
    expect(reassignAllToast('Carlo Santos', 4, 5)).toEqual({ type: 'warning', text: 'Moved 4 of 5. 1 couldn’t move.' });
  });
});

describe('runOneByOne (AC-19)', () => {
  it('saves one at a time in order, reports each row, and counts what moved', async () => {
    const order: string[] = [];
    let inFlight = 0;
    const results: Record<string, RowResult> = {};
    const moved = await runOneByOne(
      [{ id: 't1' }, { id: 't2' }, { id: 't3' }],
      async (t) => {
        inFlight += 1;
        expect(inFlight).toBe(1);
        order.push(t.id);
        await Promise.resolve();
        inFlight -= 1;
        if (t.id === 't2') throw new Error('stale');
      },
      (_err, t) => `${t.id} changed`,
      (id, r) => {
        results[id] = r;
      },
    );
    expect(order).toEqual(['t1', 't2', 't3']);
    expect(moved).toBe(2);
    expect(results).toEqual({ t1: { kind: 'moved' }, t2: { kind: 'failed', reason: 't2 changed' }, t3: { kind: 'moved' } });
    expect(tryLeftText(1)).toBe('Try the 1 left');
  });
});
