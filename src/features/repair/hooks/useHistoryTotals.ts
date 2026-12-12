import { useEffect, useState } from 'react';
import { getRepairHistory, type RepairHistoryParams } from '../../../lib/api/repairApi';
import type { RepairHistorySummary } from '../../../types';
import { totalsParams } from '../lib/historyFilters';

type Totals = { key: string; summary: RepairHistorySummary | null };

/**
 * The history cards' numbers for the current filters, whatever outcome is picked. With no outcome
 * the list's own answer has them; with one, the server's summary counts only that outcome, so the
 * totals are read once without it and kept until another filter changes.
 */
export function useHistoryTotals(params: RepairHistoryParams | null, list: { state: string; summary: RepairHistorySummary | null }) {
  const [known, setKnown] = useState<Totals | null>(null);
  const base = totalsParams(params);
  const key = base ? JSON.stringify(base) : null;
  const picked = !!params?.status;

  if (key && !picked && list.state === 'ready' && list.summary && (known?.key !== key || known.summary !== list.summary)) {
    setKnown({ key, summary: list.summary });
  }

  const missing = picked && known?.key !== key;
  useEffect(() => {
    if (!key || !missing) return;
    let cancelled = false;
    getRepairHistory(JSON.parse(key) as RepairHistoryParams, { quiet: true })
      .then((answer) => {
        if (!cancelled) setKnown({ key, summary: answer.summary });
      })
      .catch(() => {
        if (!cancelled) setKnown({ key, summary: null });
      });
    return () => {
      cancelled = true;
    };
  }, [key, missing]);

  // An unfinished Custom range sends nothing: the last totals stay, like the list
  const current = key === null || known?.key === key ? known : null;
  return { summary: current?.summary ?? null, failed: current !== null && current.summary === null };
}
