import { useEffect, useState } from 'react';
import { getTicketTimeline, type TimelineCategory, type TimelineEvent } from '../../../../lib/api/timelineApi';
import { categoryFilter, loadTimelineCatalog } from './timeline';

export type TimelineState =
  | { status: 'idle' | 'loading' | 'error' }
  | {
      status: 'ready';
      events: TimelineEvent[];
      nextCursor: string | null;
      more: 'idle' | 'loading' | 'error';
      isRepeatRepair: boolean;
    };

type Ready = Extract<TimelineState, { status: 'ready' }>;

/** AC-4: the catalog's categories, or null while loading or when it failed (no chips then). */
export function useTimelineCatalog(): TimelineCategory[] | null {
  const [categories, setCategories] = useState<TimelineCategory[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadTimelineCatalog()
      .then((list) => {
        if (!cancelled) setCategories(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return categories;
}

/**
 * Spec 0036: one ticket's timeline, `limit` newest first. With `paged` the cursor pages on;
 * otherwise only the first page shows. `off` holds the chips turned off; with every chip off
 * nothing loads (state `idle`). A failed Load older keeps the entries already shown (AC-15).
 */
export function useTicketTimeline(
  ticketId: string,
  { limit, paged, catalog, off }: { limit: number; paged: boolean; catalog: TimelineCategory[] | null; off: ReadonlySet<TimelineCategory> },
) {
  const [attempt, setAttempt] = useState(0);
  const filter = catalog ? categoryFilter(catalog, new Set(catalog.filter((c) => !off.has(c)))) : { load: true as const };
  const load = filter.load;
  const categories = filter.load ? filter.categories : undefined;
  // A string, so the effect below reruns only when the picked chips really change
  const picked = categories?.join(',') ?? '';
  const key = `${ticketId}:${limit}:${paged}:${load ? picked || '*' : '-'}:${attempt}`;
  const [result, setResult] = useState<{ key: string; state: TimelineState } | null>(null);
  const state: TimelineState = !load ? { status: 'idle' } : result?.key === key ? result.state : { status: 'loading' };

  useEffect(() => {
    if (!load) return;
    let cancelled = false;
    const only = picked ? (picked.split(',') as TimelineCategory[]) : undefined;
    getTicketTimeline(ticketId, { limit, categories: only })
      .then((page) => {
        if (!cancelled)
          setResult({
            key,
            state: { status: 'ready', events: page.data, nextCursor: paged ? page.nextCursor : null, more: 'idle', isRepeatRepair: page.isRepeatRepair },
          });
      })
      .catch(() => {
        if (!cancelled) setResult({ key, state: { status: 'error' } });
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId, limit, paged, load, picked, key]);

  const update = (change: (current: Ready) => TimelineState) =>
    setResult((r) => (r && r.key === key && r.state.status === 'ready' ? { key, state: change(r.state) } : r));

  const loadOlder = () => {
    if (state.status !== 'ready' || !state.nextCursor || state.more === 'loading') return;
    const cursor = state.nextCursor;
    update((current) => ({ ...current, more: 'loading' }));
    getTicketTimeline(ticketId, { limit, categories, cursor })
      .then((page) => update((current) => ({ ...current, events: [...current.events, ...page.data], nextCursor: page.nextCursor, more: 'idle' })))
      .catch(() => update((current) => ({ ...current, more: 'error' })));
  };

  return { state, retry: () => setAttempt((n) => n + 1), loadOlder };
}
