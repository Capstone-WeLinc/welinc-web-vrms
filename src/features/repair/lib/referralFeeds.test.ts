import { describe, expect, it } from 'vitest';
import type { ReferralRow, ReferralStatus } from '../../../lib/api/referralsApi';
import { hasMoreReferrals, orderedReferrals, withMore, type ReferralFeed } from './referralFeeds';

const row = (id: string, hour: number, status: ReferralStatus): ReferralRow => ({
  id,
  receivedAt: new Date(Date.UTC(2026, 11, 12, hour)).toISOString(),
  vehiclePlate: 'NCV 3390',
  workOrderNumber: null,
  findingsCount: 1,
  status,
  repairTicket: null,
});
const feed = (status: ReferralStatus, rows: [string, number][], nextCursor: string | null = null): ReferralFeed => ({
  status,
  items: rows.map(([id, hour]) => row(id, hour, status)),
  nextCursor,
});
const ids = (rows: ReferralRow[]) => rows.map((r) => r.id);

// covers: list board r1, Referrals A: Accepted merges two server statuses
describe('the referral feeds', () => {
  it('merges the feeds newest first, or oldest first', () => {
    const feeds = [feed('OPENED_TICKET', [['a', 9], ['b', 5]]), feed('ADDED_TO_TICKET', [['c', 7]])];
    expect(ids(orderedReferrals(feeds))).toEqual(['a', 'c', 'b']);
    expect(ids(orderedReferrals(feeds, true))).toEqual(['b', 'c', 'a']);
    expect(hasMoreReferrals(feeds)).toBe(false);
  });

  it('holds back rows older than a feed that has more, then shows them in place', () => {
    const feeds = [feed('OPENED_TICKET', [['a', 9], ['b', 6]], 'next'), feed('ADDED_TO_TICKET', [['c', 7], ['d', 2]])];
    expect(ids(orderedReferrals(feeds))).toEqual(['a', 'c', 'b']);
    expect(hasMoreReferrals(feeds)).toBe(true);

    const more = withMore(feeds, [{ status: 'OPENED_TICKET', list: { items: [row('b', 6, 'OPENED_TICKET'), row('e', 4, 'OPENED_TICKET')], nextCursor: null, waitingCount: 0 } }]);
    expect(ids(orderedReferrals(more))).toEqual(['a', 'c', 'b', 'e', 'd']);
    expect(hasMoreReferrals(more)).toBe(false);
  });

  it('shows nothing for empty feeds', () => {
    expect(orderedReferrals([feed('WAITING', [])], true)).toEqual([]);
  });
});
