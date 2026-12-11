import { useEffect, useState } from 'react';
import { countAuditRows, type AuditQuery } from '../../../lib/api/auditApi';

/** QA: the count for "Everything in this date range", loaded only while the Export menu asks. */
export function useRangeCount(params: AuditQuery, enabled: boolean): { count: number | null; failed: boolean } {
  const key = JSON.stringify(params);
  const [result, setResult] = useState<{ key: string; count: number | null; failed: boolean } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    countAuditRows(JSON.parse(key) as AuditQuery)
      .then((count) => {
        if (!cancelled) setResult({ key, count, failed: false });
      })
      .catch(() => {
        if (!cancelled) setResult({ key, count: null, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [key, enabled]);

  const current = result?.key === key ? result : null;
  return { count: current?.count ?? null, failed: current?.failed ?? false };
}
