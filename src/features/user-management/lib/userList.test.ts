import { describe, expect, it } from 'vitest';
import type { MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { DEFAULT_USER_LIST, type UserListState } from './userFilters';
import { buildUserList, rangeText } from './userList';

// Spec 0050: tabs and counts (AC-1), the no garage chip (AC-4), the fallback while the workload
// loads (AC-11) and an older backend without the new fields (AC-28).

function person(id: string, overrides: Partial<TeamMember> = {}): TeamMember {
  return {
    id,
    name: id,
    email: `${id}@x.com`,
    picture: null,
    roles: [{ role: 'MECHANIC', system: 'VRMS' }],
    temporaryRoles: [],
    isActive: true,
    deleted: false,
    ...overrides,
  };
}

const row = (authUserId: string, extra: Partial<MechanicWorkload> = {}): MechanicWorkload => ({
  authUserId,
  total: 0,
  byStatus: {},
  occupied: false,
  assignable: true,
  garage: { id: 'g1', name: 'Marikina' },
  ...extra,
});

const users = [
  person('busy'),
  person('free'),
  person('homeless'),
  person('admin', { roles: [{ role: 'ADMIN', system: 'VRMS' }] }),
  person('left', { isActive: false }),
  person('gone', { deleted: true, isActive: false }),
];
const workload = new Map([
  ['busy', row('busy', { total: 6, occupied: true, overdue: 1 })],
  ['free', row('free')],
  ['homeless', row('homeless', { garage: null })],
  ['left', row('left', { total: 2, assignable: false })],
]);

const build = (state: Partial<UserListState> = {}, wl: ReadonlyMap<string, MechanicWorkload> | null = workload) =>
  buildUserList({ users, workload: wl, state: { ...DEFAULT_USER_LIST, ...state }, roleLabel: (r) => r, garageIds: ['g1'] });
const ids = (list: TeamMember[]) => list.map((u) => u.id);

describe('tabs (AC-1)', () => {
  it('counts every tab ignoring the filters', () => {
    expect(build({ search: 'busy' }).counts).toEqual({ active: 4, inactive: 1, deleted: 1 });
  });

  it('never shows inactive or deleted people in Active', () => {
    expect(ids(build().rows)).toEqual(['admin', 'busy', 'free', 'homeless']);
    expect(ids(build({ tab: 'inactive' }).rows)).toEqual(['left']);
    expect(ids(build({ tab: 'deleted' }).rows)).toEqual(['gone']);
  });
});

describe('no garage chip (AC-4)', () => {
  it('counts active people with no garage in the Active tab only', () => {
    expect(build().noGarage).toBe(1);
    expect(build({ tab: 'inactive' }).noGarage).toBeNull();
  });

  it('shows pressed while the Garage filter is exactly No garage', () => {
    expect(build({ garages: ['none'] }).noGaragePressed).toBe(true);
    expect(build({ garages: ['none', 'g1'] }).noGaragePressed).toBe(false);
    expect(ids(build({ garages: ['none'] }).rows)).toEqual(['homeless']);
  });

  it('drops garage ids the list does not hold', () => {
    expect(build({ garages: ['g1', 'gone'] }).garages).toEqual(['g1']);
  });
});

describe('sort and Work in the list (AC-6)', () => {
  it('sorts by Work, busiest first, off roster last', () => {
    expect(ids(build({ sort: 'work', dir: 'desc' }).rows)).toEqual(['busy', 'free', 'homeless', 'admin']);
  });

  it('filters by Work', () => {
    expect(ids(build({ work: 'occupied' }).rows)).toEqual(['busy']);
  });
});

describe('before the workload lands (AC-11)', () => {
  const pending = build({ sort: 'work', dir: 'desc', work: 'occupied' }, null);

  it('turns the Work filter off and hides the chip', () => {
    expect(pending.workReady).toBe(false);
    expect(ids(pending.rows)).toEqual(['admin', 'busy', 'free', 'homeless']);
    expect(pending.noGarage).toBeNull();
  });

  it('sorts a sort=work address by name meanwhile', () => {
    expect(pending.sort).toEqual({ key: 'name', dir: 'asc' });
  });

  it('keeps people who are not limited out of a garage filter until it lands', () => {
    const lim = buildUserList({
      users: [person('lim', { limited: true, garages: [{ id: 'g1', name: 'Marikina' }] }), person('busy')],
      workload: null,
      state: { ...DEFAULT_USER_LIST, garages: ['g1'] },
      roleLabel: (r) => r,
      garageIds: null,
    });
    expect(ids(lim.rows)).toEqual(['lim']);
  });
});

describe('an older backend (AC-28)', () => {
  it('reads rows without overdue, isLead or the new people fields', () => {
    const old = new Map([['busy', row('busy', { total: 2, occupied: true })]]);
    const list = build({ sort: 'work' }, old);
    expect(list.rows[0].id).toBe('busy');
  });
});

describe('footer range (AC-10)', () => {
  it('says which rows show', () => {
    expect(rangeText(1, 25, 40)).toBe('1–25 of 40');
    expect(rangeText(2, 25, 40)).toBe('26–40 of 40');
    expect(rangeText(1, 25, 1284)).toBe('1–25 of 1,284');
  });
});
