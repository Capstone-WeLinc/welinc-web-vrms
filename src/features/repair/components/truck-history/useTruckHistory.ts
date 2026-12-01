import { useEffect, useState } from 'react';
import { getVehicleHistory, type HistoryItem, type HistoryView } from '../../../../lib/api/timelineApi';

export type TruckHistoryState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; items: HistoryItem[]; nextCursor: string | null; more: 'idle' | 'loading' | 'error' };

type Ready = Extract<TruckHistoryState, { status: 'ready' }>;

/** Spec 0036, AC-8: a truck's history, 20 a page; a failed Load more keeps what is shown (AC-15). */
export function useTruckHistory(vehicleId: string, view: HistoryView, enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const key = `${vehicleId}:${view}:${attempt}`;
  const [result, setResult] = useState<{ key: string; state: TruckHistoryState } | null>(null);
  const state: TruckHistoryState = result?.key === key ? result.state : { status: 'loading' };

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getVehicleHistory(vehicleId, { view })
      .then((page) => {
        if (!cancelled) setResult({ key, state: { status: 'ready', items: page.data, nextCursor: page.nextCursor, more: 'idle' } });
      })
      .catch(() => {
        if (!cancelled) setResult({ key, state: { status: 'error' } });
      });
    return () => {
      cancelled = true;
    };
  }, [vehicleId, view, enabled, key]);

  const update = (change: (current: Ready) => TruckHistoryState) =>
    setResult((r) => (r && r.key === key && r.state.status === 'ready' ? { key, state: change(r.state) } : r));

  const loadMore = () => {
    if (state.status !== 'ready' || !state.nextCursor || state.more === 'loading') return;
    const cursor = state.nextCursor;
    update((current) => ({ ...current, more: 'loading' }));
    getVehicleHistory(vehicleId, { view, cursor })
      .then((page) => update((current) => ({ ...current, items: [...current.items, ...page.data], nextCursor: page.nextCursor, more: 'idle' })))
      .catch(() => update((current) => ({ ...current, more: 'error' })));
  };

  return { state, retry: () => setAttempt((n) => n + 1), loadMore };
}
