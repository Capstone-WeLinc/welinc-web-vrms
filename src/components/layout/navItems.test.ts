import { describe, expect, it } from 'vitest';
import type { PermissionKey } from '../../lib/permissions/keys';
import {
  countName,
  countText,
  getMobileTabs,
  getNavMatch,
  getNavSections,
  hotTotal,
  usesTabBar,
  withCounts,
  type NavItem,
} from './navItems';

// The default matrix of spec 0011 (backend catalog.ts)
const ADMIN: PermissionKey[] = [
  'ticket.view',
  'ticket.view_all',
  'ticket.create',
  'ticket.administer',
  'ticket.costs.view',
  'ticket.costs.edit',
  'ticket.unlock',
  'audit.view',
  'analytics.view',
  'config.read',
  'knowledge.view',
  'knowledge.suggest',
  'knowledge.edit',
  'team.manage',
  'settings.manage',
  'lookups.manage',
  'ai.use',
];
const CHIEF: PermissionKey[] = ['ticket.view', 'ticket.view_all', 'ticket.work', 'ticket.verify', 'analytics.view', 'config.read', 'knowledge.view', 'knowledge.suggest', 'knowledge.edit'];
const MECHANIC: PermissionKey[] = ['ticket.view', 'ticket.work', 'config.read', 'knowledge.view', 'knowledge.suggest'];

const holding = (keys: PermissionKey[]) => (key: PermissionKey) => keys.includes(key);
const nav = (keys: PermissionKey[], inRoster = false) => getNavSections(holding(keys), { inRoster });
const paths = (keys: PermissionKey[]) => nav(keys).flatMap((section) => section.items.map((item) => item.to));
const kids = (keys: PermissionKey[], parent: string, inRoster = false) =>
  nav(keys, inRoster)
    .flatMap((section) => section.items)
    .find((item) => item.to === parent)
    ?.children?.map((child) => child.label);

