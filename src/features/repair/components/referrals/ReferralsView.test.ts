import { createMongoAbility } from '@casl/ability';
import { AbilityProvider } from '@casl/react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { ReferralRow } from '../../../../lib/api/referralsApi';
import type { TabCounts } from '../../lib/referralFeeds';
import type { ReferralTab } from '../../lib/referrals';
import { ReferralsView } from './ReferralsView';

const NOW = Date.parse('2026-12-12T02:40:00Z');
const row = (patch: Partial<ReferralRow> = {}): ReferralRow => ({
  id: 'r1',
  receivedAt: '2026-12-11T00:40:00Z',
  vehiclePlate: 'NCV 3390',
  workOrderNumber: 'WO-2026-1188',
  findingsCount: 3,
  status: 'WAITING',
  repairTicket: null,
  vehicle: { make: 'Isuzu', model: 'Elf NKR' },
  firstFinding: 'Front brake pads worn to 2 mm',
  topSeverity: null,
  garage: { id: 'g1', name: 'Marikina' },
  ...patch,
});
const render = (rows: ReferralRow[], tab: ReferralTab = 'WAITING', counts: TabCounts | null = { WAITING: rows.length, ACCEPTED: 12, DECLINED: 0 }) =>
  renderToStaticMarkup(
    createElement(
      AbilityProvider,
      {
        value: createMongoAbility(),
        children: createElement(
        MemoryRouter,
        null,
        createElement(ReferralsView, {
        tab,
        onTabChange: () => {},
        openId: null,
        onOpenChange: () => {},
        showGarage: true,
        now: NOW,
        list: {
          state: 'ready',
          rows,
          oldestFirst: true,
          counts,
          retry: () => {},
          hasMore: false,
          loadingMore: false,
          moreError: null,
          loadMore: () => {},
          },
        }),
      ),
      },
    ),
  );

// covers: list board r1, Referrals A
describe('ReferralsView', () => {
  it('shows the truck, work order, finding, garage and a red wait, with Accept and Decline', () => {
    const html = render([row()]);

    for (const text of ['NCV 3390', 'Isuzu Elf NKR', 'WO-2026-1188', 'Front brake pads worn to 2 mm', '+2 more findings', 'Marikina']) {
      expect(html).toContain(text);
    }
    expect(html).toMatch(/text-destructive[^>]*>Waiting 26 h</);
    expect(html).toContain('aria-label="Accept WO-2026-1188, NCV 3390"');
    expect(html).toContain('aria-label="Decline WO-2026-1188, NCV 3390"');
  });

  it('has no Severity column until a row has one', () => {
    expect(render([row()])).not.toContain('Severity');
    expect(render([row({ topSeverity: 'CRITICAL' })])).toContain('Severity');
  });

  it('counts all three tabs, red only for Waiting', () => {
    const html = render([], 'DECLINED', { WAITING: 4, ACCEPTED: 12, DECLINED: 0 });

    expect(html).toMatch(/bg-destructive[^>]*>4</);
    expect(html).toMatch(/text-muted-foreground[^>]*>12</);
    // A 0 shows nothing (Samuel, Dec 2026: calmer tabs); a screen reader still hears it
    expect(html).not.toMatch(/text-muted-foreground[^>]*>0</);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Declined</);
    for (const name of ['4 referrals waiting', '12 referrals accepted', '0 referrals declined']) {
      expect(html.replace(/<!-- -->/g, '')).toContain(name);
    }
  });

  it('shows no count before the first answer', () => {
    expect(render([], 'WAITING', null)).not.toContain('sr-only');
  });

  it('counts only Waiting when the server counts no other tab', () => {
    const html = render([], 'ACCEPTED', { WAITING: 4, ACCEPTED: null, DECLINED: null });

    expect(html).toMatch(/bg-destructive[^>]*>4</);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Accepted<\/button>/);
    expect(html).toMatch(/>Declined<\/button>/);
  });

  it('shows the steps with one or none waiting, and not with more', () => {
    expect(render([row()])).toContain('How referrals work');
    expect(render([])).toContain('How referrals work');
    expect(render([])).toContain('See accepted referrals');
    const two = render([row(), row({ id: 'r2' })]);
    expect(two).not.toContain('How referrals work');
    expect(two).toContain('Sorted oldest first.');
  });

  it('links an accepted referral to its ticket, with nothing left to answer', () => {
    const html = render([row({ status: 'OPENED_TICKET', repairTicket: { id: 't1', repairNumber: 'REP-1' } })], 'ACCEPTED');

    expect(html).toContain('href="/repairs/t1"');
    expect(html).not.toContain('Accept WO');
    expect(html).not.toContain('How referrals work');
  });
});
