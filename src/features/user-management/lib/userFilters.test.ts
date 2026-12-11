import { describe, expect, it } from 'vitest';
import type { MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import {
  clearedFilters,
  DEFAULT_USER_LIST,
  hasActiveFilters,
  knownGarages,
  matchesUserFilters,
  nextSort,
  patchUserListState,
  peopleCount,
  readUserListState,
  tabOf,
  writeUserListState,
  type UserListState,
} from './userFilters';
import { garageText, hasNoGarage, matchesGarages, noGarageChipText, noGarageCount, personGarages } from './personGarages';
import { sortRows, type SortFacts } from './workSort';

// Spec 0050: the URL contract, the Garage rule, the no garage count and the sort keys (AC-1 to AC-6, AC-11).

const read = (query: string) => readUserListState(new URLSearchParams(query));
const write = (patch: Partial<UserListState>) => writeUserListState({ ...DEFAULT_USER_LIST, ...patch }).toString();

function person(overrides: Partial<TeamMember> = {}): TeamMember {
  return {
    id: 'u1',
    name: 'Test Person',
    email: 'test@example.com',
    picture: null,
    roles: [{ role: 'MECHANIC', system: 'VRMS' }],
    temporaryRoles: [],
    isActive: true,
    deleted: false,
    ...overrides,
  };
}

const MARIKINA = { id: 'g-mar', name: 'Marikina' };
const STA_ROSA = { id: 'g-sta', name: 'Sta. Rosa' };

function workRow(authUserId: string, extra: Partial<MechanicWorkload> = {}): MechanicWorkload {
  return { authUserId, total: 0, byStatus: {}, occupied: false, assignable: true, garage: null, ...extra };
}

describe('URL contract (AC-5)', () => {
  it('leaves every default out', () => {
    expect(write({})).toBe('');
    expect(read('')).toEqual(DEFAULT_USER_LIST);
  });

  it('round trips multi values, tab, sort and page', () => {
    const state: UserListState = {
      tab: 'active',
      search: 'ana',
      roles: ['MECHANIC', 'CHIEF_MECHANIC'],
      garages: ['g-mar', 'none'],
      work: 'free',
      sort: 'work',
      dir: 'asc',
      page: 2,
    };
    const params = writeUserListState(state);
    expect(params.get('role')).toBe('MECHANIC,CHIEF_MECHANIC');
    expect(params.get('garage')).toBe('g-mar,none');
    expect(readUserListState(params)).toEqual(state);
  });

  it('writes dir only when it is not the sort key default', () => {
    expect(write({ sort: 'work', dir: 'desc' })).toBe('sort=work');
    expect(write({ sort: 'name', dir: 'desc' })).toBe('dir=desc');
    expect(read('sort=work').dir).toBe('desc');
    expect(read('sort=role').dir).toBe('asc');
  });

  it('reads the old ?garages=none as the No garage view, and writes it the new way', () => {
    const state = read('garages=none');
    expect(state.garages).toEqual(['none']);
    expect(writeUserListState(state).toString()).toBe('garage=none');
    expect(read('garages=x').garages).toEqual([]);
    expect(read('garage=g-sta&garages=none').garages).toEqual(['g-sta']);
  });

  it('reads bad values as their defaults', () => {
    const state = read('status=locked&role=mechanic,TOO-LONG&garage=%3Cx%3E&work=lazy&sort=email&dir=up&page=0');
    expect(state).toEqual(DEFAULT_USER_LIST);
    expect(read('status=active').tab).toBe('active');
    expect(read('role=' + 'A'.repeat(41)).roles).toEqual([]);
    expect(read('page=2.5').page).toBe(1);
  });

  it('keeps the good parts of a list and drops repeats', () => {
    expect(read('role=MECHANIC,bad,MECHANIC,ADMIN').roles).toEqual(['MECHANIC', 'ADMIN']);
  });

  it('ignores Work and the Work sort outside Active (AC-1)', () => {
    const state = read('status=inactive&work=free&sort=work');
    expect(state.work).toBe('all');
    expect(state.sort).toBe('name');
    expect(state.dir).toBe('asc');
    expect(write({ tab: 'deleted', work: 'free', sort: 'work', dir: 'desc' })).toBe('status=deleted&dir=desc');
  });

  it('goes back to page 1 on a filter, tab or sort change, and keeps the state on a no-op', () => {
    const at3 = { ...DEFAULT_USER_LIST, page: 3 };
    expect(patchUserListState(at3, { roles: ['ADMIN'] }).page).toBe(1);
    expect(patchUserListState(at3, { tab: 'inactive' }).page).toBe(1);
    expect(patchUserListState(at3, { sort: 'role' }).page).toBe(1);
    expect(patchUserListState(at3, { roles: [] })).toBe(at3);
  });

  it('keeps Search, Role and Garage across tabs (AC-1)', () => {
    const state = { ...DEFAULT_USER_LIST, search: 'ana', roles: ['ADMIN'], garages: ['none'] };
    const next = patchUserListState(state, { tab: 'deleted' });
    expect(next).toMatchObject({ search: 'ana', roles: ['ADMIN'], garages: ['none'], tab: 'deleted' });
  });

  it('flips the sorted header, and starts another at its default (AC-6)', () => {
    expect(nextSort({ sort: 'name', dir: 'asc' }, 'name')).toEqual({ sort: 'name', dir: 'desc' });
    expect(nextSort({ sort: 'name', dir: 'asc' }, 'work')).toEqual({ sort: 'work', dir: 'desc' });
    expect(nextSort({ sort: 'work', dir: 'desc' }, 'garage')).toEqual({ sort: 'garage', dir: 'asc' });
  });

  it('drops garage ids the list does not hold, keeping No garage', () => {
    expect(knownGarages(['g-mar', 'gone', 'none'], ['g-mar', 'g-sta'])).toEqual(['g-mar', 'none']);
  });

  it('counts filters for Clear all, and clears them but not the tab or sort', () => {
    expect(hasActiveFilters(DEFAULT_USER_LIST)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_USER_LIST, work: 'free' })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_USER_LIST, tab: 'inactive', work: 'free' })).toBe(false);
    const cleared = clearedFilters({ ...DEFAULT_USER_LIST, tab: 'inactive', sort: 'role', roles: ['ADMIN'], search: 'x', page: 4 });
    expect(cleared).toMatchObject({ tab: 'inactive', sort: 'role', roles: [], search: '', page: 1 });
  });
});

