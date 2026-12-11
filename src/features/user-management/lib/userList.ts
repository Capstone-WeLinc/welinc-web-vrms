import type { MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { vrmsRoles } from './accountStatus';
import { noGarageCount, NO_GARAGE, personGarages } from './personGarages';
import { knownGarages, matchesUserFilters, tabOf, USER_TABS, type SortDir, type SortKey, type UserListState, type UserTab } from './userFilters';
import { workStateOf } from './workload';
import { sortRows } from './workSort';

// Spec 0050: the Users table from the people list, the workload and the address state. Pure, so
// the tabs, filters, sort and the fallback while the workload loads (AC-11) test without a screen.

type Input = {
  users: readonly TeamMember[];
  /** null until the workload lands (or after it failed with nothing loaded before). */
  workload: ReadonlyMap<string, MechanicWorkload> | null;
  state: UserListState;
  roleLabel: (role: string) => string;
  /** Loaded garage ids; null until the list lands, so picked ids are kept meanwhile. */
  garageIds: readonly string[] | null;
};

export type UserList = {
  counts: Record<UserTab, number>;
  /** Everyone in the current tab, ignoring the filters (for the role counts). */
  tabUsers: TeamMember[];
  /** Filtered and sorted. */
  rows: TeamMember[];
  /** The garage filter after unknown ids are dropped. */
  garages: string[];
  /** The sort the table shows: a Work sort reads as Name until the workload lands. */
  sort: { key: SortKey; dir: SortDir };
  /** False while the workload hasn't landed: Work filter and sort off, chip hidden. */
  workReady: boolean;
  /** Active people with no garage; null hides the chip (another tab, or the workload hasn't landed). */
  noGarage: number | null;
  /** The Garage filter is exactly No garage. */
  noGaragePressed: boolean;
};

export function buildUserList({ users, workload, state, roleLabel, garageIds }: Input): UserList {
  const counts = Object.fromEntries(USER_TABS.map((t) => [t, 0])) as Record<UserTab, number>;
  for (const user of users) counts[tabOf(user)] += 1;

  const workReady = workload !== null;
  const garages = garageIds ? knownGarages(state.garages, garageIds) : state.garages;
  const filters = { ...state, garages };
  const tabUsers = users.filter((user) => tabOf(user) === state.tab);

  const facts = tabUsers.map((user) => {
    const view = personGarages(user, workload);
    const first = vrmsRoles(user)[0];
    return {
      user,
      garages: view,
      roleLabel: first ? roleLabel(first) : '',
      work: workload?.get(user.id),
      state: workStateOf(user, workload),
    };
  });
  const visible = facts.filter((f) => matchesUserFilters(f.user, filters, { garages: f.garages, work: f.state }, workReady));
  const sort = state.sort === 'work' && !workReady ? { key: 'name' as const, dir: 'asc' as const } : { key: state.sort, dir: state.dir };

  return {
    counts,
    tabUsers,
    rows: sortRows(visible, sort.key, sort.dir).map((f) => f.user),
    garages,
    sort,
    workReady,
    noGarage: state.tab === 'active' && workReady ? noGarageCount(users, workload) : null,
    noGaragePressed: garages.length === 1 && garages[0] === NO_GARAGE,
  };
}

/** "1–25 of 40" */
export function rangeText(page: number, pageSize: number, total: number) {
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return `${from.toLocaleString('en-US')}–${to.toLocaleString('en-US')} of ${total.toLocaleString('en-US')}`;
}
