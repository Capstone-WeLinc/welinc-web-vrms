import { describe, expect, it, vi } from 'vitest';
import { headerSort, isDueFirst, nextTicketSort, shownTicketSort, readTicketSort, sortFromValue, sortOptions, sortValue, ticketSortParams, writeTicketSort } from './ticketSort';

describe('ticket list sort in the URL', () => {
  it('reads no sort when the key is missing or unknown', () => {
    expect(readTicketSort(new URLSearchParams(''))).toBeNull();
    expect(readTicketSort(new URLSearchParams('sort=plate&dir=asc'))).toBeNull();
  });

  it('reads a key and direction, and an unknown direction as the key default', () => {
    expect(readTicketSort(new URLSearchParams('sort=due&dir=desc'))).toEqual({ key: 'due', dir: 'desc' });
    expect(readTicketSort(new URLSearchParams('sort=priority&dir=up'))).toEqual({ key: 'priority', dir: 'desc' });
    expect(readTicketSort(new URLSearchParams('sort=opened'))).toEqual({ key: 'opened', dir: 'asc' });
  });

  it('writes the sort beside the other params, and removes it for the server order', () => {
    const params = new URLSearchParams('view=open&page=2');
    expect(writeTicketSort(params, { key: 'due', dir: 'asc' }).toString()).toBe('view=open&page=2&sort=due&dir=asc');
    expect(writeTicketSort(new URLSearchParams('view=open&sort=due&dir=asc'), null).toString()).toBe('view=open');
    // The input is left alone
    expect(params.toString()).toBe('view=open&page=2');
  });

  it('cycles a header: default direction, flipped, then the server order', () => {
    const first = nextTicketSort(null, 'priority');
    expect(first).toEqual({ key: 'priority', dir: 'desc' });
    const second = nextTicketSort(first, 'priority');
    expect(second).toEqual({ key: 'priority', dir: 'asc' });
    expect(nextTicketSort(second, 'priority')).toBeNull();
    // Another column starts at its own default
    expect(nextTicketSort(second, 'opened')).toEqual({ key: 'opened', dir: 'asc' });
  });

  it('sends the same params to the API', () => {
    expect(ticketSortParams({ key: 'opened', dir: 'asc' })).toEqual({ sort: 'opened', dir: 'asc' });
    expect(ticketSortParams(null)).toEqual({});
  });

  it('puts the arrow on the sorted column, and passes header clicks through', () => {
    const onSort = vi.fn();
    expect(headerSort({ key: 'opened', dir: 'asc' }, onSort)).toMatchObject({ key: 'opened', dir: 'asc' });
    expect(headerSort({ key: 'due', dir: 'asc' }, onSort)).toMatchObject({ key: 'due', dir: 'asc' });
    const none = headerSort(null, onSort);
    expect(none.key).toBe('');
    none.onSort('due');
    none.onSort('truck');
    expect(onSort).toHaveBeenCalledTimes(1);
    expect(onSort).toHaveBeenCalledWith('due');
  });
});

// covers: list board r2, the Sort select (Oldest first stands in for the In for column)
describe('the Sort select', () => {
  const labels = (...args: Parameters<typeof sortOptions>) => sortOptions(...args).map((option) => option.label);

  it('starts with the view\u2019s own order, then Oldest first and Highest priority', () => {
    expect(labels('open', 'all', null)).toEqual(['Due first', 'Oldest first', 'Highest priority']);
    expect(labels('signoff', 'all', null)).toEqual(['Longest wait', 'Due first', 'Oldest first', 'Highest priority']);
    expect(labels('onhold', 'all', null)[0]).toBe('Late first');
    expect(labels(null, 'FOR_VERIFICATION', null)[0]).toBe('Longest wait');
  });

  it('turns an option into the sort and back', () => {
    expect(sortFromValue('opened:asc')).toEqual({ key: 'opened', dir: 'asc' });
    expect(sortFromValue('default')).toBeNull();
    expect(sortValue('open', 'all', { key: 'opened', dir: 'asc' })).toBe('opened:asc');
    expect(sortValue('open', 'all', null)).toBe('default');
  });

  it('knows when the list is due first, for the phone groups', () => {
    expect(isDueFirst('open', 'all', null)).toBe(true);
    expect(isDueFirst('signoff', 'all', null)).toBe(false);
    expect(isDueFirst('signoff', 'all', { key: 'due', dir: 'asc' })).toBe(true);
    expect(isDueFirst('open', 'all', { key: 'opened', dir: 'asc' })).toBe(false);
  });

  it('always has an option for an order a header set', () => {
    for (const sort of [
      { key: 'due', dir: 'asc' },
      { key: 'due', dir: 'desc' },
      { key: 'priority', dir: 'asc' },
      { key: 'opened', dir: 'desc' },
    ] as const) {
      for (const view of ['open', 'signoff'] as const) {
        expect(sortOptions(view, 'all', sort).map((option) => option.value)).toContain(sortValue(view, 'all', sort));
      }
    }
  });
});

// covers: Samuel's list feedback (Dec 2026), the default order shows on the Due header
describe('shownTicketSort', () => {
  it('shows Due first on the Due header when the address has no sort and the view runs due first', () => {
    expect(shownTicketSort('open', 'all', null)).toEqual({ key: 'due', dir: 'asc' });
    expect(nextTicketSort(shownTicketSort('open', 'all', null), 'due')).toEqual({ key: 'due', dir: 'desc' });
  });

  it('keeps the address sort as it is', () => {
    expect(shownTicketSort('open', 'all', { key: 'priority', dir: 'desc' })).toEqual({ key: 'priority', dir: 'desc' });
  });
});
