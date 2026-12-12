import { AxiosError, type AxiosResponse } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import type { ReferralList, ReferralRow, ReferralStatus } from '../../../lib/api/referralsApi';
import { hasMoreReferrals, orderedReferrals, readTab, tabCounts, withMore, type ReferralFeed } from './referralFeeds';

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
  statuses: [status],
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

    const more = withMore(feeds, [{ statuses: ['OPENED_TICKET'], list: { items: [row('b', 6, 'OPENED_TICKET'), row('e', 4, 'OPENED_TICKET')], nextCursor: null, waitingCount: 0 } }]);
    expect(ids(orderedReferrals(more))).toEqual(['a', 'c', 'b', 'e', 'd']);
    expect(hasMoreReferrals(more)).toBe(false);
  });

  it('shows nothing for empty feeds', () => {
    expect(orderedReferrals([feed('WAITING', [])], true)).toEqual([]);
  });
});

const refused = (status: number) => new AxiosError('refused', undefined, undefined, undefined, { status } as AxiosResponse);
const answer = (patch: Partial<ReferralList> = {}): ReferralList => ({ items: [], nextCursor: null, waitingCount: 2, ...patch });

describe('the calls a tab makes', () => {
  it('reads every tab in one call', async () => {
    for (const [tab, statuses] of [
      ['WAITING', ['WAITING']],
      ['ACCEPTED', ['OPENED_TICKET', 'ADDED_TO_TICKET']],
      ['DECLINED', ['REJECTED']],
    ] as const) {
      const read = vi.fn(async () => answer());
      expect(await readTab(tab, read)).toEqual([{ statuses, list: answer() }]);
      expect(read.mock.calls).toEqual([[statuses]]);
    }
  });

  it('reads Accepted one status at a time from a server that refuses a list of them', async () => {
    const read = vi.fn(async (statuses: ReferralStatus[]) => {
      if (statuses.length > 1) throw refused(400);
      return answer();
    });
    expect((await readTab('ACCEPTED', read)).map((page) => page.statuses)).toEqual([['OPENED_TICKET'], ['ADDED_TO_TICKET']]);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('gives up on any other failure, and on a refused single status', async () => {
    for (const [tab, status] of [['ACCEPTED', 500], ['ACCEPTED', 403], ['WAITING', 400]] as const) {
      const read = vi.fn(async () => Promise.reject(refused(status)));
      await expect(readTab(tab, read)).rejects.toThrow('refused');
      expect(read).toHaveBeenCalledTimes(1);
    }
  });
});

describe('the tab counts', () => {
  it('takes all three from the server, zeros included', () => {
    expect(tabCounts(answer({ counts: { waiting: 2, accepted: 0, declined: 5 } }))).toEqual({ WAITING: 2, ACCEPTED: 0, DECLINED: 5 });
  });

  it('has only Waiting from a server without counts', () => {
    expect(tabCounts(answer())).toEqual({ WAITING: 2, ACCEPTED: null, DECLINED: null });
  });
});
