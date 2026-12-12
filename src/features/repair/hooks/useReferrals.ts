import { useEffect, useState } from 'react';
import { useLiveRefresh } from '../../../hooks/useLiveRefresh';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { feedFrom, hasMoreReferrals, orderedReferrals, withMore, type ReferralFeed } from '../lib/referralFeeds';
import { REFERRAL_TAB_STATUSES, type ReferralTab } from '../lib/referrals';
import { getReferrals, type ReferralList } from '../../../lib/api/referralsApi';

/** One page of referrals; Load more follows the server's cursor for the next. */
const REFERRAL_PAGE_SIZE = 25;
/** The server's largest page: a background refresh rereads what is shown, up to this many. */
const REFRESH_MAX = 100;

type Loaded =
  | { key: string; status: 'ready'; feeds: ReferralFeed[]; waitingCount: number; fetchedAt: number }
  | { key: string; status: 'error'; message: string };

/** Waiting reads the largest page at once, so the list can run oldest first; the rest page by 25. */
const pageSize = (tab: ReferralTab) => (tab === 'WAITING' ? REFRESH_MAX : REFERRAL_PAGE_SIZE);

/**
 * Spec 0029, AC-7: VMMS referrals in one tab with the waiting count, a page at a time (Load more).
 * Accepted reads the server's two accepted statuses and merges them (`referralFeeds.ts`). While
 * the list shows, it refetches in the background like the ticket list (spec 0019, AC-21).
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
    Promise.all(REFERRAL_TAB_STATUSES[tab].map((status) => getReferrals({ status, limit: pageSize(tab), garageId })))
      .then((lists) => {
        if (!cancelled) setLoaded(readyFrom(key, tab, lists));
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
        REFERRAL_TAB_STATUSES[tab].map((status) =>
          getReferrals({ status, limit: Math.min(Math.max(shownCount, pageSize(tab)), REFRESH_MAX), garageId }, { quiet: true, ...call }),
        ),
      ).then((lists) =>
        setLoaded((prev) => {
          if (prev?.key !== key || prev.status !== 'ready') return prev;
          // Past what one read can cover, keep the rows and the cursors already loaded
          const next = shownCount > REFRESH_MAX ? { ...prev, waitingCount: lists[0].waitingCount } : readyFrom(key, tab, lists);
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
        .map((feed) =>
          getReferrals({ status: feed.status, limit: pageSize(tab), garageId, cursor: feed.nextCursor ?? undefined }).then((list) => ({
            status: feed.status,
            list,
          })),
        ),
    )
      .then((pages) =>
        setLoaded((prev) =>
          prev?.key === key && prev.status === 'ready'
            ? { ...prev, feeds: withMore(prev.feeds, pages), waitingCount: pages[0].list.waitingCount }
            : prev,
        ),
      )
      .catch((err) => setMoreFailure({ key, message: getApiErrorMessage(err, 'More referrals didn’t load.') }))
      .finally(() => setLoadingMore(false));
  };

  // Only a list that fits in one read can run oldest first; the server pages newest first
  const oldestFirst = tab === 'WAITING' && !!ready && ready.waitingCount <= REFRESH_MAX;

  return {
    state,
    rows: ready ? orderedReferrals(ready.feeds, oldestFirst) : [],
    oldestFirst,
    waitingCount: ready ? ready.waitingCount : null,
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

function readyFrom(key: string, tab: ReferralTab, lists: ReferralList[]): Loaded {
  return {
    key,
    status: 'ready',
    feeds: lists.map((list, index) => feedFrom(REFERRAL_TAB_STATUSES[tab][index], list)),
    waitingCount: lists[0].waitingCount,
    fetchedAt: Date.now(),
  };
}

/** The same rows and counts: a background read that changed nothing keeps the page as it is. */
function sameList(a: Loaded, b: Loaded) {
  if (a.status !== 'ready' || b.status !== 'ready') return false;
  return a.waitingCount === b.waitingCount && JSON.stringify(a.feeds) === JSON.stringify(b.feeds);
}
