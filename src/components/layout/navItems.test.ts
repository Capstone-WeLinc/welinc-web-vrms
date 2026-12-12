import { Inbox } from 'lucide-react';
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
// The roster no longer changes the nav: Assigned to me is a view on the Repair tickets page
const nav = (keys: PermissionKey[]) => getNavSections(holding(keys));
const paths = (keys: PermissionKey[]) => nav(keys).flatMap((section) => section.items.map((item) => item.to));
const kids = (keys: PermissionKey[], parent: string) =>
  nav(keys)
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

  // List board r1, sidebar A (Dec 2026): Repair tickets is one link; its views are on the page
  it('gives a mechanic My dashboard, My repairs as one link, Repair history and the knowledge base', () => {
    const sections = nav(MECHANIC);

    expect(sections.map((s) => s.title)).toEqual(['', 'Work', 'Insights']);
    expect(sections[0].items[0].label).toBe('My dashboard');
    expect(sections[1].items.map((i) => i.label)).toEqual(['My repairs', 'Repair history']);
    expect(kids(MECHANIC, '/repairs')).toBeUndefined();
  });

  it('gives Repair tickets no sub pages and no collapse, for anyone', () => {
    expect(kids(ADMIN, '/repairs')).toBeUndefined();
    expect(kids([...CHIEF, 'integration.respond'], '/repairs')).toBeUndefined();
    expect(nav(CHIEF)[1].items[0].to).toBe('/repairs');
  });

  it('puts Referrals, with an inbox icon, between Repair tickets and Repair history for integration.respond only', () => {
    const work = nav([...CHIEF, 'integration.respond'])[1].items;

    expect(work.map((i) => [i.label, i.to])).toEqual([
      ['Repair tickets', '/repairs'],
      ['Referrals', '/repairs/referrals'],
      ['Repair history', '/history'],
    ]);
    expect(work[1].icon).toBe(Inbox);
    expect(nav(CHIEF)[1].items.map((i) => i.label)).not.toContain('Referrals');
    // A referral turns into a repair ticket, so it needs the ticket list too
    expect(nav(['integration.respond']).flatMap((s) => s.items).map((i) => i.to)).not.toContain('/repairs/referrals');
  });

  it('marks the hot counts from the keys (AC-6)', () => {
    const hot = (keys: PermissionKey[]) =>
      nav(keys)
        .flatMap((s) => s.items)
        .flatMap((i) => [i, ...(i.children ?? [])])
        .filter((c) => c.hot)
        .map((c) => c.countKey);

    // Repair tickets carries the sign off count only for someone who signs off
    expect(hot(CHIEF)).toEqual(['signoff', 'knowledgeReview']);
    expect(hot(ADMIN)).toEqual(['knowledgeReview']);
    expect(nav(ADMIN)[1].items[0].countKey).toBeUndefined();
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
  const sections = nav(CHIEF);

  it('makes Repair tickets current on every view, a ticket and the plain list, with no sub page', () => {
    expect(getNavMatch('/repairs', '?view=signoff&garage=x', sections)).toMatchObject({ item: { to: '/repairs' }, child: undefined });
    expect(getNavMatch('/repairs', '?view=atShop', sections)?.child).toBeUndefined();
    expect(getNavMatch('/repairs/0b0', '', sections)?.child).toBeUndefined();
    expect(getNavMatch('/repairs', '', sections)?.child).toBeUndefined();
    expect(getNavMatch('/repairs/new', '', sections)?.item.to).toBe('/repairs');
  });

  it('makes Referrals current on its own page, with an open referral too', () => {
    const withReferrals = nav([...CHIEF, 'integration.respond']);

    expect(getNavMatch('/repairs/referrals', '', withReferrals)?.item.label).toBe('Referrals');
    expect(getNavMatch('/repairs/referrals', '?referral=abc&status=REJECTED', withReferrals)?.item.label).toBe('Referrals');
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
  it('fills Repair tickets with the sign off count and Referrals with the waiting ones', () => {
    const filled = withCounts(nav([...CHIEF, 'integration.respond']), { open: 12, signoff: 3, onhold: 4, atShop: 5, referrals: 6, mine: 2 });
    const [repairs, referrals] = filled[1].items as NavItem[];

    expect([repairs.count, repairs.hot]).toEqual([3, true]);
    expect([referrals.count, referrals.hot]).toEqual([6, true]);
    expect(hotTotal(repairs)).toBe(3);
    expect(hotTotal(referrals)).toBe(6);
  });

  it('sums a closed parent\u2019s hot sub page counts, never the plain ones', () => {
    const filled = withCounts(nav(CHIEF), { knowledgeReview: 7 });
    const knowledge = filled[2].items[1] as NavItem;

    expect(hotTotal(knowledge)).toBe(7);
  });

  it('shows nothing for a count an older server leaves out', () => {
    const filled = withCounts(nav([...CHIEF, 'integration.respond']), { open: 12, signoff: 0 });
    const [repairs, referrals] = filled[1].items as NavItem[];

    expect(referrals.count).toBeUndefined();
    expect(hotTotal(repairs)).toBe(0);
    expect(hotTotal(referrals)).toBe(0);
  });

  it('caps the bubble at 99+ and names it for screen readers', () => {
    expect(countText(7)).toBe('7');
    expect(countText(100)).toBe('99+');
    expect(countName('signoff', 3)).toBe('3 waiting for sign off');
    expect(countName('referrals', 2)).toBe('2 referrals waiting');
    expect(countName('atShop', 1)).toBe('1 at outside shops');
  });
});
