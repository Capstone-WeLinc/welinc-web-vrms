import { useEffect, useState } from 'react';
import { useLiveRefresh } from '../../../hooks/useLiveRefresh';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { feedFrom, hasMoreReferrals, orderedReferrals, readTab, tabCounts, withMore, type FeedPage, type ReferralFeed, type TabCounts } from '../lib/referralFeeds';
import type { ReferralTab } from '../lib/referrals';
import { getReferrals } from '../../../lib/api/referralsApi';

/** One page of referrals; Load more follows the server's cursor for the next. */
const REFERRAL_PAGE_SIZE = 25;
/** The server's largest page: a background refresh rereads what is shown, up to this many. */
const REFRESH_MAX = 100;

type Loaded =
  | { key: string; status: 'ready'; garageId?: string; feeds: ReferralFeed[]; counts: TabCounts; fetchedAt: number }
  | { key: string; status: 'error'; message: string };

/** Waiting reads the largest page at once, so the list can run oldest first; the rest page by 25. */
const pageSize = (tab: ReferralTab) => (tab === 'WAITING' ? REFRESH_MAX : REFERRAL_PAGE_SIZE);

/**
 * Spec 0029, AC-7: VMMS referrals in one tab with every tab's count, a page at a time (Load more).
 * `referralFeeds.ts` picks the calls a tab makes. While the list shows, it refetches in the
 * background like the ticket list (spec 0019, AC-21), repeating the calls it loaded with.
 */
export function useReferrals(tab: ReferralTab) {
  const { garageId } = useGaragePicker();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // Kept with the list it belongs to, so a new tab or garage starts without the old error
  const [moreFailure, setMoreFailure] = useState<{ key: string; message: string } | null>(null);
  const key = `${attempt}:${tab}:${garageId ?? ''}`;
  const moreError = moreFailure?.key === key ? moreFailure.message : null;

  useEffect(() => {
    const key = `${attempt}:${tab}:${garageId ?? ''}`;
    let cancelled = false;
    readTab(tab, (statuses) => getReferrals({ statuses, limit: pageSize(tab), garageId }))
      .then((pages) => {
        if (!cancelled) setLoaded(readyFrom(key, garageId, pages));
      })
      .catch((err) => {
        if (!cancelled) setLoaded({ key, status: 'error', message: getApiErrorMessage(err, 'Referrals didn’t load.') });
      });
    return () => {
      cancelled = true;
    };
  }, [tab, attempt, garageId]);

  const current = loaded?.key === key ? loaded : null;
  const ready = current?.status === 'ready' ? current : null;
  const state: 'loading' | 'error' | 'ready' = current ? current.status : 'loading';
  const shownCount = Math.max(0, ...(ready?.feeds.map((feed) => feed.items.length) ?? []));

  useLiveRefresh(
    (call) =>
      Promise.all(
        (ready?.feeds ?? []).map(async ({ statuses }) => ({
          statuses,
          list: await getReferrals({ statuses, limit: Math.min(Math.max(shownCount, pageSize(tab)), REFRESH_MAX), garageId }, { quiet: true, ...call }),
        })),
      ).then((pages) =>
        setLoaded((prev) => {
          if (prev?.key !== key || prev.status !== 'ready' || pages.length === 0) return prev;
          // Past what one read can cover, keep the rows and the cursors already loaded
          const next = shownCount > REFRESH_MAX ? { ...prev, counts: tabCounts(pages[0].list) } : readyFrom(key, garageId, pages);
          return sameList(prev, next) ? prev : next;
        }),
      ),
    { enabled: state === 'ready', mode: 'list', anyTicket: true, queue: 'referrals' },
  );

  const loadMore = () => {
    if (!ready || !hasMoreReferrals(ready.feeds) || loadingMore) return;
    setLoadingMore(true);
    setMoreFailure(null);
    Promise.all(
      ready.feeds
        .filter((feed) => feed.nextCursor)
        .map(async ({ statuses, nextCursor }) => ({
          statuses,
          list: await getReferrals({ statuses, limit: pageSize(tab), garageId, cursor: nextCursor ?? undefined }),
        })),
    )
      .then((pages) =>
        setLoaded((prev) =>
          prev?.key === key && prev.status === 'ready'
            ? { ...prev, feeds: withMore(prev.feeds, pages), counts: tabCounts(pages[0].list) }
            : prev,
        ),
      )
      .catch((err) => setMoreFailure({ key, message: getApiErrorMessage(err, 'More referrals didn’t load.') }))
      .finally(() => setLoadingMore(false));
  };

  // Only a list that fits in one read can run oldest first; the server pages newest first
  const oldestFirst = tab === 'WAITING' && !!ready && (ready.counts.WAITING ?? 0) <= REFRESH_MAX;

  return {
    state,
    rows: ready ? orderedReferrals(ready.feeds, oldestFirst) : [],
    oldestFirst,
    /** The last counts read for this garage, so they stay while another tab loads. */
    counts: loaded?.status === 'ready' && loaded.garageId === garageId ? loaded.counts : null,
    /** When the rows were read, for the waiting times. */
    fetchedAt: ready ? ready.fetchedAt : 0,
    hasMore: !!ready && hasMoreReferrals(ready.feeds),
    loadingMore,
    moreError,
    loadMore,
    errorMessage: current?.status === 'error' ? current.message : undefined,
    retry: () => setAttempt((n) => n + 1),
  };
}

function readyFrom(key: string, garageId: string | undefined, pages: FeedPage[]): Loaded {
  return {
    key,
    status: 'ready',
    garageId,
    feeds: pages.map(feedFrom),
    counts: tabCounts(pages[0].list),
    fetchedAt: Date.now(),
  };
}

/** The same rows and counts: a background read that changed nothing keeps the page as it is. */
function sameList(a: Loaded, b: Loaded) {
  if (a.status !== 'ready' || b.status !== 'ready') return false;
  return JSON.stringify(a.counts) === JSON.stringify(b.counts) && JSON.stringify(a.feeds) === JSON.stringify(b.feeds);
}
