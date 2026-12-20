import { describe, expect, it } from 'vitest';
import {
  activeFilterCount,
  linkFilterChips,
  DEFAULT_REPAIR_LIST_FILTERS,
  OPEN_STATUS_FILTERS,
  hasActiveFilters,
  readListState,
  repairListParams,
  withFilterPatch,
  writeListState,
} from './repairListFilters';

// covers: AC-35 (spec 0029): the "Truck removed in VMMS only" switch lives in the URL as
// `?removed=1`, and the dashboard card links to it.

describe('the truck removed filter in the list URL (AC-35)', () => {
  it('reads removed=1 as on, and anything else as off', () => {
    expect(readListState(new URLSearchParams('removed=1'), true).filters.truckRemoved).toBe(true);
    expect(readListState(new URLSearchParams('removed=0'), true).filters.truckRemoved).toBe(false);
    expect(readListState(new URLSearchParams('removed=true'), true).filters.truckRemoved).toBe(false);
    expect(readListState(new URLSearchParams(''), true).filters.truckRemoved).toBe(false);
  });

  it('writes removed=1 only when on, and leaves the default out of the URL', () => {
    expect(writeListState({ ...DEFAULT_REPAIR_LIST_FILTERS, truckRemoved: true }, 1).toString()).toBe(
      'removed=1',
    );
    expect(writeListState(DEFAULT_REPAIR_LIST_FILTERS, 1).toString()).toBe('');
  });

  it('survives a write then a read, beside other filters and a page', () => {
    const filters = { ...DEFAULT_REPAIR_LIST_FILTERS, truckRemoved: true, overdue: true };
    const back = readListState(writeListState(filters, 3), true);
    expect(back.filters).toEqual(filters);
    expect(back.page).toBe(3);
  });

  it('counts as an active filter, so the empty state offers to clear it', () => {
    expect(hasActiveFilters(DEFAULT_REPAIR_LIST_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_REPAIR_LIST_FILTERS, truckRemoved: true })).toBe(true);
  });

  it('sends truckRemoved to the server only when on', () => {
    expect(repairListParams({ ...DEFAULT_REPAIR_LIST_FILTERS, truckRemoved: true }, 1).truckRemoved).toBe(true);
    expect(repairListParams(DEFAULT_REPAIR_LIST_FILTERS, 1).truckRemoved).toBeUndefined();
  });
});

// covers: spec 0047, the dashboard bar parts open the list with `?stage=`
describe('the dashboard stage filter in the list URL', () => {
  it('reads a known stage and ignores anything else', () => {
    expect(readListState(new URLSearchParams('stage=waiting'), true).filters.stage).toBe('waiting');
    expect(readListState(new URLSearchParams('stage=toString'), true).filters.stage).toBeNull();
  });

  it('survives a write then a read, counts as a filter and goes to the server', () => {
    const filters = { ...DEFAULT_REPAIR_LIST_FILTERS, stage: 'onHold' as const };
    expect(readListState(writeListState(filters, 1), true).filters.stage).toBe('onHold');
    expect(hasActiveFilters(filters)).toBe(true);
    expect(repairListParams(filters, 1).stage).toBe('onHold');
  });

  it('is dropped when a status is picked', () => {
    const next = withFilterPatch({ ...DEFAULT_REPAIR_LIST_FILTERS, stage: 'waiting' }, { status: 'ASSIGNED' });
    expect(next.stage).toBeNull();
  });
});

describe('the status filter (QA, Dec 2026)', () => {
  it('offers every open status and no finished one', () => {
    expect([...OPEN_STATUS_FILTERS]).toEqual(['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'FOR_VERIFICATION', 'OUTSOURCED', 'PENDING_APPROVAL']);
  });

  it('reads On hold, Outsourced and Pending approval from the URL, and a finished status as all', () => {
    expect(readListState(new URLSearchParams('status=ON_HOLD'), true).filters.status).toBe('ON_HOLD');
    expect(readListState(new URLSearchParams('status=OUTSOURCED'), true).filters.status).toBe('OUTSOURCED');
    expect(readListState(new URLSearchParams('status=PENDING_APPROVAL'), true).filters.status).toBe('PENDING_APPROVAL');
    expect(readListState(new URLSearchParams('status=CLOSED'), true).filters.status).toBe('all');
  });
});

describe('the count on the phone Filters button', () => {
  it('is 0 with the defaults, and leaves the search out', () => {
    expect(activeFilterCount(DEFAULT_REPAIR_LIST_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...DEFAULT_REPAIR_LIST_FILTERS, search: 'NCV' })).toBe(0);
  });

  it('counts each filter that is on', () => {
    expect(
      activeFilterCount({ ...DEFAULT_REPAIR_LIST_FILTERS, status: 'ON_HOLD', mechanicId: 'x', overdue: true, stage: 'waiting', truckRemoved: true }),
    ).toBe(5);
  });
});

// covers: ticket list QA (Dec 2026), views proposal (c) 4: dashboard links land on a real view with removable chips
describe('linkFilterChips', () => {
  it('names a bar part by what the list holds, late trucks left out where they are', () => {
    expect(linkFilterChips({ ...DEFAULT_REPAIR_LIST_FILTERS, view: 'open', stage: 'waiting' })).toEqual([
      { id: 'stage', label: 'Waiting, late left out', patch: { stage: null } },
    ]);
    expect(linkFilterChips({ ...DEFAULT_REPAIR_LIST_FILTERS, stage: 'inRepair' })[0].label).toBe('In repair');
    expect(linkFilterChips({ ...DEFAULT_REPAIR_LIST_FILTERS, stage: 'outside' })[0].label).toBe('At outside shops');
  });

  it('adds the removed trucks chip, and nothing without a link filter', () => {
    expect(linkFilterChips({ ...DEFAULT_REPAIR_LIST_FILTERS, stage: 'working', truckRemoved: true }).map((chip) => chip.label)).toEqual([
      'Being worked on, late left out',
      'Truck removed in VMMMS',
    ]);
    expect(linkFilterChips(DEFAULT_REPAIR_LIST_FILTERS)).toEqual([]);
  });

  it('removes a chip by its patch, keeping the view the link opened', () => {
    const filters = { ...DEFAULT_REPAIR_LIST_FILTERS, view: 'open' as const, stage: 'signoff' as const, truckRemoved: true };
    const [stage, removed] = linkFilterChips(filters);

    expect(withFilterPatch(filters, stage.patch)).toMatchObject({ view: 'open', stage: null, truckRemoved: true });
    expect(withFilterPatch(filters, removed.patch)).toMatchObject({ view: 'open', stage: 'signoff', truckRemoved: false });
  });
});