describe('tabs (AC-1)', () => {
  it('puts each person in exactly one tab, deleted winning over inactive', () => {
    expect(tabOf(person())).toBe('active');
    expect(tabOf(person({ isActive: false }))).toBe('inactive');
    expect(tabOf(person({ isActive: false, deleted: true }))).toBe('deleted');
  });

  it('words the live count', () => {
    expect(peopleCount(1)).toBe('1 person');
    expect(peopleCount(1284)).toBe('1,284 people');
  });
});

describe('filters combine (AC-2)', () => {
  const facts = { garages: { kind: 'all' as const }, work: 'free' as const };

  it('matches name or email ignoring case', () => {
    const state = { ...DEFAULT_USER_LIST, search: 'TEST@' };
    expect(matchesUserFilters(person(), state, facts)).toBe(true);
    expect(matchesUserFilters(person(), { ...state, search: 'nobody' }, facts)).toBe(false);
  });

  it('ORs inside Role and only reads VRMS roles', () => {
    const state = { ...DEFAULT_USER_LIST, roles: ['ADMIN', 'MECHANIC'] };
    expect(matchesUserFilters(person(), state, facts)).toBe(true);
    expect(matchesUserFilters(person({ roles: [{ role: 'MECHANIC', system: 'VMMS' }] }), state, facts)).toBe(false);
  });

  it('ANDs across filters', () => {
    const state = { ...DEFAULT_USER_LIST, roles: ['MECHANIC'], work: 'occupied' as const };
    expect(matchesUserFilters(person(), state, facts)).toBe(false);
    expect(matchesUserFilters(person(), state, { ...facts, work: 'occupied' })).toBe(true);
  });

  it('ignores Work outside Active and before the workload lands (AC-11)', () => {
    const state = { ...DEFAULT_USER_LIST, work: 'occupied' as const };
    expect(matchesUserFilters(person(), { ...state, tab: 'inactive' }, facts)).toBe(true);
    expect(matchesUserFilters(person(), state, { ...facts, work: null }, false)).toBe(true);
    expect(matchesUserFilters(person(), state, { ...facts, work: null })).toBe(false);
  });
});

