import { useEffect, useState } from 'react';
import { getRepairs, type RepairListParams } from '../../../lib/api/repairApi';

/**
 * How many tickets the Overdue button would leave, under the same view and filters (list board r1,
 * board 2). One row is asked for and only the total is read. It reads again when the list does
 * (`listReadAt`), and stays empty on a failure: the button works without its number.
 */
export function useOverdueCount(params: RepairListParams, listReadAt: number): number | null {
  const [known, setKnown] = useState<{ key: string; total: number } | null>(null);
  const key = JSON.stringify({ ...params, overdue: true, withChanged: undefined, sort: undefined, dir: undefined, page: 1, limit: 1 });

  useEffect(() => {
    // After the list has answered, so the page's rows never wait on a count
    if (!listReadAt) return;
    let cancelled = false;
    getRepairs(JSON.parse(key) as RepairListParams, { quiet: true, background: true })
      .then(({ total }) => {
        if (!cancelled) setKnown({ key, total });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [key, listReadAt]);

  return known?.key === key ? known.total : null;
}