// covers: spec 0027 AC-1, AC-2
describe('getNavSections', () => {
  it('gives an admin the unlabelled first section, then Work, Insights and Admin; no Profile, no New repair', () => {
    const sections = nav(ADMIN);

    expect(sections.map((s) => s.title)).toEqual(['', 'Work', 'Insights', 'Admin']);
    expect(paths(ADMIN)).toEqual(['/dashboard', '/repairs', '/history', '/analytics', '/knowledge-base', '/users', '/audit-logs', '/settings']);
  });

  it('shows Settings to anyone holding one of its section keys (spec 0012, AC-21)', () => {
    expect(paths(CHIEF)).not.toContain('/settings');
    expect(paths([...CHIEF, 'lookups.manage'])).toContain('/settings');
    expect(paths([...CHIEF, 'vehicle.manage'])).toContain('/settings');
  });

  it('gives a mechanic My dashboard, My repairs with its three sub pages, and the knowledge base', () => {
    const sections = nav(MECHANIC);

    expect(sections.map((s) => s.title)).toEqual(['', 'Work', 'Insights']);
    expect(sections[0].items[0].label).toBe('My dashboard');
    expect(sections[1].items.map((i) => i.label)).toEqual(['My repairs', 'Repair history']);
    // Ticket list QA (Dec 2026): To do matches the phone; Finished is Repair history narrowed to me
    expect(kids(MECHANIC, '/repairs')).toEqual(['To do', 'Sent back to me', 'Finished']);
  });

  it('gives ticket.view_all the sub pages in work order, plus Assigned to me only in the roster', () => {
    // Spec 0049, AC-20: On hold after Waiting for sign off; ticket list QA: At outside shops in the sidebar
    expect(kids(ADMIN, '/repairs')).toEqual(['All open', 'Waiting for sign off', 'On hold', 'At outside shops']);
    expect(kids(CHIEF, '/repairs', true)).toEqual(['All open', 'Waiting for sign off', 'On hold', 'At outside shops', 'Assigned to me']);
  });

  it('adds Referrals from VMMS before Assigned to me for integration.respond only', () => {
    expect(kids([...CHIEF, 'integration.respond'], '/repairs', true)).toEqual([
      'All open',
      'Waiting for sign off',
      'On hold',
      'At outside shops',
      'Referrals from VMMS',
      'Assigned to me',
    ]);
    expect(kids(CHIEF, '/repairs', true)).not.toContain('Referrals from VMMS');
  });

  it('links each sub page to its view preset, Referrals to its own page and Finished to Repair history', () => {
    const repairs = nav(MECHANIC)[1].items[0];
    const chiefRepairs = nav([...CHIEF, 'integration.respond'], true)[1].items[0];

    expect(repairs.children?.map((c) => c.to)).toEqual(['/repairs?view=active', '/repairs?view=sentBack', '/history?mechanic=me']);
    expect(chiefRepairs.children?.map((c) => c.to)).toEqual([
      '/repairs?view=open',
      '/repairs?view=signoff',
      '/repairs?view=onhold',
      '/repairs?view=atShop',
      '/repairs/referrals',
      '/repairs?view=mine',
    ]);
  });

  it('opens the parent on its first sub page: All open, or To do', () => {
    expect(nav(CHIEF)[1].items[0].children?.[0].label).toBe('All open');
    expect(nav(MECHANIC)[1].items[0].children?.[0].label).toBe('To do');
  });

  it('gives every Repair tickets sub page a count, except the mechanic\u2019s Finished (it is Repair history)', () => {
    const children = (keys: PermissionKey[]) => nav(keys, true)[1].items[0].children ?? [];

    expect(children([...CHIEF, 'integration.respond']).every((c) => c.countKey)).toBe(true);
    expect(children(MECHANIC).map((c) => c.countKey)).toEqual(['active', 'sentBack', undefined]);
  });

  it('marks the hot counts from the keys (AC-6)', () => {
    const hot = (keys: PermissionKey[]) =>
      nav(keys, true)
        .flatMap((s) => s.items)
        .flatMap((i) => i.children ?? [])
        .filter((c) => c.hot)
        .map((c) => c.countKey);

    expect(hot(CHIEF)).toEqual(['signoff', 'knowledgeReview']);
    expect(hot(ADMIN)).toEqual(['knowledgeReview']);
    expect(hot(MECHANIC)).toEqual(['sentBack']);
    // Referrals wait on whoever answers them
    expect(hot([...CHIEF, 'integration.respond'])).toEqual(['signoff', 'referrals', 'knowledgeReview']);
    expect(hot([...ADMIN, 'integration.respond'])).toEqual(['referrals', 'knowledgeReview']);
  });

  it('opens Knowledge base into Guides and Suggestions with knowledge.edit, a plain link without', () => {
    expect(kids(CHIEF, '/knowledge-base')).toEqual(['Guides', 'Suggestions']);
    expect(kids(MECHANIC, '/knowledge-base')).toBeUndefined();
  });

  it('follows the keys, not the role: an admin without audit.view loses Audit logs', () => {
    expect(paths(ADMIN.filter((key) => key !== 'audit.view'))).not.toContain('/audit-logs');
  });

  it('shows Reports under Analytics only with reports.view (spec 0041, AC-1)', () => {
    expect(paths([...ADMIN, 'reports.view'])).toContain('/reports');
    expect(paths(ADMIN)).not.toContain('/reports');
  });

  it('shows Analytics only with analytics.view (spec 0011, AC-22a; spec 0043, AC-15)', () => {
    expect(paths(ADMIN.filter((key) => key !== 'analytics.view'))).not.toContain('/analytics');
    expect(paths(CHIEF.filter((key) => key !== 'analytics.view'))).not.toContain('/analytics');
    expect(paths(MECHANIC)).not.toContain('/analytics');
    expect(nav(CHIEF)[2]).toMatchObject({ title: 'Insights', items: [{ to: '/analytics' }, { to: '/knowledge-base' }] });
  });

  it('drops a section with no item left', () => {
    expect(nav(['ticket.view']).map((s) => s.title)).toEqual(['', 'Work']);
  });
});

// covers: spec 0027 AC-11
describe('the phone tab bar', () => {
  it('holds the top level pages only, with no Account tab', () => {
    const tabs = getMobileTabs(nav(MECHANIC));

    expect(tabs.map((t) => t.to)).toEqual(['/dashboard', '/repairs', '/history', '/knowledge-base']);
    expect(tabs.some((t) => t.to === '/profile')).toBe(false);
  });

  it('is used when the top level pages fit in 5, else the sheet', () => {
    expect(usesTabBar(nav(MECHANIC))).toBe(true);
    expect(usesTabBar(nav(CHIEF))).toBe(true);
    // Five pages: someone who also sees Analytics keeps the tab bar
    expect(usesTabBar(nav([...MECHANIC, 'analytics.view']))).toBe(true);
    // Any Admin page makes it six or more
    expect(usesTabBar(nav(ADMIN))).toBe(false);
    expect(usesTabBar(nav([...CHIEF, 'audit.view']))).toBe(false);
  });
});

