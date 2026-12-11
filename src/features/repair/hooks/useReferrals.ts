import { useEffect, useState } from 'react';
import { useLiveRefresh } from '../../../hooks/useLiveRefresh';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { appendReferrals } from '../lib/referralRow';
import { getReferrals, type ReferralList, type ReferralRow, type ReferralStatus } from '../../../lib/api/referralsApi';

/** One page of referrals; Load more follows the server's cursor for the next. */
export const REFERRAL_PAGE_SIZE = 25;
/** The server's largest page: a background refresh rereads what is shown, up to this many. */
const REFRESH_MAX = 100;

type Loaded =
  | { key: string; status: 'ready'; items: ReferralRow[]; nextCursor: string | null; waitingCount: number; fetchedAt: number }
  | { key: string; status: 'error'; message: string };

/**
 * Spec 0029, AC-7: VMMS referrals in one status, newest first, with the waiting count, a page at a
 * time (Load more). While the list shows, it refetches in the background like the ticket list
 * (spec 0019, AC-21). `enabled` false loads nothing (a caller without `integration.respond`).
 */
export function useReferrals(status: ReferralStatus, enabled: boolean) {
  const { garageId } = useGaragePicker();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // Kept with the list it belongs to, so a new status or garage starts without the old error
  const [moreFailure, setMoreFailure] = useState<{ key: string; message: string } | null>(null);
  const key = `${attempt}:${status}:${garageId ?? ''}`;
  const moreError = moreFailure?.key === key ? moreFailure.message : null;

  useEffect(() => {
    if (!enabled) return;
    const key = `${attempt}:${status}:${garageId ?? ''}`;
    let cancelled = false;
    getReferrals({ status, limit: REFERRAL_PAGE_SIZE, garageId })
      .then((list) => {
        if (!cancelled) setLoaded(readyFrom(key, list));
      })
      .catch((err) => {
        if (!cancelled) setLoaded({ key, status: 'error', message: getApiErrorMessage(err, 'Referrals didn’t load.') });
      });
    return () => {
      cancelled = true;
    };
  }, [status, attempt, enabled, garageId]);

  const current = loaded?.key === key ? loaded : null;
  const state: 'loading' | 'error' | 'ready' = current ? current.status : 'loading';
  const shownCount = current?.status === 'ready' ? current.items.length : 0;

  useLiveRefresh(
    (call) =>
      getReferrals({ status, limit: Math.min(Math.max(shownCount, REFERRAL_PAGE_SIZE), REFRESH_MAX), garageId }, { quiet: true, ...call }).then(
        (list) =>
          setLoaded((prev) => {
            if (prev?.key !== key || prev.status !== 'ready') return prev;
            // Past what one read can cover, keep the rows and the cursor already loaded
            const next = shownCount > REFRESH_MAX ? { ...prev, waitingCount: list.waitingCount } : readyFrom(key, list);
            return sameList(prev, next) ? prev : next;
          }),
      ),
    { enabled: enabled && state === 'ready', mode: 'list', anyTicket: true, queue: 'referrals' },
  );

  const loadMore = () => {
    if (current?.status !== 'ready' || !current.nextCursor || loadingMore) return;
    const cursor = current.nextCursor;
    setLoadingMore(true);
    setMoreFailure(null);
    getReferrals({ status, limit: REFERRAL_PAGE_SIZE, garageId, cursor })
      .then((list) =>
        setLoaded((prev) =>
          prev?.key === key && prev.status === 'ready'
            ? { ...prev, items: appendReferrals(prev.items, list.items), nextCursor: list.nextCursor ?? null, waitingCount: list.waitingCount }
            : prev,
        ),
      )
      .catch((err) => setMoreFailure({ key, message: getApiErrorMessage(err, 'More referrals didn’t load.') }))
      .finally(() => setLoadingMore(false));
  };

  return {
    state,
    rows: current?.status === 'ready' ? current.items : [],
    waitingCount: current?.status === 'ready' ? current.waitingCount : null,
    /** When the rows were read, for the waiting times. */
    fetchedAt: current?.status === 'ready' ? current.fetchedAt : 0,
    hasMore: current?.status === 'ready' && !!current.nextCursor,
    loadingMore,
    moreError,
    loadMore,
    errorMessage: current?.status === 'error' ? current.message : undefined,
    retry: () => setAttempt((n) => n + 1),
  };
}

function readyFrom(key: string, list: ReferralList): Loaded {
  return { key, status: 'ready', items: list.items, nextCursor: list.nextCursor ?? null, waitingCount: list.waitingCount, fetchedAt: Date.now() };
}

/** The same rows and counts: a background read that changed nothing keeps the page as it is. */
function sameList(a: Loaded, b: Loaded) {
  if (a.status !== 'ready' || b.status !== 'ready') return false;
  return a.nextCursor === b.nextCursor && a.waitingCount === b.waitingCount && JSON.stringify(a.items) === JSON.stringify(b.items);
}
