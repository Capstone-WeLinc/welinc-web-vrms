import { describe, expect, it, vi } from 'vitest';
import { headerSort, nextTicketSort, readTicketSort, ticketSortParams, writeTicketSort } from './ticketSort';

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

  it('shows oldest first as a descending In for column, and passes header clicks through', () => {
    const onSort = vi.fn();
    expect(headerSort({ key: 'opened', dir: 'asc' }, onSort)).toMatchObject({ key: 'opened', dir: 'desc' });
    expect(headerSort({ key: 'due', dir: 'asc' }, onSort)).toMatchObject({ key: 'due', dir: 'asc' });
    const none = headerSort(null, onSort)!;
    expect(none.key).toBe('');
    none.onSort('due');
    none.onSort('truck');
    expect(onSort).toHaveBeenCalledTimes(1);
    expect(onSort).toHaveBeenCalledWith('due');
  });
});
