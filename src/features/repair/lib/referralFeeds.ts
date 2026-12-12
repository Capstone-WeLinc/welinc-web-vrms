import type { ReferralList, ReferralRow, ReferralStatus } from '../../../lib/api/referralsApi';
import { appendReferrals } from './referralRow';

// List board r1, Referrals A: the Accepted tab is two server statuses, and the server lists one
// status per call with its own cursor. Each status is a feed; these rules merge the feeds into one
// list in the right order without skipping a row that hasn't loaded yet.

export interface ReferralFeed {
  status: ReferralStatus;
  /** Newest first, as the server sends them. */
  items: ReferralRow[];
  nextCursor: string | null;
}

export function feedFrom(status: ReferralStatus, list: ReferralList): ReferralFeed {
  return { status, items: list.items, nextCursor: list.nextCursor ?? null };
}

export function hasMoreReferrals(feeds: ReferralFeed[]) {
  return feeds.some((feed) => feed.nextCursor !== null);
}

/** The next page of each feed that had one, after the rows it already has. */
export function withMore(feeds: ReferralFeed[], pages: { status: ReferralStatus; list: ReferralList }[]): ReferralFeed[] {
  return feeds.map((feed) => {
    const page = pages.find((entry) => entry.status === feed.status);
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
