import { useEffect, useState } from 'react';
import type { BackgroundCall } from '../../../lib/api/background';
import { useLiveRefresh } from '../../../hooks/useLiveRefresh';
import { getDeliveries, type DeliveryFilters, type DeliveryList } from '../../../lib/api/deliveriesApi';

type Loaded = { key: string } & ({ status: 'ready'; list: DeliveryList } | { status: 'error' });

/** The newest 100 that match: failed rows first, then the rest, newest first. */
const LIMIT = 100;

/**
 * Spec 0029, AC-22: messages to VMMS and BMS under the picked garage, refetched in the background
 * while the page shows (the worker sends every 15 s). With `enabled` false it loads only once, for
 * the tab's count.
 */
export function useDeliveries(filters: DeliveryFilters, garageId: string | undefined, enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failedCount, setFailedCount] = useState(0);
  const key = `${attempt}:${garageId ?? ''}:${filters.status ?? ''}:${filters.target ?? ''}:${filters.kind ?? ''}`;

  const fetchList = (quiet: boolean, call?: BackgroundCall) => getDeliveries({ ...filters, garageId, limit: LIMIT }, { quiet, ...call });
  useEffect(() => {
    let cancelled = false;
    fetchList(false)
      .then((list) => {
        if (cancelled) return;
        setFailedCount(list.failedCount);
        setLoaded({ key, status: 'ready', list });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key, status: 'error' });
      });
    return () => {
      cancelled = true;
    };
    // key carries the filters, the garage and the retry count
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = loaded?.key === key ? loaded : null;
  const status: 'loading' | 'error' | 'ready' = current?.status ?? 'loading';

  // An answer that lands after the filters moved on is dropped by the key check
  const refresh = (call?: BackgroundCall) =>
    fetchList(true, call).then((list) => {
      setFailedCount(list.failedCount);
      setLoaded((prev) => {
        if (prev?.key !== key) return prev;
        if (prev.status === 'ready' && JSON.stringify(prev.list) === JSON.stringify(list)) return prev;
        return { key, status: 'ready', list };
      });
    });
  useLiveRefresh(refresh, { enabled: enabled && status === 'ready', mode: 'list', anyTicket: true, queue: 'deliveries' });

  return {
    status,
    rows: current?.status === 'ready' ? current.list.items : [],
    failedCount,
    reload: () => setAttempt((n) => n + 1),
    /** After Retry or Dismiss: the same list again, without a skeleton. */
    refresh: () => void refresh().catch(() => undefined),
  };
}
