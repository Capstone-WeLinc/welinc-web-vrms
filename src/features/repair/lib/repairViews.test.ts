import { describe, expect, it } from 'vitest';
import { readRepairView, REPAIR_VIEW_EMPTY, REPAIR_VIEWS, repairViewContext, viewAllowed } from './repairViews';
import { DEFAULT_REPAIR_LIST_FILTERS, readListState, repairListParams, withFilterPatch, writeListState } from './repairListFilters';

// covers: spec 0027 AC-2, AC-4
describe('repair list view presets', () => {
  it('reads the presets and leaves the referrals tab out', () => {
    expect(readRepairView('signoff')).toBe('signoff');
    expect(readRepairView('referrals')).toBeNull();
    expect(readRepairView('bogus')).toBeNull();
  });

  it('offers each preset to the viewers whose sidebar shows it', () => {
    const chief = { seesAll: true, inRoster: true };
    const admin = { seesAll: true, inRoster: false };
    const mechanic = { seesAll: false, inRoster: true };

    expect(viewAllowed('signoff', chief)).toBe(true);
    expect(viewAllowed('mine', chief)).toBe(true);
    expect(viewAllowed('mine', admin)).toBe(false);
    expect(viewAllowed('sentBack', mechanic)).toBe(true);
    expect(viewAllowed('open', mechanic)).toBe(false);
  });

  it('keeps view in the address with the other filters', () => {
    const params = writeListState({ ...DEFAULT_REPAIR_LIST_FILTERS, view: 'signoff', status: 'IN_PROGRESS' }, 2);

    expect(params.get('view')).toBe('signoff');
    expect(readListState(params, true)).toMatchObject({ filters: { view: 'signoff' }, page: 2 });
  });

  it('clears the preset when another status is picked, and keeps it for other filters', () => {
    const signoff = { ...DEFAULT_REPAIR_LIST_FILTERS, view: 'signoff' as const };

    expect(withFilterPatch(signoff, { status: 'ASSIGNED' }).view).toBeNull();
    expect(withFilterPatch(signoff, { overdue: true }).view).toBe('signoff');
    expect(withFilterPatch(signoff, { status: 'all' }).view).toBe('signoff');
  });

  it('sends the preset to the server, which applies the rule its count uses', () => {
    expect(repairListParams({ ...DEFAULT_REPAIR_LIST_FILTERS, view: 'sentBack' }, 1).view).toBe('sentBack');
    expect(repairListParams(DEFAULT_REPAIR_LIST_FILTERS, 1).view).toBeUndefined();
  });
});

describe('On hold preset (spec 0049, AC-20)', () => {
  it('is a see all preset', () => {
    expect(readRepairView('onhold')).toBe('onhold');
    expect(viewAllowed('onhold', { seesAll: true, inRoster: false })).toBe(true);
    expect(viewAllowed('onhold', { seesAll: false, inRoster: true })).toBe(false);
  });
});

describe('the list header and empty text per preset (QA, Dec 2026)', () => {
  it('names the picked garage on All open, and keeps every garage without one', () => {
    expect(repairViewContext('open', 'Pasig garage')).toBe('Every open repair ticket at Pasig garage.');
    expect(repairViewContext('open', null)).toBe('Every open repair ticket across every garage.');
    expect(repairViewContext('signoff', 'Pasig garage')).toContain('sign off');
  });

  it('gives every preset its own empty title, never the assigned-by-an-admin text', () => {
    const titles = REPAIR_VIEWS.map((view) => REPAIR_VIEW_EMPTY[view].title);
    expect(new Set(titles).size).toBe(REPAIR_VIEWS.length);
    expect(REPAIR_VIEWS.some((view) => REPAIR_VIEW_EMPTY[view].description.includes('admin assigns'))).toBe(false);
  });
});
