import { describe, expect, it } from 'vitest';
import type { MechanicOpenTicket, MechanicOption, MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { canSeeEffect, canUndo, savedText, stillListed, type GarageSave } from './garageUndo';
import { personGarages } from './personGarages';
import { factsText, summaryFacts } from './summaryFacts';
import { dueState, dueWords, moreElsewhereText, pickerGroups, withText, workLine } from './ticketRows';

// Spec 0050: the person dialog's summary line (AC-13), ticket rows (AC-14, AC-16), Undo (AC-22)
// and when a refetch closes the dialog (AC-24).

// Thu Dec 10, 2026 09:00 in Manila
const NOW = new Date('2026-12-10T01:00:00Z');
const MARIKINA = { id: 'g-mar', name: 'Marikina' };
const STA = { id: 'g-sta', name: 'Sta. Rosa' };
const PUL = { id: 'g-pul', name: 'Pulilan' };

function person(overrides: Partial<TeamMember> = {}): TeamMember {
  return {
    id: 'u1',
    name: 'Carlo Santos',
    email: 'carlo@x.com',
    picture: null,
    roles: [{ role: 'MECHANIC', system: 'VRMS' }],
    temporaryRoles: [],
    isActive: true,
    deleted: false,
    ...overrides,
  };
}

const row = (extra: Partial<MechanicWorkload> = {}): MechanicWorkload => ({
  authUserId: 'u1',
  total: 6,
  byStatus: {},
  occupied: true,
  assignable: true,
  garage: MARIKINA,
  overdue: 1,
  ...extra,
});

function facts(user: TeamMember, wl: MechanicWorkload | undefined, tickets: Parameters<typeof summaryFacts>[0]['tickets'] = null) {
  const workload = new Map(wl ? [[user.id, wl]] : []);
  return factsText(summaryFacts({ user, row: wl, workloadReady: true, tickets, garages: personGarages(user, workload), now: NOW }));
}

const current = { ticketId: 't1', repairNumber: 'REP-1', plateNumber: 'NCV 3390', since: '2026-12-10T00:10:00Z' };

describe('summaryFacts (AC-13)', () => {
  it('says what an occupied mechanic is on', () => {
    expect(facts(person(), row(), { current, lastJobDoneAt: null })).toBe('Occupied on NCV 3390 since 08:10 · 6 open · 1 overdue');
  });

  it('says Occupied alone without current, and while the tickets load (AC-24)', () => {
    expect(facts(person(), row(), { current: null, lastJobDoneAt: null })).toBe('Occupied · 6 open · 1 overdue');
    expect(facts(person(), row(), null)).toBe('Occupied · 6 open · 1 overdue');
  });

  it('says when a free mechanic last finished a job, or that they have not', () => {
    const free = row({ occupied: false, total: 0, overdue: 0 });
    expect(facts(person(), free, { current: null, lastJobDoneAt: '2026-12-09T08:40:00Z' })).toBe('Free · last job done Yesterday 16:40');
    expect(facts(person(), free, { current: null, lastJobDoneAt: null })).toBe('Free · no finished jobs yet');
    expect(facts(person(), free, null)).toBe('Free');
  });

  it('leaves out what an older payload lacks (AC-28)', () => {
    const free = row({ occupied: false, total: 2, overdue: undefined });
    expect(facts(person(), free, { current: undefined } as never)).toBe('Free · 2 open');
  });

  it('dates an inactive mechanic and says where they were, counts included', () => {
    const user = person({ isActive: false, statusChangedAt: '2026-11-12T02:00:00Z' });
    expect(facts(user, row({ occupied: false, assignable: false, total: 3 }))).toBe('Deactivated Nov 12, 2026 · was at Marikina · 3 open · 1 overdue');
    expect(facts(person({ isActive: false }), row({ garage: null, total: 0, overdue: 0, assignable: false }))).toBe('Deactivated · was at no garage');
  });

  it('dates a deleted person and says they can be restored', () => {
    const user = person({ deleted: true, isActive: false, statusChangedAt: '2026-12-01T03:00:00Z', roles: [{ role: 'ADMIN', system: 'VRMS' }] });
    expect(facts(user, undefined)).toBe('Deleted Dec 1, 2026 · can be restored in the portal');
  });

  it('says an Admin sees every garage and when they were last active', () => {
    const admin = person({ roles: [{ role: 'ADMIN', system: 'VRMS' }], lastActiveAt: '2026-12-10T00:31:00Z' });
    expect(facts(admin, undefined)).toBe('Sees every garage · Last active Today 08:31');
    expect(facts({ ...admin, lastActiveAt: null }, undefined)).toBe('Sees every garage · Not active in VRMS yet');
  });

  it('lists the garages a limited person off the roster sees, or no garage', () => {
    const sup = person({ roles: [{ role: 'ADMIN', system: 'VRMS' }], limited: true, garages: [STA, PUL], lastActiveAt: null });
    expect(facts(sup, undefined)).toBe('Sees Pulilan, Sta. Rosa · Not active in VRMS yet');
    expect(facts({ ...sup, garages: [] }, undefined)).toBe('Sees no garage · Not active in VRMS yet');
  });

  it('marks a lead with a temporary role', () => {
    const lead = person({ limited: true, garages: [MARIKINA], temporaryRoles: ['CHIEF_MECHANIC'] });
    expect(facts(lead, row({ occupied: false, total: 0, overdue: 0, isLead: true }), { current: null, lastJobDoneAt: null })).toBe(
      'Sees Marikina · Temporary role · Free · no finished jobs yet',
    );
  });

  it('leaves roster facts and Last active out until the workload lands', () => {
    const user = person({ lastActiveAt: null });
    expect(factsText(summaryFacts({ user, row: undefined, workloadReady: false, tickets: null, garages: { kind: 'unknown' }, now: NOW }))).toBe('');
  });

  it('marks the overdue part red', () => {
    const list = summaryFacts({ user: person(), row: row(), workloadReady: true, tickets: null, garages: { kind: 'all' }, now: NOW });
    expect(list.find((f) => f.key === 'overdue')?.parts[0].danger).toBe(true);
  });
});

const ticket = (extra: Partial<MechanicOpenTicket> = {}): MechanicOpenTicket => ({
  id: 't1',
  repairNumber: 'REP-20261205-8A1C',
  repairStatus: 'ASSIGNED',
  updatedAt: '2026-12-09T00:00:00Z',
  plateNumber: 'NCV 3390',
  mechanics: [{ id: 'm-me', name: 'Carlo Santos' }],
  work: 'Brake fluid leak',
  issueCount: 3,
  dueAt: '2026-12-12T08:00:00Z',
  overdue: false,
  garageId: 'g-mar',
  ...extra,
});

describe('ticket rows (AC-14)', () => {
  it('leads with the work and counts the other issues', () => {
    expect(workLine(ticket())).toEqual({ work: 'Brake fluid leak', more: 2 });
    expect(workLine(ticket({ issueCount: 1 }))).toEqual({ work: 'Brake fluid leak', more: 0 });
  });

  it('falls back to the plate first with no issue or an older payload (AC-28)', () => {
    expect(workLine(ticket({ work: null, issueCount: 0 }))).toBeNull();
    expect(workLine(ticket({ work: undefined }))).toBeNull();
  });

  it('names co-workers like the rest of the app', () => {
    const me = { id: 'm-me', name: 'Carlo Santos' };
    expect(withText(ticket(), 'm-me')).toBe('');
    expect(withText(ticket({ mechanics: [me, { id: 'a', name: 'Ana Cruz' }] }), 'm-me')).toBe('with Ana Cruz');
    const many = [me, ...['A', 'B', 'C', 'D'].map((n) => ({ id: n, name: n }))];
    expect(withText(ticket({ mechanics: many }), 'm-me')).toBe('with A, B and 2 more');
  });

  it('shows the due state, the year only outside this year', () => {
    expect(dueState(ticket(), NOW)).toEqual({ kind: 'due', date: 'Dec 12' });
    expect(dueState(ticket({ overdue: true, dueAt: '2026-12-09T08:00:00Z' }), NOW)).toEqual({ kind: 'overdue', date: 'Dec 9' });
    expect(dueState(ticket({ dueAt: '2027-01-04T08:00:00Z' }), NOW)).toEqual({ kind: 'due', date: 'Jan 4, 2027' });
    expect(dueState(ticket({ dueAt: null }), NOW)).toEqual({ kind: 'none' });
  });

  it('words the Reassign subtitle due part (AC-16)', () => {
    expect(dueWords(ticket({ overdue: true, dueAt: '2026-12-09T08:00:00Z' }), NOW)).toBe('overdue, was due Dec 9');
    expect(dueWords(ticket(), NOW)).toBe('due Dec 12');
    expect(dueWords(ticket({ dueAt: null }), NOW)).toBe('no due date');
  });

  it('counts tickets at other garages', () => {
    expect(moreElsewhereText(1)).toBe('1 more at another garage');
    expect(moreElsewhereText(3)).toBe('3 more at other garages');
  });
});

describe('Reassign picker order (AC-16)', () => {
  const m = (id: string, garage: typeof MARIKINA | null, busy: boolean, openCount: number): MechanicOption => ({
    id,
    name: id,
    garage,
    busy,
    openCount,
    isAvailable: openCount === 0,
  });
  const list = [m('busyHere', MARIKINA, true, 0), m('freeHere2', MARIKINA, false, 2), m('freeHere0', MARIKINA, false, 0), m('away', STA, false, 0), m('m-me', MARIKINA, false, 0)];

  it('lists the ticket garage first, free before occupied, then other garages, leaving out who is on it', () => {
    const groups = pickerGroups(list, ticket());
    expect(groups.map((g) => g.label)).toEqual(['Marikina · free first', 'Other garages']);
    expect(groups[0].mechanics.map((x) => x.id)).toEqual(['freeHere0', 'freeHere2', 'busyHere']);
    expect(groups[1].mechanics.map((x) => x.id)).toEqual(['away']);
  });

  it('searches by name', () => {
    expect(pickerGroups(list, ticket(), 'AWA').flatMap((g) => g.mechanics.map((x) => x.id))).toEqual(['away']);
  });

  it('searches by email too (QA)', () => {
    const withEmail = list.map((x) => (x.id === 'busyHere' ? { ...x, email: 'r.santos@welinc.ph' } : x));
    expect(pickerGroups(withEmail, ticket(), 'R.SANTOS').flatMap((g) => g.mechanics.map((x) => x.id))).toEqual(['busyHere']);
  });

  it('makes one group when the ticket garage is unknown', () => {
    expect(pickerGroups(list, ticket({ garageId: undefined })).map((g) => g.label)).toEqual(['Mechanics']);
  });
});

describe('garage Undo (AC-22)', () => {
  const worksAt: GarageSave = { field: 'worksAt', before: null, wrote: STA };
  const canSee: GarageSave = { field: 'canSee', before: [MARIKINA], wrote: [MARIKINA, STA] };

  it('undoes while the value still matches what the save wrote', () => {
    expect(canUndo(worksAt, { worksAt: STA, canSee: [] })).toBe(true);
    expect(canUndo(canSee, { worksAt: null, canSee: [STA, MARIKINA] })).toBe(true);
  });

  it('writes nothing when the value changed since the save', () => {
    expect(canUndo(worksAt, { worksAt: PUL, canSee: [] })).toBe(false);
    expect(canUndo(worksAt, { worksAt: null, canSee: [] })).toBe(false);
    expect(canUndo(canSee, { worksAt: null, canSee: [MARIKINA] })).toBe(false);
    expect(canUndo(worksAt, { worksAt: undefined, canSee: undefined })).toBe(false);
  });

  it('undoes back to No garage', () => {
    const cleared: GarageSave = { field: 'worksAt', before: STA, wrote: null };
    expect(canUndo(cleared, { worksAt: null, canSee: [] })).toBe(true);
  });

  it('words the toast and the edit hint', () => {
    expect(savedText(worksAt)).toBe('Works at saved: Sta. Rosa');
    expect(savedText({ field: 'canSee', before: [STA], wrote: [] })).toBe('Can see saved: No garage');
    expect(canSeeEffect([STA], [STA, MARIKINA])).toBe('Adds Marikina: its tickets show in their lists.');
    expect(canSeeEffect([STA], [])).toBe('Removes Sta. Rosa: its tickets leave their lists. They will see only tickets assigned to them.');
    expect(canSeeEffect([STA], [STA])).toBe('');
  });
});

describe('refetch and the open dialog (AC-24)', () => {
  it('keeps the dialog while the person is still in the whole list, filtered out or not', () => {
    expect(stillListed('u1', [{ id: 'u1' }, { id: 'u2' }])).toBe(true);
    expect(stillListed('u1', [{ id: 'u2' }])).toBe(false);
  });
});
