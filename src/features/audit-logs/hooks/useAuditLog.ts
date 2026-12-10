import { useEffect, useRef, useState } from 'react';
import { getAuditLog, type AuditRow } from '../../../lib/api/auditApi';
import { apiParams, type AuditFilterState } from '../lib/auditQuery';

interface Loaded {
  key: string;
  status: 'ready' | 'error';
  rows: AuditRow[];
  nextCursor: string | null;
  total: number;
  olderFailed: boolean;
}

const EMPTY = { rows: [], nextCursor: null, total: 0, olderFailed: false };

/**
 * Spec 0045: the Timeline's rows, a page at a time. An answer for earlier filters is dropped, so it
 * never replaces a newer one (AC-21).
 */
export function useAuditLog(filters: AuditFilterState, today: string, garageId: string | undefined) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const query = JSON.stringify(apiParams(filters, today, garageId));
  const key = `${attempt}:${query}`;
  const current = loaded?.key === key ? loaded : null;
  // The key an older page is being fetched for, so scrolling asks once
  const older = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAuditLog(JSON.parse(query))
      .then((page) => {
        if (cancelled) return;
        setLoaded({ key, status: 'ready', rows: page.data, nextCursor: page.nextCursor, total: page.total ?? page.data.length, olderFailed: false });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key, status: 'error', ...EMPTY });
      });
    return () => {
      cancelled = true;
    };
  }, [key, query]);

  /** Fetches the next page and answers its rows, or null when there is none to add. */
  const loadOlder = async (): Promise<AuditRow[] | null> => {
    const cursor = current?.nextCursor;
    if (!cursor || older.current === key) return null;
    older.current = key;
    const patch = (next: (now: Loaded) => Partial<Loaded>) =>
      setLoaded((now) => (now?.key === key ? { ...now, ...next(now) } : now));
    patch(() => ({ olderFailed: false }));
    try {
      const page = await getAuditLog({ ...JSON.parse(query), cursor });
      patch((now) => ({ rows: [...now.rows, ...page.data], nextCursor: page.nextCursor }));
      return page.data;
    } catch {
      patch(() => ({ olderFailed: true }));
      return null;
    } finally {
      if (older.current === key) older.current = null;
    }
  };

  return {
    status: current?.status ?? ('loading' as const),
    rows: current?.rows ?? [],
    total: current?.total ?? 0,
    hasOlder: !!current?.nextCursor,
    olderFailed: current?.olderFailed ?? false,
    loadOlder,
    retry: () => setAttempt((n) => n + 1),
  };
}
