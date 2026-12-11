import type { SortDirection, TableSort } from '../../../components/shared/data-table/types';

// The ticket list's sort (ticket table proposal, item 3): a header click on In for, Due or
// Priority. It lives in the URL as `?sort=opened|due|priority&dir=asc|desc` and goes to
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

function isSortKey(value: string | null): value is TicketSortKey {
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

/**
 * The arrow on the header follows the column's values. In for counts up from the open time, so
 * oldest first (`opened` asc) is the longest In for first: a descending column.
 */
export function headerSort(sort: TicketSort | null, onSort: (key: TicketSortKey) => void): TableSort | undefined {
  const handler = (key: string) => {
    if (isSortKey(key)) onSort(key);
  };
  if (!sort) return { key: '', dir: 'asc', onSort: handler };
  const flip = sort.key === 'opened';
  const dir: SortDirection = flip ? (sort.dir === 'asc' ? 'desc' : 'asc') : sort.dir;
  return { key: sort.key, dir, onSort: handler };
}

/** The API params for this sort. */
export function ticketSortParams(sort: TicketSort | null): { sort?: TicketSortKey; dir?: SortDirection } {
  return sort ? { sort: sort.key, dir: sort.dir } : {};
}
