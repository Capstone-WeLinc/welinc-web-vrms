import { useEffect, useEffectEvent, useState } from 'react';
import { useLiveRefresh } from '../../../../hooks/useLiveRefresh';
import { isOwnRecent, onOwnWrite } from '../../../../lib/live/ownWrites';
import type { BackgroundCall } from '../../../../lib/api/background';
import { getTicketTimeline, type TimelineCategory, type TimelineEvent } from '../../../../lib/api/timelineApi';
import { categoryFilter, loadTimelineCatalog, mergeFirstPage } from './timeline';

export type TimelineState =
  | { status: 'idle' | 'loading' | 'error' }
  | {
      status: 'ready';
      events: TimelineEvent[];
      nextCursor: string | null;
      more: 'idle' | 'loading' | 'error';
      isRepeatRepair: boolean;
      /** AC-7: the landing flash per entry a live reload added, by a stamp that changes per reload. */
      flash: Record<string, number>;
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
 * AC-5: `lastSeenAt` is the seen time the visit's first load returned, kept for the whole visit.
 * AC-7: a ticket signal reloads the first page and adds what is new on top (spec 0037 timing).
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
  // AC-5: from the first load of this ticket only; later loads already include this visit's seen call
  const [visit, setVisit] = useState<{ ticketId: string; lastSeenAt: string | null } | null>(null);
  const state: TimelineState = !load ? { status: 'idle' } : result?.key === key ? result.state : { status: 'loading' };

  useEffect(() => {
    if (!load) return;
    let cancelled = false;
    const only = picked ? (picked.split(',') as TimelineCategory[]) : undefined;
    getTicketTimeline(ticketId, { limit, categories: only })
      .then((page) => {
        if (cancelled) return;
        setVisit((v) => (v && v.ticketId === ticketId ? v : { ticketId, lastSeenAt: page.lastSeenAt }));
        setResult({
          key,
          state: { status: 'ready', events: page.data, nextCursor: paged ? page.nextCursor : null, more: 'idle', isRepeatRepair: page.isRepeatRepair, flash: {} },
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

  // The first page again, merged on top: on the live signal, and at once after this person's own write
  const refreshFirstPage = (call?: BackgroundCall) =>
    getTicketTimeline(ticketId, { limit, categories }, call).then((page) => {
      const stamp = Date.now();
      // Spec 0037, AC-12: no flash for this person's own change
      const own = isOwnRecent(ticketId);
      update((current) => {
        const { events, added } = mergeFirstPage(current.events, page.data, paged);
        const flash = own ? current.flash : { ...current.flash, ...Object.fromEntries(added.map((id) => [id, stamp])) };
        return { ...current, events, flash, isRepeatRepair: page.isRepeatRepair, nextCursor: paged ? current.nextCursor : null };
      });
    });

  const ready = state.status === 'ready';
  useLiveRefresh(refreshFirstPage, { enabled: ready, mode: 'detail', ticketId });

  // QA: after Assign (or any write to this ticket) the history shows the new entry without a reload
  const refreshNow = useEffectEvent(() => void refreshFirstPage().catch(() => {}));
  useEffect(() => {
    if (!ready) return;
    return onOwnWrite((written) => {
      if (written === ticketId) refreshNow();
    });
  }, [ready, ticketId]);

  const lastSeenAt = visit?.ticketId === ticketId ? visit.lastSeenAt : null;
  return { state, lastSeenAt, retry: () => setAttempt((n) => n + 1), loadOlder };
}
