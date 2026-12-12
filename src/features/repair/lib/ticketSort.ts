import type { SortDirection, TableSort } from '../../../components/shared/data-table/types';
import type { RepairView } from './repairViews';

// The ticket list's sort: the Sort select (list board r2), or a header click on Due or Priority.
// It lives in the URL as `?sort=opened|due|priority&dir=asc|desc` and goes to
// `GET /vrms/repairs` as the same two params. No `sort` means the server's own order.

export const TICKET_SORT_KEYS = ['opened', 'due', 'priority'] as const;
export type TicketSortKey = (typeof TICKET_SORT_KEYS)[number];
export type TicketSort = { key: TicketSortKey; dir: SortDirection };

/** The first click's direction, matching the server's default: oldest first, due soonest, highest priority. */
export const TICKET_SORT_DEFAULT_DIR: Record<TicketSortKey, SortDirection> = {
  opened: 'asc',
  due: 'asc',
  priority: 'desc',
};

function isSortKey(value: string | null | undefined): value is TicketSortKey {
  return TICKET_SORT_KEYS.some((key) => key === value);
}

/** The sort in the URL; an unknown key is no sort, an unknown direction is the key's default. */
export function readTicketSort(params: URLSearchParams): TicketSort | null {
  const key = params.get('sort');
  if (!isSortKey(key)) return null;
  const dir = params.get('dir');
  return { key, dir: dir === 'asc' || dir === 'desc' ? dir : TICKET_SORT_DEFAULT_DIR[key] };
}

/** Copies the sort onto `params` (or removes it), leaving every other param alone. */
export function writeTicketSort(params: URLSearchParams, sort: TicketSort | null): URLSearchParams {
  const next = new URLSearchParams(params);
  if (sort) {
    next.set('sort', sort.key);
    next.set('dir', sort.dir);
  } else {
    next.delete('sort');
    next.delete('dir');
  }
  return next;
}

/**
 * A header click: a new column starts at its default direction, the second click flips it, and
 * the third goes back to the server's order.
 */
export function nextTicketSort(current: TicketSort | null, key: TicketSortKey): TicketSort | null {
  if (!current || current.key !== key) return { key, dir: TICKET_SORT_DEFAULT_DIR[key] };
  if (current.dir === TICKET_SORT_DEFAULT_DIR[key]) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  return null;
}

/** The arrow on the sorted column's header. Oldest first has no column of its own, so no arrow. */
export function headerSort(sort: TicketSort | null, onSort: (key: TicketSortKey) => void): TableSort {
  const handler = (key: string) => {
    if (isSortKey(key)) onSort(key);
  };
  return { key: sort?.key ?? '', dir: sort?.dir ?? 'asc', onSort: handler };
}

/** The Sort select's value for the server's own order. */
export const DEFAULT_SORT_VALUE = 'default';

const SORT_LABELS: Record<`${TicketSortKey}:${SortDirection}`, string> = {
  'due:asc': 'Due first',
  'due:desc': 'Due last',
  'opened:asc': 'Oldest first',
  'opened:desc': 'Newest first',
  'priority:desc': 'Highest priority',
  'priority:asc': 'Lowest priority',
};

/** The server's own order per view: Sign off by its wait, On hold by its late holds, the rest by due date. */
function defaultSortLabel(view: RepairView | null, status: string) {
  if (view === 'signoff' || status === 'FOR_VERIFICATION') return 'Longest wait';
  if (view === 'onhold') return 'Late first';
  return 'Due first';
}

/** The Sort select: the view's own order, then Oldest first and Highest priority, and any other order a header set. */
export function sortOptions(view: RepairView | null, status: string, sort: TicketSort | null): { value: string; label: string }[] {
  const own = defaultSortLabel(view, status);
  const values: (keyof typeof SORT_LABELS)[] = own === 'Due first' ? ['opened:asc', 'priority:desc'] : ['due:asc', 'opened:asc', 'priority:desc'];
  const current = sort && (`${sort.key}:${sort.dir}` as const);
  if (current && sortValue(view, status, sort) !== DEFAULT_SORT_VALUE && !values.includes(current)) values.push(current);
  return [{ value: DEFAULT_SORT_VALUE, label: own }, ...values.map((value) => ({ value, label: SORT_LABELS[value] }))];
}

/** The option for the sort in use; Due first from a header is the own order where that is Due first. */
export function sortValue(view: RepairView | null, status: string, sort: TicketSort | null): string {
  if (!sort || (sort.key === 'due' && sort.dir === 'asc' && defaultSortLabel(view, status) === 'Due first')) return DEFAULT_SORT_VALUE;
  return `${sort.key}:${sort.dir}`;
}

/** The list comes soonest due first, so the phone can head it Late, Today and Later. */
export function isDueFirst(view: RepairView | null, status: string, sort: TicketSort | null): boolean {
  return sort ? sort.key === 'due' && sort.dir === 'asc' : defaultSortLabel(view, status) === 'Due first';
}

/**
 * The order the headers show (Samuel, Dec 2026): the address's sort, else Due first when that is
 * the server's own order for the view, so the Due header carries the arrow from the start.
 */
export function shownTicketSort(view: RepairView | null, status: string, sort: TicketSort | null): TicketSort | null {
  return sort ?? (isDueFirst(view, status, null) ? { key: 'due', dir: 'asc' } : null);
}

export function sortFromValue(value: string): TicketSort | null {
  const [key, dir] = value.split(':');
  return isSortKey(key) && (dir === 'asc' || dir === 'desc') ? { key, dir } : null;
}

/** The API params for this sort. */
export function ticketSortParams(sort: TicketSort | null): { sort?: TicketSortKey; dir?: SortDirection } {
  return sort ? { sort: sort.key, dir: sort.dir } : {};
}