// covers: spec 0027 AC-3
describe('getNavMatch', () => {
  const sections = nav(CHIEF, true);

  it('makes the sub page current, matching its view', () => {
    const match = getNavMatch('/repairs', '?view=signoff&garage=x', sections);

    expect(match?.item.to).toBe('/repairs');
    expect(match?.child?.label).toBe('Waiting for sign off');
  });

  it('makes Repair tickets itself current on a ticket or the plain list', () => {
    expect(getNavMatch('/repairs/0b0', '', sections)?.child).toBeUndefined();
    expect(getNavMatch('/repairs', '', sections)?.child).toBeUndefined();
    expect(getNavMatch('/repairs/new', '', sections)?.item.to).toBe('/repairs');
    expect(getNavMatch('/repairs/new', '', sections)?.child).toBeUndefined();
  });

  it('makes Referrals from VMMS current on its own page, with an open referral too', () => {
    const withReferrals = nav([...CHIEF, 'integration.respond'], true);

    expect(getNavMatch('/repairs/referrals', '', withReferrals)?.child?.label).toBe('Referrals from VMMS');
    expect(getNavMatch('/repairs/referrals', '?referral=abc&status=REJECTED', withReferrals)?.child?.label).toBe('Referrals from VMMS');
    expect(getNavMatch('/repairs/referrals', '', withReferrals)?.item.to).toBe('/repairs');
  });

  it('makes At outside shops current on its preset', () => {
    expect(getNavMatch('/repairs', '?view=atShop', sections)?.child?.label).toBe('At outside shops');
  });

  it('keeps Repair history current on the mechanic\u2019s Finished list', () => {
    expect(getNavMatch('/history', '?mechanic=me', nav(MECHANIC))?.item.to).toBe('/history');
  });

  it('picks Suggestions over Guides, and Guides for an entry', () => {
    expect(getNavMatch('/knowledge-base/suggestions', '', sections)?.child?.label).toBe('Suggestions');
    expect(getNavMatch('/knowledge-base/42', '', sections)?.child?.label).toBe('Guides');
  });

  it('reads / as the dashboard', () => {
    expect(getNavMatch('/', '', sections)?.item.to).toBe('/dashboard');
  });
});

// covers: spec 0027 AC-5, AC-14
describe('counts', () => {
  it('fills each sub page from the counts and sums the hot ones for a closed parent', () => {
    const filled = withCounts(nav(CHIEF, true), { open: 12, signoff: 3, onhold: 4, atShop: 5, mine: 2, knowledgeReview: 1 });
    const repairs = filled[1].items[0] as NavItem;

    expect(repairs.children?.map((c) => c.count)).toEqual([12, 3, 4, 5, 2]);
    expect(hotTotal(repairs)).toBe(3);
  });

  it('adds the waiting referrals to the closed parent\u2019s hot sum, never the plain counts', () => {
    const filled = withCounts(nav([...CHIEF, 'integration.respond'], true), { open: 12, signoff: 3, onhold: 4, atShop: 5, referrals: 6, mine: 2 });
    const repairs = filled[1].items[0] as NavItem;

    expect(repairs.children?.map((c) => [c.label, c.count, c.hot === true])).toEqual([
      ['All open', 12, false],
      ['Waiting for sign off', 3, true],
      ['On hold', 4, false],
      ['At outside shops', 5, false],
      ['Referrals from VMMS', 6, true],
      ['Assigned to me', 2, false],
    ]);
    expect(hotTotal(repairs)).toBe(9);
  });

  it('shows nothing for a count an older server leaves out', () => {
    const filled = withCounts(nav([...CHIEF, 'integration.respond'], true), { open: 12, signoff: 0 });
    const repairs = filled[1].items[0] as NavItem;

    expect(repairs.children?.find((c) => c.countKey === 'referrals')?.count).toBeUndefined();
    expect(repairs.children?.find((c) => c.countKey === 'atShop')?.count).toBeUndefined();
    expect(hotTotal(repairs)).toBe(0);
  });

  it('caps the bubble at 99+ and names it for screen readers', () => {
    expect(countText(7)).toBe('7');
    expect(countText(100)).toBe('99+');
    expect(countName('signoff', 3)).toBe('3 waiting for sign off');
    expect(countName('referrals', 2)).toBe('2 referrals waiting');
    expect(countName('atShop', 1)).toBe('1 at outside shops');
  });
});