describe('Garage rule (AC-3)', () => {
  const workload = new Map([
    ['mech', workRow('mech', { garage: STA_ROSA })],
    ['homeless', workRow('homeless')],
  ]);

  it('shows a limited person the garages they can see, sorted', () => {
    const view = personGarages(person({ limited: true, garages: [STA_ROSA, MARIKINA] }), workload);
    expect(garageText(view)).toBe('Marikina, Sta. Rosa');
    expect(garageText(personGarages(person({ limited: true, garages: [] }), workload))).toBe('No garage');
  });

  it('shows a roster person who is not limited their home garage', () => {
    expect(garageText(personGarages(person({ id: 'mech' }), workload))).toBe('Sta. Rosa');
    expect(garageText(personGarages(person({ id: 'homeless' }), workload))).toBe('No garage');
  });

  it('shows an unlimited person off the roster all garages', () => {
    expect(garageText(personGarages(person({ id: 'admin' }), workload))).toBe('All garages');
  });

  it('reads a person who is not limited as unknown until the workload lands (AC-11)', () => {
    expect(personGarages(person({ id: 'mech' }), null)).toEqual({ kind: 'unknown' });
    expect(garageText({ kind: 'unknown' })).toBeNull();
    expect(garageText(personGarages(person({ limited: true, garages: [MARIKINA] }), null))).toBe('Marikina');
  });

  it('matches the filter with OR, All garages holding every named garage but not No garage', () => {
    expect(matchesGarages({ kind: 'list', garages: [MARIKINA] }, ['g-sta', 'g-mar'])).toBe(true);
    expect(matchesGarages({ kind: 'list', garages: [] }, ['none'])).toBe(true);
    expect(matchesGarages({ kind: 'list', garages: [MARIKINA] }, ['none'])).toBe(false);
    expect(matchesGarages({ kind: 'all' }, ['g-sta'])).toBe(true);
    expect(matchesGarages({ kind: 'all' }, ['none'])).toBe(false);
    expect(matchesGarages({ kind: 'unknown' }, ['g-sta'])).toBe(false);
    expect(matchesGarages({ kind: 'unknown' }, [])).toBe(true);
  });

  it('counts active people with no garage, roster people without a home garage included (AC-4)', () => {
    const users = [
      person({ id: 'homeless' }),
      person({ id: 'mech' }),
      person({ id: 'lim', limited: true, garages: [] }),
      person({ id: 'gone', limited: true, garages: [], isActive: false }),
      person({ id: 'admin' }),
    ];
    expect(noGarageCount(users, workload)).toBe(2);
    expect(hasNoGarage(person({ id: 'homeless' }), null)).toBe(false);
    expect(noGarageChipText(1)).toBe('1 person has no garage');
    expect(noGarageChipText(3)).toBe('3 people have no garage');
  });
});

describe('sort keys (AC-6)', () => {
  const row = (name: string, extra: Partial<SortFacts> = {}, email = `${name.toLowerCase()}@x.com`): SortFacts & { id: string } => ({
    id: name,
    user: { name, email, isActive: true, deleted: false },
    roleLabel: 'Mechanic',
    garages: { kind: 'all' },
    ...extra,
  });
  const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

  it('sorts names ignoring accents and case, then email', () => {
    const rows = [row('émile'), row('Bea'), row('Ana', {}, 'b@x.com'), { ...row('ana', {}, 'a@x.com'), id: 'ana2' }];
    expect(ids(sortRows(rows, 'name', 'asc'))).toEqual(['ana2', 'Ana', 'Bea', 'émile']);
    expect(ids(sortRows(rows, 'name', 'desc'))).toEqual(['émile', 'Bea', 'Ana', 'ana2']);
  });

  it('sorts roles by label, ties on name', () => {
    const rows = [row('Cy', { roleLabel: 'Mechanic' }), row('Al', { roleLabel: 'Mechanic' }), row('Bo', { roleLabel: 'Admin' })];
    expect(ids(sortRows(rows, 'role', 'asc'))).toEqual(['Bo', 'Al', 'Cy']);
    expect(ids(sortRows(rows, 'role', 'desc'))).toEqual(['Al', 'Cy', 'Bo']);
  });

  it('sorts garages by the first name, All garages after named, No garage last', () => {
    const rows = [
      row('None', { garages: { kind: 'list', garages: [] } }),
      row('All', { garages: { kind: 'all' } }),
      row('Sta', { garages: { kind: 'list', garages: [STA_ROSA] } }),
      row('Both', { garages: { kind: 'list', garages: [MARIKINA, STA_ROSA] } }),
      row('Mar', { garages: { kind: 'list', garages: [MARIKINA] } }),
    ];
    expect(ids(sortRows(rows, 'garage', 'asc'))).toEqual(['Both', 'Mar', 'Sta', 'All', 'None']);
  });

  it('sorts Work by overdue, then open, then Occupied, then name; off roster always after', () => {
    const rows = [
      row('Off'),
      row('Free0', { work: { total: 0, occupied: false, overdue: 0 } }),
      row('Busy6', { work: { total: 6, occupied: true, overdue: 1 } }),
      row('Busy2', { work: { total: 2, occupied: true, overdue: 0 } }),
      row('Free2', { work: { total: 2, occupied: false, overdue: 0 } }),
      row('Late', { work: { total: 3, occupied: false, overdue: 2 } }),
      row('Gone', { work: { total: 9, occupied: true, overdue: 5 }, user: { name: 'Gone', email: 'g@x.com', isActive: false, deleted: false } }),
    ];
    expect(ids(sortRows(rows, 'work', 'desc'))).toEqual(['Late', 'Busy6', 'Busy2', 'Free2', 'Free0', 'Gone', 'Off']);
    expect(ids(sortRows(rows, 'work', 'asc'))).toEqual(['Free0', 'Free2', 'Busy2', 'Busy6', 'Late', 'Gone', 'Off']);
  });

  it('reads a missing overdue as 0 (AC-28)', () => {
    const rows = [row('B', { work: { total: 1, occupied: false } }), row('A', { work: { total: 1, occupied: false, overdue: 0 } })];
    expect(ids(sortRows(rows, 'work', 'desc'))).toEqual(['A', 'B']);
  });
});
