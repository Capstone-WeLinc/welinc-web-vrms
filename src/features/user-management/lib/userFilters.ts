import type { TeamMember, UserRole } from '../../../types';
import { getAccountStatus, vrmsRoles, type AccountStatus } from './accountStatus';
import { matchesGarages, NO_GARAGE, type GarageView } from './personGarages';
import { WORK_FILTERS, type WorkState } from './workload';

// Spec 0050, URL contract (AC-5):
//   /users?status=inactive&role=MECHANIC,CHIEF_MECHANIC&garage=<id>,none&work=free&sort=work&dir=asc&q=ana&page=2
// Defaults are left out, every write replaces the history entry, and an unknown or malformed
// value reads as its default. The old `?garages=none` (spec 0046) still opens the No garage view.

export const USER_TABS = ['active', 'inactive', 'deleted'] as const;
export type UserTab = (typeof USER_TABS)[number];

export const SORT_KEYS = ['name', 'role', 'garage', 'work'] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDir = 'asc' | 'desc';

/** AC-6: Name, Role and Garage start ascending; Work starts descending (most overdue first). */
export const DEFAULT_DIR: Record<SortKey, SortDir> = { name: 'asc', role: 'asc', garage: 'asc', work: 'desc' };

export type UserListState = {
  tab: UserTab;
  /** The search already written (debounced), not the text still being typed. */
  search: string;
  /** VRMS role codes from the catalog (shape checked here; the catalog loads later). OR inside. */
  roles: string[];
  /** Garage ids and `none` (No garage). OR inside. */
  garages: string[];
  /** Active tab only. */
  work: 'all' | WorkState;
  sort: SortKey;
  dir: SortDir;
  page: number;
};

export type UserFilterPatch = Partial<Omit<UserListState, 'page'>>;

export const DEFAULT_USER_LIST: UserListState = {
  tab: 'active',
  search: '',
  roles: [],
  garages: [],
  work: 'all',
  sort: 'name',
  dir: 'asc',
  page: 1,
};

export const USERS_PAGE_SIZE = 25;

/** Matches the database's name column; a longer `q` is cut to this when read. */
export const SEARCH_MAX_LENGTH = 100;

/** The search box id; focus falls back here when the row an action started from is gone. */
export const USERS_SEARCH_ID = 'users-search';

/** The shape of a role code (welinc-auth's catalog rule). */
const ROLE_CODE = /^[A-Z][A-Z0-9_]{1,39}$/;
/** The shape of a garage id (a uuid or a seed id); the list itself loads later. */
const GARAGE_ID = /^[A-Za-z0-9_-]{1,64}$/;

export const TAB_STATUS: Record<UserTab, AccountStatus> = { active: 'ACTIVE', inactive: 'INACTIVE', deleted: 'DELETED' };

export function tabOf(user: Pick<TeamMember, 'isActive' | 'deleted'>): UserTab {
  const status = getAccountStatus(user);
  return status === 'DELETED' ? 'deleted' : status === 'INACTIVE' ? 'inactive' : 'active';
}

function readList(value: string | null, shape: RegExp, extra?: string): string[] {
  if (!value) return [];
  const out: string[] = [];
  for (const part of value.split(',')) {
    const v = part.trim();
    if ((shape.test(v) || v === extra) && !out.includes(v)) out.push(v);
  }
  return out;
}

function readPage(value: string | null) {
  return value && /^\d+$/.test(value) && Number(value) >= 1 ? Number(value) : 1;
}

export function readUserListState(params: URLSearchParams): UserListState {
  const tab = USER_TABS.find((t) => t !== 'active' && t === params.get('status')) ?? 'active';
  const active = tab === 'active';
  const garageParam = params.get('garage') ?? (params.get('garages') === NO_GARAGE ? NO_GARAGE : null);
  let sort = SORT_KEYS.find((key) => key === params.get('sort')) ?? 'name';
  if (sort === 'work' && !active) sort = 'name';
  const dirParam = params.get('dir');
  return {
    tab,
    search: (params.get('q') ?? '').slice(0, SEARCH_MAX_LENGTH).trim(),
    roles: readList(params.get('role'), ROLE_CODE),
    garages: readList(garageParam, GARAGE_ID, NO_GARAGE),
    work: active ? (WORK_FILTERS.find((w) => w === params.get('work')) ?? 'all') : 'all',
    sort,
    dir: dirParam === 'asc' || dirParam === 'desc' ? dirParam : DEFAULT_DIR[sort],
    page: readPage(params.get('page')),
  };
}

