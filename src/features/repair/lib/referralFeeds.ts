import { isAxiosError } from 'axios';
import type { ReferralCounts, ReferralList, ReferralRow, ReferralStatus } from '../../../lib/api/referralsApi';
import { appendReferrals } from './referralRow';
import { REFERRAL_TAB_STATUSES, type ReferralTab } from './referrals';

// List board r1, Referrals A: the Accepted tab is two server statuses. The server lists both in
// one call, so a tab is one feed. A server from before `counts` takes one status per call with its
// own cursor, so there each status is a feed, and these rules merge the feeds into one list in the
// right order without skipping a row that hasn't loaded yet.

export interface ReferralFeed {
  /** What one call for this feed asks for. */
  statuses: ReferralStatus[];
  /** Newest first, as the server sends them. */
  items: ReferralRow[];
  nextCursor: string | null;
}

export type FeedPage = { statuses: ReferralStatus[]; list: ReferralList };

/** A tab's first page: one call, or one per status from a server that refuses a list of them. */
export async function readTab(tab: ReferralTab, read: (statuses: ReferralStatus[]) => Promise<ReferralList>): Promise<FeedPage[]> {
  const statuses = REFERRAL_TAB_STATUSES[tab];
  try {
    return [{ statuses, list: await read(statuses) }];
  } catch (err) {
    if (statuses.length === 1 || !isAxiosError(err) || err.response?.status !== 400) throw err;
    return Promise.all(statuses.map(async (status) => ({ statuses: [status], list: await read([status]) })));
  }
}

/** Each tab's count; null where the server sends none (an older one counts only Waiting). */
export type TabCounts = Record<ReferralTab, number | null>;

export function tabCounts(list: { waitingCount: number; counts?: ReferralCounts }): TabCounts {
  return {
    WAITING: list.counts?.waiting ?? list.waitingCount,
    ACCEPTED: list.counts?.accepted ?? null,
    DECLINED: list.counts?.declined ?? null,
  };
}

export function feedFrom({ statuses, list }: FeedPage): ReferralFeed {
  return { statuses, items: list.items, nextCursor: list.nextCursor ?? null };
}

export function hasMoreReferrals(feeds: ReferralFeed[]) {
  return feeds.some((feed) => feed.nextCursor !== null);
}

/** The next page of each feed that had one, after the rows it already has. */
export function withMore(feeds: ReferralFeed[], pages: FeedPage[]): ReferralFeed[] {
  return feeds.map((feed) => {
    const page = pages.find((entry) => entry.statuses.join() === feed.statuses.join());
    return page ? { ...feed, items: appendReferrals(feed.items, page.list.items), nextCursor: page.list.nextCursor ?? null } : feed;
  });
}

/**
 * The rows to show, newest first (or oldest first). A feed with more pages may still hold rows
 * newer than what another feed already loaded, so anything older than its last row waits for
 * Load more.
 */
export function orderedReferrals(feeds: ReferralFeed[], oldestFirst = false): ReferralRow[] {
  const time = (row: ReferralRow) => Date.parse(row.receivedAt);
  const known = Math.max(-Infinity, ...feeds.filter((feed) => feed.nextCursor && feed.items.length > 0).map((feed) => time(feed.items[feed.items.length - 1])));
  const rows = feeds
    .flatMap((feed) => feed.items)
    .filter((row) => time(row) >= known)
    .sort((a, b) => time(b) - time(a));
  return oldestFirst ? rows.reverse() : rows;
}
