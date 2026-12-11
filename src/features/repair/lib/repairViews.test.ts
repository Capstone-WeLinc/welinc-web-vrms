import { describe, expect, it } from 'vitest';
import { readRepairView, REPAIR_VIEW_EMPTY, REPAIR_VIEW_LABELS, REPAIR_VIEWS, repairListRedirect, repairViewContext, repairViewTabs, viewAllowed } from './repairViews';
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

// covers: ticket list QA (Dec 2026), views proposal (c) 1 and 3, Referrals proposal (b) 6
describe('repairListRedirect', () => {
  const chief = { seesAll: true, inRoster: true, canRespond: true };
  const mechanic = { seesAll: false, inRoster: true, canRespond: false };

  it('opens the plain list on the first sub page: All open, or To do', () => {
    expect(repairListRedirect('', chief)).toBe('/repairs?view=open');
    expect(repairListRedirect('', mechanic)).toBe('/repairs?view=active');
    expect(REPAIR_VIEW_LABELS.active).toBe('To do');
  });

  it('keeps the other filters a link brought', () => {
    expect(repairListRedirect('?removed=1', chief)).toBe('/repairs?removed=1&view=open');
  });

  it('shows a preset the viewer has as it is', () => {
    expect(repairListRedirect('?view=atShop&stage=waiting', chief)).toBeNull();
    expect(repairListRedirect('?view=sentBack', mechanic)).toBeNull();
  });

  it('swaps a preset the viewer lacks for their first sub page', () => {
    expect(repairListRedirect('?view=open&overdue=1', mechanic)).toBe('/repairs?view=active&overdue=1');
    expect(repairListRedirect('?view=bogus', chief)).toBe('/repairs?view=open');
  });

  it('leaves a list a picked status cleared the preset from', () => {
    expect(repairListRedirect('?status=FOR_VERIFICATION', mechanic)).toBeNull();
  });

  it('sends the former Referrals tab to Referrals from VMMS, only for those who answer referrals', () => {
    expect(repairListRedirect('?view=referrals&referral=r1', chief)).toBe('/repairs/referrals?referral=r1');
    expect(repairListRedirect('?view=referrals&referral=r1', { ...chief, canRespond: false })).toBe('/repairs?view=open');
  });
});

// covers: list board r1, sidebar A and board 2's view switcher
describe('repairViewTabs', () => {
  const tabs = (access: { seesAll: boolean; inRoster: boolean; verifies: boolean }) => repairViewTabs(access).map((t) => t.label);

  it('offers the old sidebar sub pages with their short names, in work order', () => {
    expect(tabs({ seesAll: true, inRoster: false, verifies: true })).toEqual(['All open', 'Sign off', 'On hold', 'Outsourced']);
    expect(tabs({ seesAll: true, inRoster: true, verifies: true })).toEqual(['All open', 'Sign off', 'On hold', 'Outsourced', 'Assigned to me']);
    expect(tabs({ seesAll: false, inRoster: true, verifies: false })).toEqual(['To do', 'Sent back']);
  });

  it('sets the same view the old links set, and counts from the same nav counts', () => {
    const chief = repairViewTabs({ seesAll: true, inRoster: true, verifies: true });
    expect(chief.map((t) => t.view)).toEqual(['open', 'signoff', 'onhold', 'atShop', 'mine']);
    expect(chief.map((t) => t.countKey)).toEqual(['open', 'signoff', 'onhold', 'atShop', 'mine']);
    expect(chief.every((t) => viewAllowed(t.view, { seesAll: true, inRoster: true }))).toBe(true);
  });

  it('makes Sign off red only for someone who signs off, and Sent back always', () => {
    const hot = (access: { seesAll: boolean; inRoster: boolean; verifies: boolean }) => repairViewTabs(access).filter((t) => t.hot).map((t) => t.view);
    expect(hot({ seesAll: true, inRoster: false, verifies: true })).toEqual(['signoff']);
    expect(hot({ seesAll: true, inRoster: false, verifies: false })).toEqual([]);
    expect(hot({ seesAll: false, inRoster: false, verifies: false })).toEqual(['sentBack']);
  });
});