/** The URL for this state, with every default left out. */
export function writeUserListState(state: UserListState) {
  const params = new URLSearchParams();
  if (state.tab !== 'active') params.set('status', state.tab);
  if (state.roles.length) params.set('role', state.roles.join(','));
  if (state.garages.length) params.set('garage', state.garages.join(','));
  if (state.tab === 'active' && state.work !== 'all') params.set('work', state.work);
  const sort = state.sort === 'work' && state.tab !== 'active' ? 'name' : state.sort;
  if (sort !== 'name') params.set('sort', sort);
  if (state.dir !== DEFAULT_DIR[sort]) params.set('dir', state.dir);
  if (state.search) params.set('q', state.search);
  if (state.page > 1) params.set('page', String(state.page));
  return params;
}

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * The state after a patch. A change to a filter, the tab or the sort goes back to page 1 (AC-5);
 * a patch that changes nothing returns the state as it was.
 */
export function patchUserListState(state: UserListState, patch: UserFilterPatch): UserListState {
  const next = { ...state, ...patch };
  const changed =
    next.tab !== state.tab ||
    next.search !== state.search ||
    !sameList(next.roles, state.roles) ||
    !sameList(next.garages, state.garages) ||
    next.work !== state.work ||
    next.sort !== state.sort ||
    next.dir !== state.dir;
  return changed ? { ...next, page: 1 } : state;
}

/** AC-6: clicking the sorted header flips it; another header starts at its own default. */
export function nextSort(state: Pick<UserListState, 'sort' | 'dir'>, key: SortKey): { sort: SortKey; dir: SortDir } {
  if (state.sort === key) return { sort: key, dir: state.dir === 'asc' ? 'desc' : 'asc' };
  return { sort: key, dir: DEFAULT_DIR[key] };
}

/** Search, Role, Garage and (Active only) Work: what Clear all clears. The tab and sort stay. */
export function hasActiveFilters(state: UserListState) {
  return state.search !== '' || state.roles.length > 0 || state.garages.length > 0 || (state.tab === 'active' && state.work !== 'all');
}

export function clearedFilters(state: UserListState): UserListState {
  return { ...state, search: '', roles: [], garages: [], work: 'all', page: 1 };
}

/** Garage ids the loaded garage list doesn't hold are dropped (AC-5); `none` always stays. */
export function knownGarages(picked: readonly string[], garageIds: readonly string[]) {
  return picked.filter((id) => id === NO_GARAGE || garageIds.includes(id));
}

/** What a person needs besides their row to be filtered: the Garage rule's view and their work state. */
export type FilterFacts = { garages: GarageView; work: WorkState | null };

/**
 * Search (name or email, ignoring case), Role (any VRMS role they hold), Garage (Garage rule) and
 * Work: AND across filters, OR inside one. The tab is not checked here; `workReady` false (the
 * workload hasn't landed) ignores the Work filter (AC-11).
 */
export function matchesUserFilters(user: TeamMember, state: UserListState, facts: FilterFacts, workReady = true) {
  const search = state.search.toLowerCase();
  if (search && !user.name.toLowerCase().includes(search) && !user.email.toLowerCase().includes(search)) return false;
  if (state.roles.length && !vrmsRoles(user).some((role) => state.roles.includes(role as UserRole))) return false;
  if (!matchesGarages(facts.garages, state.garages)) return false;
  if (state.tab === 'active' && workReady && state.work !== 'all' && facts.work !== state.work) return false;
  return true;
}

/** "12 people", "1 person". */
export function peopleCount(n: number) {
  return `${n.toLocaleString('en-US')} ${n === 1 ? 'person' : 'people'}`;
}
